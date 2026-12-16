import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Report from "@/models/Report";

const biomarkerSchema = z.object({
  name: z.string().min(1),
  value: z.number().finite(),
  unit: z.string().default(""),
  referenceRange: z.string().default(""),
  status: z.enum(["Normal", "Low", "High", "Critical"]).default("Normal"),
  explanationEn: z.string().min(1),
  explanationUr: z.string().min(1),
});

const createReportSchema = z.object({
  reportTitle: z.string().min(1),
  reportDate: z.string().min(1),
  patientName: z.string().default("Patient"),
  overallSummaryEn: z.string().min(1),
  overallSummaryUr: z.string().min(1),
  biomarkers: z.array(biomarkerSchema).min(1),
  questionsForDoctor: z.array(z.string()).default([]),
});

export async function GET() {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      {
        reports: [],
        dbConfigured: false,
        warning: "MONGODB_URI is not configured.",
      },
      { status: 200 }
    );
  }

  try {
    await connectDB();
    const reports = await Report.find({})
      .sort({ reportDate: -1, createdAt: -1 })
      .lean();
    return NextResponse.json(
      { reports, dbConfigured: true },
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
        error:
          parsed.error.issues[0]?.message || "Invalid report payload.",
      },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const created = await Report.create(parsed.data);
    return NextResponse.json(
      { report: created.toObject() },
      { status: 201 }
    );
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
