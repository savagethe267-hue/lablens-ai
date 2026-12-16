import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPin,
} from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Profile from "@/models/Profile";
import User from "@/models/User";

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(32, "Username cannot exceed 32 characters.")
    .regex(
      /^[a-zA-Z0-9_-]+$/,
      "Username may only contain letters, numbers, underscores, or hyphens."
    ),
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, "PIN must be strictly 4 to 6 digits."),
});

export async function POST(request: Request) {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MONGODB_URI is not configured on the server." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid registration details." },
      { status: 400 }
    );
  }

  const displayName = parsed.data.username;
  const username = displayName.toLowerCase();

  try {
    await connectDB();

    const existing = await User.findOne({ username }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "That username is already registered. Please sign in with your PIN." },
        { status: 409 }
      );
    }

    const createdUser = await User.create({
      username,
      displayName,
      pinHash: hashPin(parsed.data.pin),
    });

    const defaultProfile = await Profile.create({
      userId: createdUser._id,
      name: "Self",
      relation: "Self",
    });

    const userPayload = {
      userId: String(createdUser._id),
      username: createdUser.username,
      displayName: createdUser.displayName,
    };

    const token = createSessionToken(userPayload);
    const response = NextResponse.json(
      {
        user: userPayload,
        profiles: [defaultProfile.toObject()],
      },
      { status: 201 }
    );
    response.cookies.set(getSessionCookieOptions().name, token, getSessionCookieOptions());
    return response;
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { error: "Failed to create your private vault account." },
      { status: 500 }
    );
  }
}
