import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Profile from "@/models/Profile";

interface RouteContext {
  params: Promise<{ id: string }>;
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
      { error: "MONGODB_URI is not configured." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid profile ID format." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const totalCount = await Profile.countDocuments({ userId: session.userId });
    if (totalCount <= 1) {
      return NextResponse.json(
        { error: "At least one family profile must remain in your vault." },
        { status: 400 }
      );
    }

    const deleted = await Profile.findOneAndDelete({
      _id: id,
      userId: session.userId,
    }).lean();

    if (!deleted) {
      return NextResponse.json(
        { error: "Profile not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/profiles/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete profile." },
      { status: 500 }
    );
  }
}
