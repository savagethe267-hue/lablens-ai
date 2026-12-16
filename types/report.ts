export type BiomarkerStatus = "Normal" | "Low" | "High" | "Critical";

export interface BiomarkerItem {
  name: string;
  value: number;
  unit: string;
  referenceRange: string;
  status: BiomarkerStatus;
  explanationEn: string;
  explanationUr: string;
}

export interface LabReportData {
  _id?: string;
  reportTitle: string;
  reportDate: string;
  patientName: string;
  overallSummaryEn: string;
  overallSummaryUr: string;
  biomarkers: BiomarkerItem[];
  questionsForDoctor: string[];
  isSample?: boolean;
  createdAt?: string;
}
