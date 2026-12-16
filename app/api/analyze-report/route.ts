import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB, isMongoConfigured } from "@/lib/db";
import {
  analyzeLabReportWithGemini,
  GeminiAnalysisError,
  stripDataUrlPrefix,
} from "@/lib/gemini";
import Report from "@/models/Report";

export const maxDuration = 60;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

// ~3.5MB binary file in Base64 is ~4.7MB characters; cap raw request below Vercel limit
const MAX_REQUEST_BYTES = 5_200_000;
const MAX_PDF_BYTES = 3.5 * 1024 * 1024;

const analyzeRequestSchema = z.object({
  fileBase64: z.string().min(50, "Please upload a valid lab report file."),
  mimeType: z.string().min(3, "Missing file MIME type."),
});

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

    const cleanBase64 = stripDataUrlPrefix(parsed.data.fileBase64);
    const decodedBytes = estimateBase64Bytes(cleanBase64);
    if (normalizedMime === "application/pdf" && decodedBytes > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "PDF file exceeds the 3.5 MB size limit." },
        { status: 400 }
      );
    }

    const effectiveMime =
      normalizedMime === "image/jpg" ? "image/jpeg" : normalizedMime;

    const extractedReport = await analyzeLabReportWithGemini({
      fileBase64: cleanBase64,
      mimeType: effectiveMime,
    });

    if (!isMongoConfigured()) {
      return NextResponse.json(
        {
          report: extractedReport,
          saved: false,
          warning:
            "MONGODB_URI is not configured yet; report was analyzed but not saved to MongoDB.",
        },
        { status: 200 }
      );
    }

    try {
      await connectDB();
      const savedDoc = await Report.create(extractedReport);
      return NextResponse.json(
        {
          report: savedDoc.toObject(),
          saved: true,
        },
        { status: 200 }
      );
    } catch (dbError) {
      console.error("Failed to save analyzed report to MongoDB:", dbError);
      return NextResponse.json(
        {
          report: extractedReport,
          saved: false,
          warning:
            "Report analyzed successfully, but MongoDB could not be reached to save history.",
        },
        { status: 200 }
      );
    }
  } catch (error) {
    if (error instanceof GeminiAnalysisError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status }
      );
    }

    console.error("POST /api/analyze-report unexpected error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error while analyzing the lab report.",
      },
      { status: 500 }
    );
  }
}
