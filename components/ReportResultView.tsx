"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Download,
  Filter,
  Languages,
  Leaf,
  Pause,
  Play,
  Share2,
  Square,
  Stethoscope,
  Volume2,
} from "lucide-react";
import MedicalDisclaimerBanner from "@/components/MedicalDisclaimerBanner";
import { downloadDoctorVisitPdf } from "@/lib/pdfExport";
import { buildWhatsAppReportUrl } from "@/lib/whatsappShare";
import type { BiomarkerStatus, LabLanguage, LabReportData } from "@/types/report";

interface ReportResultViewProps {
  report: LabReportData;
  saveStatusNote?: string;
}

const STATUS_BADGE_STYLES: Record<BiomarkerStatus, string> = {
  Normal: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Borderline: "bg-amber-50 text-amber-800 border-amber-300",
  Low: "bg-rose-50 text-rose-700 border-rose-300",
  High: "bg-rose-50 text-rose-700 border-rose-300",
  Critical: "bg-rose-100 text-rose-800 border-rose-400",
};

function pickVoice(voices: SpeechSynthesisVoice[], prefixes: string[]) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  for (const prefix of prefixes) {
    const lower = prefix.toLowerCase();
    const exact = voices.find((v) => v.lang?.toLowerCase() === lower);
    if (exact) return exact;
    const base = lower.split("-")[0];
    const partial = voices.find((v) => v.lang?.toLowerCase().startsWith(base));
    if (partial) return partial;
  }
  return null;
}

