import { jsPDF } from "jspdf";
import { MEDICAL_DISCLAIMER } from "@/lib/constants";
import type { LabReportData } from "@/types/report";

export function downloadDoctorVisitPdf(report: LabReportData): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 48;

  const ensureSpace = (needed = 60) => {
    if (y + needed > pageHeight - 70) {
      drawFooter();
      doc.addPage();
      y = 48;
    }
  };

  const drawFooter = () => {
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 54, pageWidth - margin, pageHeight - 54);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(153, 27, 27);
    const lines = doc.splitTextToSize(MEDICAL_DISCLAIMER, maxWidth - 110);
    doc.text(lines, margin, pageHeight - 40);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text("Built by Saim Arshad", pageWidth - margin, pageHeight - 36, {
      align: "right",
    });
  };

  // Header Banner
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 82, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("LabLens AI — Doctor Visit Summary", margin, 36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(204, 251, 241);
  doc.text("BY SAIM  |  Saim Arshad", pageWidth - margin, 34, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(
    `${report.reportTitle}  |  Report Date: ${report.reportDate}  |  Patient: ${report.patientName || "Patient"}`,
    margin,
    58
  );

  y = 104;

  // Clinical Reference Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("Plain-Language Summary", margin, y);
  y += 16;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const summaryEnLines = doc.splitTextToSize(report.overallSummaryEn, maxWidth);
  doc.text(summaryEnLines, margin, y);
  y += summaryEnLines.length * 14 + 8;

  const summaryUrLines = doc.splitTextToSize(
    `Roman Urdu: ${report.overallSummaryUr}`,
    maxWidth
  );
  doc.setTextColor(71, 85, 105);
  doc.text(summaryUrLines, margin, y);
  y += summaryUrLines.length * 14 + 16;

  // Out-of-Range Highlight Count
  const flagged = report.biomarkers.filter((b) => b.status !== "Normal");
  ensureSpace(40);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Biomarker Results (${flagged.length} Out-of-Range of ${report.biomarkers.length} Tests)`,
    margin,
    y
  );
  y += 18;

  for (const marker of report.biomarkers) {
    const noteLines = doc.splitTextToSize(marker.explanationEn, maxWidth - 16);
    const blockHeight = 32 + noteLines.length * 12;
    ensureSpace(blockHeight);

    const isFlagged = marker.status !== "Normal";
    doc.setFillColor(isFlagged ? 255 : 248, isFlagged ? 247 : 250, isFlagged ? 237 : 252);
    doc.setDrawColor(isFlagged ? 251 : 226, isFlagged ? 191 : 232, isFlagged ? 36 : 240);
    doc.roundedRect(margin, y - 12, maxWidth, blockHeight - 4, 4, 4, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${marker.name}: ${marker.value} ${marker.unit}`.trim(),
      margin + 10,
      y + 2
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    if (marker.status === "Critical") doc.setTextColor(185, 28, 28);
    else if (marker.status === "High" || marker.status === "Low") {
      doc.setTextColor(180, 83, 9);
    } else doc.setTextColor(21, 128, 61);
    doc.text(
      `[${marker.status}] Ref: ${marker.referenceRange}`,
      pageWidth - margin - 10,
      y + 2,
      { align: "right" }
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(noteLines, margin + 10, y + 18);

    y += blockHeight + 6;
  }

  // Questions for Doctor
  if (report.questionsForDoctor.length > 0) {
    ensureSpace(50);
    y += 8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("Questions to Ask Your Doctor", margin, y);
    y += 16;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    report.questionsForDoctor.forEach((question, idx) => {
      const qLines = doc.splitTextToSize(`${idx + 1}. ${question}`, maxWidth);
      ensureSpace(qLines.length * 14 + 6);
      doc.text(qLines, margin, y);
      y += qLines.length * 14 + 4;
    });
  }

  drawFooter();

  const safeName = report.reportTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`${safeName || "lablens-report"}-${report.reportDate}.pdf`);
}
