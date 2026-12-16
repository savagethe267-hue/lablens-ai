import { jsPDF } from "jspdf";
import { MEDICAL_DISCLAIMER } from "@/lib/constants";
import type { LabReportData } from "@/types/report";

export function downloadDoctorVisitPdf(report: LabReportData): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const maxWidth = pageWidth - margin * 2;
  let y = 44;

  const drawFooter = () => {
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 48, pageWidth - margin, pageHeight - 48);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(153, 27, 27);
    const lines = doc.splitTextToSize(MEDICAL_DISCLAIMER, maxWidth - 115);
    doc.text(lines, margin, pageHeight - 35);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(15, 118, 110);
    doc.text("LabLens AI — By Saim", pageWidth - margin, pageHeight - 32, {
      align: "right",
    });
  };

  const ensureSpace = (needed = 60) => {
    if (y + needed > pageHeight - 64) {
      drawFooter();
      doc.addPage();
      y = 44;
    }
  };

  // Hospital-Style Clinical Header
  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, pageWidth, 84, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("LabLens AI — By Saim", margin, 34);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(204, 251, 241);
  doc.text("CLINICAL VISIT SUMMARY  |  Saim Arshad", pageWidth - margin, 32, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(
    `Report: ${report.reportTitle}   |   Patient: ${
      report.patientName || "Patient"
    }   |   Date: ${report.reportDate}`,
    margin,
    58
  );

  y = 102;

  // Highlighted Medical Disclaimer Box
  const discLines = doc.splitTextToSize(MEDICAL_DISCLAIMER, maxWidth - 18);
  const discBoxH = discLines.length * 11 + 14;
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(252, 211, 77);
  doc.roundedRect(margin, y, maxWidth, discBoxH, 4, 4, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text(discLines, margin + 9, y + 14);
  y += discBoxH + 16;

  // Plain-Language Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Plain-Language Clinical Summary", margin, y);
  y += 14;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const enLines = doc.splitTextToSize(report.overallSummaryEn, maxWidth);
  doc.text(enLines, margin, y);
  y += enLines.length * 13 + 6;

  if (report.overallSummaryUr) {
    const romanLines = doc.splitTextToSize(
      `Roman Urdu: ${report.overallSummaryUr}`,
      maxWidth
    );
    doc.setTextColor(71, 85, 105);
    doc.text(romanLines, margin, y);
    y += romanLines.length * 13 + 14;
  }

  // Structured Biomarker Table (Test | Result | Reference Range | Status)
  ensureSpace(64);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Structured Biomarker Table", margin, y);
  y += 14;

  const colTestX = margin + 8;
  const colResX = margin + 210;
  const colRefX = margin + 320;
  const colStatusX = pageWidth - margin - 8;

  const drawTableHeader = () => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, maxWidth, 22, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text("Test", colTestX, y + 14);
    doc.text("Result", colResX, y + 14);
    doc.text("Reference Range", colRefX, y + 14);
    doc.text("Status", colStatusX, y + 14, { align: "right" });
    y += 22;
  };

  drawTableHeader();

  report.biomarkers.forEach((marker, idx) => {
    if (y + 24 > pageHeight - 64) {
      drawFooter();
      doc.addPage();
      y = 44;
      drawTableHeader();
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, maxWidth, 22, "F");
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 22, pageWidth - margin, y + 22);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(marker.name.slice(0, 34), colTestX, y + 14);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    doc.text(`${marker.value} ${marker.unit}`.trim().slice(0, 18), colResX, y + 14);
    doc.text((marker.referenceRange || "N/A").slice(0, 24), colRefX, y + 14);

    doc.setFont("helvetica", "bold");
    if (marker.status === "Normal") doc.setTextColor(4, 120, 87);
    else if (marker.status === "Borderline") doc.setTextColor(180, 83, 9);
    else doc.setTextColor(190, 18, 60);
    doc.text(marker.status, colStatusX, y + 14, { align: "right" });

    y += 22;
  });

  y += 16;

  // Structured Pakistani Desi Diet Plan (if available)
  if (report.desiDietPlan) {
    ensureSpace(80);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Pakistani Desi Diet & Lifestyle Notes (Discuss With Doctor)", margin, y);
    y += 14;

    const mealRows: Array<[string, string]> = [
      ["Nashta (Breakfast)", report.desiDietPlan.nashta.en],
      ["Dopehar (Lunch)", report.desiDietPlan.lunch.en],
      ["Sham Snack / Chai", report.desiDietPlan.snack.en],
      ["Raat (Dinner)", report.desiDietPlan.dinner.en],
    ];

    doc.setFontSize(9);
    for (const [label, body] of mealRows) {
      const lines = doc.splitTextToSize(`${label}: ${body}`, maxWidth);
      ensureSpace(lines.length * 12 + 4);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 118, 110);
      doc.text(`${label}:`, margin, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85);
      const bodyLines = doc.splitTextToSize(body, maxWidth - 108);
      doc.text(bodyLines, margin + 108, y);
      y += Math.max(13, bodyLines.length * 12) + 4;
    }

    if (report.desiDietPlan.include.en.length > 0) {
      y += 4;
      doc.setFont("helvetica", "bold");
      doc.setTextColor(4, 120, 87);
      doc.text("Include:", margin, y);
      y += 12;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85);
      for (const item of report.desiDietPlan.include.en) {
        const lines = doc.splitTextToSize(`• ${item}`, maxWidth);
        ensureSpace(lines.length * 12 + 3);
        doc.text(lines, margin, y);
        y += lines.length * 12 + 2;
      }
    }

    if (report.desiDietPlan.avoid.en.length > 0) {
      y += 4;
      doc.setFont("helvetica", "bold");
      doc.setTextColor(190, 18, 60);
      doc.text("Limit / Avoid:", margin, y);
      y += 12;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(51, 65, 85);
      for (const item of report.desiDietPlan.avoid.en) {
        const lines = doc.splitTextToSize(`• ${item}`, maxWidth);
        ensureSpace(lines.length * 12 + 3);
        doc.text(lines, margin, y);
        y += lines.length * 12 + 2;
      }
    }
    y += 10;
  }

  // Questions for Your Doctor (with Priority)
  const pdfQuestions =
    report.structuredQuestions && report.structuredQuestions.length > 0
      ? report.structuredQuestions.map((q) => `[${q.priority}] ${q.en}`)
      : report.questionsForDoctor;

  if (pdfQuestions.length > 0) {
    ensureSpace(50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Questions to Ask Your Doctor", margin, y);
    y += 14;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    pdfQuestions.forEach((question, idx) => {
      const qLines = doc.splitTextToSize(`${idx + 1}. ${question}`, maxWidth);
      ensureSpace(qLines.length * 13 + 4);
      doc.text(qLines, margin, y);
      y += qLines.length * 13 + 3;
    });
  }

  drawFooter();

  const safeName = report.reportTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`${safeName || "lablens-report"}-${report.reportDate}.pdf`);
}
