import type { LabReportData } from "@/types/report";

/**
 * Formats a clean, plain-text WhatsApp share message with key abnormal markers
 * and doctor questions, ending with "Analyzed with LabLens AI — By Saim".
 */
export function buildWhatsAppReportUrl(report: LabReportData): string {
  const flagged = report.biomarkers.filter((b) => b.status !== "Normal");
  const lines: string[] = [
    `*${report.reportTitle}*`,
    `Patient: ${report.patientName || "Patient"}`,
    `Date: ${report.reportDate}`,
    "",
  ];

  if (flagged.length > 0) {
    lines.push("*Key Out-of-Range Results:*");
    for (const marker of flagged.slice(0, 8)) {
      lines.push(
        `- ${marker.name}: ${marker.value} ${marker.unit} [${marker.status}] (Ref: ${marker.referenceRange})`
      );
    }
  } else {
    lines.push("*Status:* All extracted biomarkers are within normal range.");
  }

  if (report.questionsForDoctor.length > 0) {
    lines.push("");
    lines.push("*Questions for Doctor:*");
    report.questionsForDoctor.slice(0, 4).forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q}`);
    });
  }

  lines.push("");
  lines.push("Not medical advice. Discuss with a qualified doctor.");
  lines.push("Analyzed with LabLens AI — By Saim");

  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
