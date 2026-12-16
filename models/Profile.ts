import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const ProfileSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    relation: {
      type: String,
      default: "Family",
      trim: true,
    },
    age: {
      type: String,
      default: "",
      trim: true,
    },
    gender: {
      type: String,
      default: "",
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "profiles" }
);

export type ProfileDocument = InferSchemaType<typeof ProfileSchema>;

const Profile: Model<ProfileDocument> =
  (mongoose.models.Profile as Model<ProfileDocument> | undefined) ||
  mongoose.model<ProfileDocument>("Profile", ProfileSchema);

export default Profile;
