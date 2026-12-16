"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Download,
  Filter,
  Languages,
  Square,
  Stethoscope,
  Volume2,
} from "lucide-react";
import MedicalDisclaimerBanner from "@/components/MedicalDisclaimerBanner";
import { downloadDoctorVisitPdf } from "@/lib/pdfExport";
import type { BiomarkerStatus, LabReportData } from "@/types/report";

interface ReportResultViewProps {
  report: LabReportData;
  saveStatusNote?: string;
}

const STATUS_BADGE_STYLES: Record<BiomarkerStatus, string> = {
  Normal: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Low: "bg-amber-50 text-amber-800 border-amber-300",
  High: "bg-amber-50 text-amber-800 border-amber-300",
  Critical: "bg-rose-50 text-rose-700 border-rose-300",
};

export default function ReportResultView({
  report,
  saveStatusNote,
}: ReportResultViewProps) {
  const [lang, setLang] = useState<"en" | "ur">("en");
  const [abnormalOnly, setAbnormalOnly] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const [ttsSupported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window
  );

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const abnormalCount = report.biomarkers.filter(
    (b) => b.status !== "Normal"
  ).length;
  const criticalCount = report.biomarkers.filter(
    (b) => b.status === "Critical"
  ).length;
  const normalCount = report.biomarkers.length - abnormalCount;

  const visibleBiomarkers = abnormalOnly
    ? report.biomarkers.filter((b) => b.status !== "Normal")
    : report.biomarkers;

  function toggleReadAloud() {
    if (!ttsSupported) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const summary =
      lang === "ur" ? report.overallSummaryUr : report.overallSummaryEn;
    const flagged = report.biomarkers.filter((b) => b.status !== "Normal");
    const markerSpeech = flagged
      .map((b) => {
        const exp = lang === "ur" ? b.explanationUr : b.explanationEn;
        return `${b.name}: ${b.value} ${b.unit}, status ${b.status}. ${exp}`;
      })
      .join(" ");

    const fullText = [report.reportTitle, summary, markerSpeech]
      .filter(Boolean)
      .join(". ");

    const utterance = new SpeechSynthesisUtterance(fullText);
    utterance.lang = lang === "ur" ? "ur-PK" : "en-US";
    utterance.rate = 0.96;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.cancel();
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function handleCopyQuestions() {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    const text = report.questionsForDoctor
      .map((q, i) => `${i + 1}. ${q}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedQuestions(true);
    setTimeout(() => setCopiedQuestions(false), 2000);
  }

  return (
    <section className="space-y-5">
      <MedicalDisclaimerBanner compact />

      {/* Header & Controls Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 border border-teal-200">
                <Activity className="h-3.5 w-3.5" />
                {report.reportDate}
              </span>
              {report.isSample && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  Sample Demo Report
                </span>
              )}
              {saveStatusNote && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200">
                  {saveStatusNote}
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
              {report.reportTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Patient: <span className="font-medium text-slate-700">{report.patientName || "Patient"}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* English / Roman Urdu Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setLang("en")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  lang === "en"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Languages className="h-3.5 w-3.5" />
                English
              </button>
              <button
                type="button"
                onClick={() => setLang("ur")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  lang === "ur"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Roman Urdu
              </button>
            </div>

            {/* Read Aloud Button */}
            <button
              type="button"
              onClick={toggleReadAloud}
              disabled={!ttsSupported}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                isSpeaking
                  ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              } disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Audio
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-teal-700" />
                  Read Aloud
                </>
              )}
            </button>

            {/* Download Doctor-Visit PDF */}
            <button
              type="button"
              onClick={() => downloadDoctorVisitPdf(report)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Download Doctor-Visit PDF
            </button>
          </div>
        </div>

        {/* Summary Narrative + Status Counters */}
        <div className="mt-5 grid gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 md:grid-cols-[1fr_auto]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              {lang === "en"
                ? "Plain-Language Summary"
                : "Roman Urdu Khulasa"}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {lang === "en" ? report.overallSummaryEn : report.overallSummaryUr}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-end md:justify-center">
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {normalCount} Normal
            </span>
            <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              {abnormalCount - criticalCount} Low / High
            </span>
            {criticalCount > 0 && (
              <span className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
                {criticalCount} Critical
              </span>
            )}
          </div>
        </div>

        {/* All Tests vs Out-of-Range Only Filter */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-sm font-medium text-slate-700">
            Showing{" "}
            <span className="font-semibold text-slate-900">
              {visibleBiomarkers.length}
            </span>{" "}
            of {report.biomarkers.length} biomarkers
          </p>

          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setAbnormalOnly(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                !abnormalOnly
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All Tests ({report.biomarkers.length})
            </button>
            <button
              type="button"
              onClick={() => setAbnormalOnly(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                abnormalOnly
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Out-of-Range Only ({abnormalCount})
            </button>
          </div>
        </div>
      </div>

      {/* Biomarker Results Cards */}
      {visibleBiomarkers.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center text-sm font-medium text-emerald-800">
          All biomarkers in this report are within the normal reference range.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {visibleBiomarkers.map((marker, index) => (
            <article
              key={`${marker.name}-${index}`}
              className={`rounded-2xl border bg-white p-4 shadow-xs transition ${
                marker.status === "Critical"
                  ? "border-rose-300 ring-1 ring-rose-100"
                  : marker.status === "Normal"
                  ? "border-slate-200"
                  : "border-amber-300 ring-1 ring-amber-100"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {marker.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Reference: {marker.referenceRange || "N/A"}
                  </p>
                </div>

                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    STATUS_BADGE_STYLES[marker.status]
                  }`}
                >
                  {marker.status}
                </span>
              </div>

              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-slate-900">
                  {marker.value}
                </span>
                {marker.unit && (
                  <span className="text-sm font-medium text-slate-500">
                    {marker.unit}
                  </span>
                )}
              </div>

              <p className="mt-2.5 border-t border-slate-100 pt-2.5 text-sm leading-relaxed text-slate-600">
                {lang === "en" ? marker.explanationEn : marker.explanationUr}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* Questions to Ask Your Doctor Card */}
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/80 to-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                Questions to Ask Your Doctor
              </h3>
              <p className="text-xs text-slate-600">
                Tailored checklist to bring to your appointment.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyQuestions}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-white px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50"
          >
            {copiedQuestions ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Questions
              </>
            )}
          </button>
        </div>

        <ul className="mt-4 space-y-2.5">
          {report.questionsForDoctor.map((q, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-teal-100 bg-white px-3.5 py-2.5 text-sm text-slate-700"
            >
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800">
                {idx + 1}
              </span>
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
