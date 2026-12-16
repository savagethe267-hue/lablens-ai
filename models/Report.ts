import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const BiomarkerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    value: { type: Number, required: true },
    unit: { type: String, default: "", trim: true },
    referenceRange: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Normal", "Borderline", "Low", "High", "Critical"],
      default: "Normal",
      required: true,
    },
    explanationEn: { type: String, required: true, trim: true },
    explanationUr: { type: String, required: true, trim: true },
    explanationUrduScript: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const WellnessTipsSchema = new Schema(
  {
    en: { type: [String], default: [] },
    roman: { type: [String], default: [] },
    urduScript: { type: [String], default: [] },
  },
  { _id: false }
);

const ReportSchema = new Schema({
  userId: {
    type: Schema.Types.ObjectId,
    ref: "User",
    index: true,
    required: false,
  },
  profileId: {
    type: Schema.Types.ObjectId,
    ref: "Profile",
    index: true,
    required: false,
  },
  reportTitle: { type: String, required: true, trim: true },
  reportDate: { type: String, required: true, trim: true },
  patientName: { type: String, default: "Patient", trim: true },
  overallSummaryEn: { type: String, required: true, trim: true },
  overallSummaryUr: { type: String, required: true, trim: true },
  overallSummaryUrduScript: { type: String, default: "", trim: true },
  biomarkers: { type: [BiomarkerSchema], default: [] },
  questionsForDoctor: { type: [String], default: [] },
  questionsForDoctorRoman: { type: [String], default: [] },
  questionsForDoctorUrduScript: { type: [String], default: [] },
  wellnessTips: { type: WellnessTipsSchema, default: undefined },
  createdAt: { type: Date, default: Date.now, index: true },
});

export type ReportDocument = InferSchemaType<typeof ReportSchema>;

const Report: Model<ReportDocument> =
  (mongoose.models.Report as Model<ReportDocument> | undefined) ||
  mongoose.model<ReportDocument>("Report", ReportSchema);

export default Report;
