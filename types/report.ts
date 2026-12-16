export type LabLanguage = "en" | "roman" | "ur";

export type BiomarkerStatus =
  | "Normal"
  | "Borderline"
  | "Low"
  | "High"
  | "Critical";

export interface BiomarkerItem {
  name: string;
  value: number;
  unit: string;
  referenceRange: string;
  status: BiomarkerStatus;
  explanationEn: string;
  explanationUr: string; // Roman Urdu (kept for backward compatibility)
  explanationUrduScript?: string; // Proper اردو script
}

export interface WellnessTipsTrilingual {
  en: string[];
  roman: string[];
  urduScript: string[];
}

export interface LabReportData {
  _id?: string;
  userId?: string;
  profileId?: string;
  reportTitle: string;
  reportDate: string;
  patientName: string;
  overallSummaryEn: string;
  overallSummaryUr: string; // Roman Urdu
  overallSummaryUrduScript?: string; // Proper اردو script
  biomarkers: BiomarkerItem[];
  questionsForDoctor: string[]; // English questions
  questionsForDoctorRoman?: string[];
  questionsForDoctorUrduScript?: string[];
  wellnessTips?: WellnessTipsTrilingual;
  isSample?: boolean;
  createdAt?: string;
}

export interface VaultUser {
  userId: string;
  username: string;
  displayName: string;
}

export interface FamilyProfile {
  _id: string;
  userId?: string;
  name: string;
  relation?: string;
  age?: string;
  gender?: string;
  createdAt?: string;
}
