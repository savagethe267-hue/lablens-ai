import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Report from "@/models/Report";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI environment variable is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid report ID format." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const report = await Report.findOne({
      _id: id,
      userId: session.userId,
    }).lean();
    if (!report) {
      return NextResponse.json(
        { error: "Lab report not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ report }, { status: 200 });
  } catch (error) {
    console.error("GET /api/reports/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch lab report." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI environment variable is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid report ID format." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const deleted = await Report.findOneAndDelete({
      _id: id,
      userId: session.userId,
    }).lean();
    if (!deleted) {
      return NextResponse.json(
        { error: "Lab report not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/reports/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete lab report." },
      { status: 500 }
    );
  }
}