export default function ReportResultView({
  report,
  saveStatusNote,
}: ReportResultViewProps) {
  const [lang, setLang] = useState<LabLanguage>("en");
  const [abnormalOnly, setAbnormalOnly] = useState(false);
  const [speechState, setSpeechState] = useState<"idle" | "playing" | "paused">(
    "idle"
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [copiedQuestions, setCopiedQuestions] = useState(false);

  const [ttsSupported] = useState(
    () => typeof window !== "undefined" && "speechSynthesis" in window
  );

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (Array.isArray(list) && list.length > 0) setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const isRtl = lang === "ur";
  const abnormalMarkers = report.biomarkers.filter(
    (b) => b.status !== "Normal"
  );
  const borderlineCount = report.biomarkers.filter(
    (b) => b.status === "Borderline"
  ).length;
  const highLowCount = report.biomarkers.filter(
    (b) => b.status === "Low" || b.status === "High" || b.status === "Critical"
  ).length;
  const normalCount = report.biomarkers.length - abnormalMarkers.length;

  const visibleBiomarkers = abnormalOnly ? abnormalMarkers : report.biomarkers;

  function getSummaryText(): string {
    if (lang === "ur") {
      return (
        report.overallSummaryUrduScript ||
        report.overallSummaryUr ||
        report.overallSummaryEn
      );
    }
    if (lang === "roman") {
      return report.overallSummaryUr || report.overallSummaryEn;
    }
    return report.overallSummaryEn;
  }

  function getMarkerExplanation(marker: LabReportData["biomarkers"][number]): string {
    if (lang === "ur") {
      return (
        marker.explanationUrduScript ||
        marker.explanationUr ||
        marker.explanationEn
      );
    }
    if (lang === "roman") {
      return marker.explanationUr || marker.explanationEn;
    }
    return marker.explanationEn;
  }

  function getDoctorQuestions(): string[] {
    if (lang === "ur" && report.questionsForDoctorUrduScript?.length) {
      return report.questionsForDoctorUrduScript;
    }
    if (lang === "roman" && report.questionsForDoctorRoman?.length) {
      return report.questionsForDoctorRoman;
    }
    return report.questionsForDoctor;
  }

  function getWellnessTips(): string[] {
    if (!report.wellnessTips) return [];
    if (lang === "ur" && report.wellnessTips.urduScript?.length) {
      return report.wellnessTips.urduScript;
    }
    if (lang === "roman" && report.wellnessTips.roman?.length) {
      return report.wellnessTips.roman;
    }
    return report.wellnessTips.en || [];
  }

  function handlePlaySpeech() {
    if (!ttsSupported) return;

    if (speechState === "paused") {
      window.speechSynthesis.resume();
      setSpeechState("playing");
      return;
    }

    const summary = getSummaryText();
    const flagged = report.biomarkers.filter((b) => b.status !== "Normal");
    const markerSpeech = flagged
      .map((b) => `${b.name}: ${b.value} ${b.unit}. ${getMarkerExplanation(b)}`)
      .join(" ");
    const tips = getWellnessTips().join(" ");

    const fullText = [report.reportTitle, summary, markerSpeech, tips]
      .filter(Boolean)
      .join(". ");

    const utterance = new SpeechSynthesisUtterance(fullText);
    if (lang === "en") {
      utterance.lang = "en-US";
      const v = pickVoice(voices, ["en-US", "en-GB", "en"]);
      if (v) utterance.voice = v;
    } else {
      const v = pickVoice(voices, ["ur-PK", "ur", "hi-IN", "hi"]);
      utterance.lang = v?.lang || "ur-PK";
      if (v) utterance.voice = v;
    }
    utterance.rate = 0.95;
    utterance.onend = () => setSpeechState("idle");
    utterance.onerror = () => setSpeechState("idle");

    window.speechSynthesis.cancel();
    setSpeechState("playing");
    window.speechSynthesis.speak(utterance);
  }

  function handlePauseSpeech() {
    if (!ttsSupported || speechState !== "playing") return;
    window.speechSynthesis.pause();
    setSpeechState("paused");
  }

  function handleStopSpeech() {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setSpeechState("idle");
  }

  async function handleCopyQuestions() {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    const text = getDoctorQuestions()
      .map((q, i) => `${i + 1}. ${q}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedQuestions(true);
    setTimeout(() => setCopiedQuestions(false), 2000);
  }

  const activeQuestions = getDoctorQuestions();
  const activeTips = getWellnessTips();

  return (
    <section className="space-y-5">
      <MedicalDisclaimerBanner compact />

      {/* Header & Controls Card */}
      <div className="rounded-3xl border border-slate-200/90 bg-white/95 p-5 shadow-md shadow-slate-200/50 backdrop-blur sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                <Activity className="h-3.5 w-3.5" />
                {report.reportDate}
              </span>
              {report.isSample && (
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  Sample Demo Report
                </span>
              )}
              {saveStatusNote && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  {saveStatusNote}
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
              {report.reportTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Patient:{" "}
              <span className="font-semibold text-slate-800">
                {report.patientName || "Patient"}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3-Way Language Switcher */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  handleStopSpeech();
                  setLang("en");
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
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
                onClick={() => {
                  handleStopSpeech();
                  setLang("roman");
                }}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  lang === "roman"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Roman Urdu
              </button>
              <button
                type="button"
                onClick={() => {
                  handleStopSpeech();
                  setLang("ur");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  lang === "ur"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                اردو
              </button>
            </div>

            {/* Play / Pause / Stop Voice Read-Aloud */}
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
              {speechState !== "playing" ? (
                <button
                  type="button"
                  onClick={handlePlaySpeech}
                  disabled={!ttsSupported}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-40"
                >
                  {speechState === "paused" ? (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  {speechState === "paused" ? "Resume" : "Read Aloud"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePauseSpeech}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pause
                </button>
              )}
              {speechState !== "idle" && (
                <button
                  type="button"
                  onClick={handleStopSpeech}
                  aria-label="Stop speech"
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Square className="h-3 w-3 fill-current" />
                  Stop
                </button>
              )}
            </div>

            {/* 1-Click Share on WhatsApp */}
            <a
              href={buildWhatsAppReportUrl(report)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share on WhatsApp
            </a>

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
        <div className="mt-5 grid gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 md:grid-cols-[1fr_auto]">
          <div dir={isRtl ? "rtl" : "ltr"} className={isRtl ? "text-right" : ""}>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              {lang === "en"
                ? "Plain-Language Summary"
                : lang === "roman"
                ? "Roman Urdu Khulasa"
                : "رپورٹ کا آسان خلاصہ"}
            </p>
            <p
              className={`mt-1.5 text-sm text-slate-700 ${
                isRtl ? "leading-loose text-base" : "leading-relaxed"
              }`}
            >
              {getSummaryText()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-end md:justify-center">
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {normalCount} Normal
            </span>
            {borderlineCount > 0 && (
              <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {borderlineCount} Borderline
              </span>
            )}
            <span className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
              {highLowCount} High / Low
            </span>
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
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              Out-of-Range Only ({abnormalMarkers.length})
            </button>
          </div>
        </div>
      </div>

      {/* Biomarker Results Cards */}
      {visibleBiomarkers.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-6 text-center text-sm font-medium text-emerald-800">
          All biomarkers in this report are within the normal reference range.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {visibleBiomarkers.map((marker, index) => (
            <article
              key={`${marker.name}-${index}`}
              className={`rounded-2xl border bg-white p-4 shadow-xs transition hover:shadow-md ${
                marker.status === "Normal"
                  ? "border-slate-200"
                  : marker.status === "Borderline"
                  ? "border-amber-300 ring-1 ring-amber-100"
                  : "border-rose-300 ring-1 ring-rose-100"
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

              <p
                dir={isRtl ? "rtl" : "ltr"}
                className={`mt-2.5 border-t border-slate-100 pt-2.5 text-sm text-slate-600 ${
                  isRtl ? "text-right leading-loose" : "leading-relaxed"
                }`}
              >
                {getMarkerExplanation(marker)}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* Pakistani Diet & Lifestyle Wellness Suggestions */}
      {activeTips.length > 0 && (
        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/75 to-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                {lang === "ur"
                  ? "پاکستانی غذا اور طرزِ زندگی کے مشورے"
                  : "Pakistani Diet & Lifestyle Tips"}
              </h3>
              <p className="text-xs text-slate-600">
                General wellness &amp; nutrition ideas to discuss with your
                doctor — not a medical prescription.
              </p>
            </div>
          </div>

          <ul
            dir={isRtl ? "rtl" : "ltr"}
            className={`mt-4 space-y-2.5 ${isRtl ? "text-right" : ""}`}
          >
            {activeTips.map((tip, idx) => (
              <li
                key={idx}
                className={`flex items-start gap-2.5 rounded-xl border border-emerald-100 bg-white px-3.5 py-2.5 text-sm text-slate-700 ${
                  isRtl ? "leading-loose" : "leading-relaxed"
                }`}
              >
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-emerald-600" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Questions to Ask Your Doctor Card */}
      <div className="rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50/80 to-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white">
              <Stethoscope className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                {lang === "ur"
                  ? "ڈاکٹر سے پوچھنے کے سوالات"
                  : "Questions to Ask Your Doctor"}
              </h3>
              <p className="text-xs text-slate-600">
                Tailored checklist to bring to your next consultation.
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

        <ul
          dir={isRtl ? "rtl" : "ltr"}
          className={`mt-4 space-y-2.5 ${isRtl ? "text-right" : ""}`}
        >
          {activeQuestions.map((q, idx) => (
            <li
              key={idx}
              className={`flex items-start gap-2.5 rounded-xl border border-teal-100 bg-white px-3.5 py-2.5 text-sm text-slate-700 ${
                isRtl ? "leading-loose" : "leading-relaxed"
              }`}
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
