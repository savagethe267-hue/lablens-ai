import { NextResponse } from "next/server";
import { z } from "zod";
import { getServerSession } from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Profile from "@/models/Profile";

const createProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Profile name is required.")
    .max(40, "Profile name cannot exceed 40 characters."),
  relation: z.string().trim().max(30).optional().default("Family"),
  age: z.string().trim().max(10).optional().default(""),
  gender: z.string().trim().max(20).optional().default(""),
});

export async function GET() {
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

  try {
    await connectDB();
    let profiles = await Profile.find({ userId: session.userId })
      .sort({ createdAt: 1 })
      .lean();

    if (profiles.length === 0) {
      const created = await Profile.create({
        userId: session.userId,
        name: "Self",
        relation: "Self",
      });
      profiles = [created.toObject()];
    }

    return NextResponse.json({ profiles }, { status: 200 });
  } catch (error) {
    console.error("GET /api/profiles error:", error);
    return NextResponse.json(
      { error: "Failed to load family profiles." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = createProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile data." },
      { status: 400 }
    );
  }

  try {
    await connectDB();
    const profile = await Profile.create({
      userId: session.userId,
      name: parsed.data.name,
      relation: parsed.data.relation,
      age: parsed.data.age,
      gender: parsed.data.gender,
    });
    return NextResponse.json({ profile: profile.toObject() }, { status: 201 });
  } catch (error) {
    console.error("POST /api/profiles error:", error);
    return NextResponse.json(
      { error: "Failed to create family profile." },
      { status: 500 }
    );
  }
}
