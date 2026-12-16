import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionCookieOptions,
  verifyPin,
} from "@/lib/auth";
import { connectDB, isMongoConfigured } from "@/lib/db";
import Profile from "@/models/Profile";
import User from "@/models/User";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  pin: z
    .string()
    .trim()
    .regex(/^\d{4,6}$/, "Please enter your 4 to 6 digit PIN."),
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid login details." },
      { status: 400 }
    );
  }

  const username = parsed.data.username.toLowerCase();

  try {
    await connectDB();
    const user = await User.findOne({ username });
    if (!user || !verifyPin(parsed.data.pin, user.pinHash)) {
      return NextResponse.json(
        { error: "Invalid username or PIN. Please try again." },
        { status: 401 }
      );
    }

    let profiles = await Profile.find({ userId: user._id })
      .sort({ createdAt: 1 })
      .lean();

    if (profiles.length === 0) {
      const selfProfile = await Profile.create({
        userId: user._id,
        name: "Self",
        relation: "Self",
      });
      profiles = [selfProfile.toObject()];
    }

    const userPayload = {
      userId: String(user._id),
      username: user.username,
      displayName: user.displayName,
    };

    const token = createSessionToken(userPayload);
    const response = NextResponse.json(
      { user: userPayload, profiles },
      { status: 200 }
    );
    response.cookies.set(getSessionCookieOptions().name, token, getSessionCookieOptions());
    return response;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { error: "Unable to unlock vault right now." },
      { status: 500 }
    );
  }
}
