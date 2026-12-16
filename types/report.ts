export type LabLanguage = "en" | "roman" | "ur";

export type BiomarkerStatus =
  | "Normal"
  | "Borderline"
  | "Low"
  | "High"
  | "Critical";

export type DoctorQuestionPriority = "High Priority" | "Routine";

export interface DoctorQuestionItem {
  priority: DoctorQuestionPriority;
  en: string;
  roman: string;
  urduScript: string;
}

export interface TrilingualText {
  en: string;
  roman: string;
  urduScript: string;
}

export interface TrilingualList {
  en: string[];
  roman: string[];
  urduScript: string[];
}

export interface DesiDietPlan {
  nashta: TrilingualText;
  lunch: TrilingualText;
  snack: TrilingualText;
  dinner: TrilingualText;
  include: TrilingualList;
  avoid: TrilingualList;
}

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
  questionsForDoctor: string[]; // English plain array (kept for compatibility)
  questionsForDoctorRoman?: string[];
  questionsForDoctorUrduScript?: string[];
  structuredQuestions?: DoctorQuestionItem[];
  desiDietPlan?: DesiDietPlan;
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
