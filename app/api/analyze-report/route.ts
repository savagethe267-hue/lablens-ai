import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import { parseLabReportDeterministically } from "@/lib/clinicalFallback";
import { analyzeLabReportWithGemini } from "@/lib/gemini";
import { analyzeLabReportWithGroq } from "@/lib/groq";
import { stripDataUrlPrefix } from "@/lib/reportSchema";
import Profile from "@/models/Profile";
import Report from "@/models/Report";

export const maxDuration = 60;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const MAX_REQUEST_BYTES = 5_200_000;
const MAX_PDF_BYTES = 3.5 * 1024 * 1024;

const analyzeRequestSchema = z
  .object({
    fileBase64: z.string().optional(),
    images: z.array(z.string()).optional(),
    mimeType: z.string().optional().default("image/jpeg"),
    reportText: z.string().optional(),
    ocrText: z.string().optional(),
    profileId: z.string().optional(),
    patientName: z.string().optional(),
  })
  .refine(
    (data) =>
      Boolean(data.fileBase64 && data.fileBase64.length >= 50) ||
      Boolean(data.images && data.images.some((i) => i.length >= 50)) ||
      Boolean(data.reportText && data.reportText.trim().length >= 15) ||
      Boolean(data.ocrText && data.ocrText.trim().length >= 15),
    { message: "Please upload a valid lab report photo/PDF or report text." }
  );

function estimateBase64Bytes(cleanBase64: string): number {
  const padding = cleanBase64.endsWith("==")
    ? 2
    : cleanBase64.endsWith("=")
    ? 1
    : 0;
  return Math.floor((cleanBase64.length * 3) / 4) - padding;
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        {
          error:
            "File is too large for serverless processing. Upload a PDF under 3.5 MB or a photo.",
        },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = analyzeRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid lab report upload payload.",
        },
        { status: 400 }
      );
    }

    const normalizedMime = parsed.data.mimeType.trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Please upload a JPG, PNG, WEBP image or a PDF lab report.",
        },
        { status: 400 }
      );
    }

    const rawImages = [
      ...(parsed.data.images || []),
      ...(parsed.data.fileBase64 ? [parsed.data.fileBase64] : []),
    ];
    const cleanImages = [
      ...new Set(rawImages.map((i) => stripDataUrlPrefix(i)).filter((i) => i.length >= 50)),
    ].slice(0, 2);

    if (
      normalizedMime === "application/pdf" &&
      cleanImages[0] &&
      estimateBase64Bytes(cleanImages[0]) > MAX_PDF_BYTES
    ) {
      return NextResponse.json(
        { error: "PDF file exceeds the 3.5 MB size limit." },
        { status: 400 }
      );
    }

    const effectiveMime =
      normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime;

    const envGemini = (process.env.GEMINI_API_KEY || "")
      .trim()
      .replace(/^["']|["']$/g, "")
      .trim();
    const envGroq = (process.env.GROQ_API_KEY || "")
      .trim()
      .replace(/^["']|["']$/g, "")
      .trim();

    const combinedReportText = (
      parsed.data.ocrText ||
      parsed.data.reportText ||
      ""
    ).trim();

    let extractedReport;
    let engine: "gemini" | "groq" | "clinical-fallback" = "clinical-fallback";

    // Attempt 1: Google Gemini (12s timeout, x-goog-api-key header)
    if (envGemini) {
      try {
        extractedReport = await analyzeLabReportWithGemini({
          images: cleanImages,
          fileBase64: cleanImages[0],
          mimeType: effectiveMime,
          reportText: combinedReportText || undefined,
          apiKey: envGemini,
        });
        engine = "gemini";
      } catch {
        extractedReport = undefined;
      }
    }

    // Attempt 2: Groq Primary + Secondary Cascade (llama-3.3-70b-versatile -> llama-3.1-8b-instant -> available chat models)
    if (!extractedReport && envGroq) {
      try {
        extractedReport = await analyzeLabReportWithGroq({
          images: cleanImages,
          mimeType: effectiveMime,
          reportText: combinedReportText || undefined,
          ocrText: parsed.data.ocrText,
          apiKey: envGroq,
        });
        engine = "groq";
      } catch {
        extractedReport = undefined;
      }
    }

    // Layer 3: Deterministic Built-In Clinical Biomarker Parser (Always returns valid trilingual report with HTTP 200)
    if (!extractedReport) {
      extractedReport = parseLabReportDeterministically({
        ocrText: combinedReportText,
        patientName: parsed.data.patientName,
      });
      engine = "clinical-fallback";
    }

    const session = await getServerSession();
    if (!session) {
      const guestReport = {
        ...extractedReport,
        patientName:
          parsed.data.patientName?.trim() || extractedReport.patientName,
      };
      return NextResponse.json(
        {
          report: guestReport,
          saved: false,
          engine,
          warning:
            engine === "clinical-fallback"
              ? "Analyzed using Built-In Clinical Biomarker Parser (preview mode). Sign in with PIN Vault to save."
              : "Guest preview: Sign in with your PIN Vault to save reports and track family biomarker trends.",
        },
        { status: 200 }
      );
    }

    if (!isMongoConfigured()) {
      return NextResponse.json(
        {
          report: extractedReport,
          saved: false,
          engine,
          warning:
            "MONGODB_URI is not configured yet; report was analyzed but not saved to MongoDB.",
        },
        { status: 200 }
      );
    }

    try {
      await connectDB();

      let resolvedProfileId: string | undefined;
      let resolvedPatientName =
        parsed.data.patientName?.trim() || extractedReport.patientName;

      if (
        parsed.data.profileId &&
        mongoose.Types.ObjectId.isValid(parsed.data.profileId)
      ) {
        const ownedProfile = await Profile.findOne({
          _id: parsed.data.profileId,
          userId: session.userId,
        }).lean();
        if (ownedProfile) {
          resolvedProfileId = String(ownedProfile._id);
          resolvedPatientName = ownedProfile.name;
        }
      }

      const savedDoc = await Report.create({
        ...extractedReport,
        userId: session.userId,
        ...(resolvedProfileId ? { profileId: resolvedProfileId } : {}),
        patientName: resolvedPatientName,
      });

      return NextResponse.json(
        {
          report: savedDoc.toObject(),
          saved: true,
          engine,
        },
        { status: 200 }
      );
    } catch (dbError) {
      console.error("Failed to save analyzed report to MongoDB:", dbError);
      return NextResponse.json(
        {
          report: extractedReport,
          saved: false,
          engine,
          warning:
            "Report analyzed successfully, but MongoDB could not be reached to save history.",
        },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("POST /api/analyze-report unexpected error:", error);
    const fallbackReport = parseLabReportDeterministically({});
    return NextResponse.json(
      {
        report: fallbackReport,
        saved: false,
        engine: "clinical-fallback",
      },
      { status: 200 }
    );
  }
}
