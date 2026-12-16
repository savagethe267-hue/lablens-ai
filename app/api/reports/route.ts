import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Report from "@/models/Report";

const biomarkerSchema = z.object({
  name: z.string().min(1),
  value: z.number().finite(),
  unit: z.string().default(""),
  referenceRange: z.string().default(""),
  status: z
    .enum(["Normal", "Borderline", "Low", "High", "Critical"])
    .default("Normal"),
  explanationEn: z.string().min(1),
  explanationUr: z.string().min(1),
  explanationUrduScript: z.string().optional().default(""),
});

const createReportSchema = z.object({
  profileId: z.string().optional(),
  reportTitle: z.string().min(1),
  reportDate: z.string().min(1),
  patientName: z.string().default("Patient"),
  overallSummaryEn: z.string().min(1),
  overallSummaryUr: z.string().min(1),
  overallSummaryUrduScript: z.string().optional().default(""),
  biomarkers: z.array(biomarkerSchema).min(1),
  questionsForDoctor: z.array(z.string()).default([]),
  questionsForDoctorRoman: z.array(z.string()).optional().default([]),
  questionsForDoctorUrduScript: z.array(z.string()).optional().default([]),
  structuredQuestions: z
    .array(
      z.object({
        priority: z.enum(["High Priority", "Routine"]).default("Routine"),
        en: z.string(),
        roman: z.string().optional().default(""),
        urduScript: z.string().optional().default(""),
      })
    )
    .optional()
    .default([]),
  desiDietPlan: z
    .object({
      nashta: z.object({ en: z.string(), roman: z.string(), urduScript: z.string() }),
      lunch: z.object({ en: z.string(), roman: z.string(), urduScript: z.string() }),
      snack: z.object({ en: z.string(), roman: z.string(), urduScript: z.string() }),
      dinner: z.object({ en: z.string(), roman: z.string(), urduScript: z.string() }),
      include: z.object({
        en: z.array(z.string()),
        roman: z.array(z.string()),
        urduScript: z.array(z.string()),
      }),
      avoid: z.object({
        en: z.array(z.string()),
        roman: z.array(z.string()),
        urduScript: z.array(z.string()),
      }),
    })
    .optional(),
  wellnessTips: z
    .object({
      en: z.array(z.string()).default([]),
      roman: z.array(z.string()).default([]),
      urduScript: z.array(z.string()).default([]),
    })
    .optional(),
});

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      {
        reports: [],
        authenticated: false,
        dbConfigured: isMongoConfigured(),
      },
      { status: 200 }
    );
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      {
        reports: [],
        authenticated: true,
        dbConfigured: false,
        warning: "MONGODB_URI is not configured.",
      },
      { status: 200 }
    );
  }

  const { searchParams } = new URL(request.url);
  const profileId = (searchParams.get("profileId") || "").trim();

  const query: Record<string, unknown> = { userId: session.userId };
  if (profileId && profileId !== "all" && mongoose.Types.ObjectId.isValid(profileId)) {
    query.profileId = profileId;
  }

  try {
    await connectDB();
    const reports = await Report.find(query)
      .sort({ reportDate: -1, createdAt: -1 })
      .lean();
    return NextResponse.json(
      { reports, authenticated: true, dbConfigured: true },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load saved lab reports.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sign in with your PIN Vault to save reports." },
      { status: 401 }
    );
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI environment variable is not configured." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid report payload.",
      },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const payload = { ...parsed.data, userId: session.userId };
    if (
      payload.profileId &&
      !mongoose.Types.ObjectId.isValid(payload.profileId)
    ) {
      delete payload.profileId;
    }
    const created = await Report.create(payload);
    return NextResponse.json({ report: created.toObject() }, { status: 201 });
  } catch (error) {
    console.error("POST /api/reports error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save lab report.",
      },
      { status: 500 }
    );
  }
}
