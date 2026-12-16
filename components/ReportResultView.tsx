"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Ban,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Download,
  Filter,
  Languages,
  Moon,
  Pause,
  Play,
  Salad,
  Share2,
  Square,
  Stethoscope,
  Sun,
  TrendingUp,
  Utensils,
  Volume2,
} from "lucide-react";
import BiomarkerTrendsChart from "@/components/BiomarkerTrendsChart";
import MedicalDisclaimerBanner from "@/components/MedicalDisclaimerBanner";
import { downloadDoctorVisitPdf } from "@/lib/pdfExport";
import {
  buildWhatsAppQuestionsUrl,
  buildWhatsAppReportUrl,
} from "@/lib/whatsappShare";
import type {
  BiomarkerStatus,
  DesiDietPlan,
  DoctorQuestionItem,
  LabLanguage,
  LabReportData,
} from "@/types/report";

interface ReportResultViewProps {
  report: LabReportData;
  trendReports?: LabReportData[];
  saveStatusNote?: string;
  lang?: LabLanguage;
  onLangChange?: (nextLang: LabLanguage) => void;
}

type SectionView = "all" | "biomarkers" | "diet" | "questions" | "trends";
type PlaybackSpeed = 0.85 | 1 | 1.2;

const STATUS_BADGE_STYLES: Record<BiomarkerStatus, string> = {
  Normal: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Borderline: "bg-amber-50 text-amber-800 border-amber-300",
  Low: "bg-rose-50 text-rose-700 border-rose-300",
  High: "bg-rose-50 text-rose-700 border-rose-300",
  Critical: "bg-rose-100 text-rose-800 border-rose-400",
};

function pickSmartVoice(
  voices: SpeechSynthesisVoice[],
  lang: LabLanguage
): { voice: SpeechSynthesisVoice | null; resolvedLang: string } {
  const priority =
    lang === "en"
      ? ["en-US", "en-GB", "en-AU", "en"]
      : ["ur-PK", "ur-IN", "ur", "hi-IN", "hi"];

  if (Array.isArray(voices) && voices.length > 0) {
    for (const tag of priority) {
      const lower = tag.toLowerCase();
      const exact = voices.find((v) => v.lang?.toLowerCase() === lower);
      if (exact) return { voice: exact, resolvedLang: exact.lang };
      const prefixMatch = voices.find((v) =>
        v.lang?.toLowerCase().startsWith(lower.split("-")[0])
      );
      if (prefixMatch) {
        return { voice: prefixMatch, resolvedLang: prefixMatch.lang };
      }
    }
    const fallbackDefault = voices.find((v) => v.default) || voices[0] || null;
    if (fallbackDefault) {
      return {
        voice: fallbackDefault,
        resolvedLang: fallbackDefault.lang || (lang === "en" ? "en-US" : "ur-PK"),
      };
    }
  }

  return {
    voice: null,
    resolvedLang: lang === "en" ? "en-US" : "ur-PK",
  };
}

export default function ReportResultView({
  report,
  trendReports,
  saveStatusNote,
  lang: controlledLang,
  onLangChange,
}: ReportResultViewProps) {
  const [internalLang, setInternalLang] = useState<LabLanguage>("en");
  const lang = controlledLang ?? internalLang;
  const setLang = (nextLang: LabLanguage) => {
    setInternalLang(nextLang);
    onLangChange?.(nextLang);
  };
  const [section, setSection] = useState<SectionView>("all");
  const [abnormalOnly, setAbnormalOnly] = useState(false);

  // Voice Player State
  const [speechState, setSpeechState] = useState<"idle" | "playing" | "paused">(
    "idle"
  );
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Clinic Visit Checkboxes & Copy Feedback
  const [checkedQuestions, setCheckedQuestions] = useState<
    Record<number, boolean>
  >({});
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

  const normalizedQuestions = useMemo<DoctorQuestionItem[]>(() => {
    if (report.structuredQuestions && report.structuredQuestions.length > 0) {
      return report.structuredQuestions;
    }
    return report.questionsForDoctor.map((en, i) => ({
      priority: i < 2 ? "High Priority" : "Routine",
      en,
      roman: report.questionsForDoctorRoman?.[i] || en,
      urduScript: report.questionsForDoctorUrduScript?.[i] || en,
    }));
  }, [report]);

  const activeDietPlan = useMemo<DesiDietPlan>(() => {
    if (report.desiDietPlan) return report.desiDietPlan;
    const includeEn = report.wellnessTips?.en || [
      "Seasonal Pakistani greens (palak, saag) and lentils (daal)",
      "Whole-wheat chakki atta roti and fresh kachumar salad",
    ];
    const includeRoman = report.wellnessTips?.roman || [
      "Taza sabziyan (palak, saag) aur daalein",
      "Chakki aatay ki roti aur kachumar salad",
    ];
    const includeUrdu = report.wellnessTips?.urduScript || [
      "تازہ پالک، ساگ اور دالیں",
      "چکی آٹے کی روٹی اور تازہ سلاد",
    ];

    return {
      nashta: {
        en: "Boiled egg or kalay chanay with 1 whole-wheat chakki roti and low-sugar chai/milk.",
        roman: "Ubla anda ya kalay chanay, 1 chakki roti aur kam cheeni chai ya doodh.",
        urduScript: "ابلا ہوا انڈا یا کالے چنے، چکی آٹے کی ایک روٹی اور کم چینی والی چائے یا دودھ۔",
      },
      lunch: {
        en: "Home-cooked palak/sabzi or daal with grilled chicken/fish, salad, and 1–2 rotis.",
        roman: "Palak/sabzi ya daal, grilled chicken/machli, taza salad aur 1–2 roti.",
        urduScript: "پالک، سبزی یا دال، گرلڈ چکن یا مچھلی، تازہ سلاد اور ایک سے دو روٹی۔",
      },
      snack: {
        en: "Roasted chickpeas (bhuna chana), 2 dates (khajoor), or almonds with sugar-free tea.",
        roman: "Bhuna chana, 2 khajoor ya chand badam aur baghair cheeni chai.",
        urduScript: "بھنا چنا، دو کھجور یا چند بادام اور بغیر چینی والی چائے۔",
      },
      dinner: {
        en: "Light mixed vegetables or moong/masoor daal with whole-wheat roti made with minimal oil.",
        roman: "Halki sabzi ya moong/masoor daal aur kam oil wali roti.",
        urduScript: "ہلکی سبزی یا مونگ مسور دال اور کم تیل میں بنی روٹی۔",
      },
      include: { en: includeEn, roman: includeRoman, urduScript: includeUrdu },
      avoid: {
        en: [
          "Sugary doodh patti chai, cold drinks, and packaged juices",
          "Deep-fried samosas, pakoras, and heavy ghee parathas",
          "White-flour bakery biscuits and late heavy dinners",
        ],
        roman: [
          "Meethi doodh patti chai, cold drinks aur dabba juice",
          "Samose, pakoray aur zyada ghee walay parathay",
          "Bakery biscuits aur raat der se bhari khana",
        ],
        urduScript: [
          "میٹھی دودھ پتی چائے، کولڈ ڈرنکس اور ڈبہ جوس",
          "سموسے، پکوڑے اور زیادہ گھی والے پراٹھے",
          "بیکری بسکٹ اور رات دیر سے بھاری کھانا",
        ],
      },
    };
  }, [report]);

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

  function getMarkerExplanation(
    marker: LabReportData["biomarkers"][number]
  ): string {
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

  function getQuestionText(q: DoctorQuestionItem): string {
    if (lang === "ur") return q.urduScript || q.roman || q.en;
    if (lang === "roman") return q.roman || q.en;
    return q.en;
  }

  function getTrilingualText(t: { en: string; roman: string; urduScript: string }): string {
    if (lang === "ur") return t.urduScript || t.roman || t.en;
    if (lang === "roman") return t.roman || t.en;
    return t.en;
  }

  function getTrilingualList(list: {
    en: string[];
    roman: string[];
    urduScript: string[];
  }): string[] {
    if (lang === "ur" && list.urduScript.length > 0) return list.urduScript;
    if (lang === "roman" && list.roman.length > 0) return list.roman;
    return list.en;
  }

  function startSpeech(rateOverride?: PlaybackSpeed) {
    if (!ttsSupported) return;
    const rate = rateOverride ?? playbackSpeed;

    const summary = getSummaryText();
    const dietSpeech = [
      getTrilingualText(activeDietPlan.nashta),
      getTrilingualText(activeDietPlan.lunch),
      getTrilingualText(activeDietPlan.snack),
      getTrilingualText(activeDietPlan.dinner),
    ]
      .filter(Boolean)
      .join(". ");
    const questionSpeech = normalizedQuestions
      .slice(0, 4)
      .map((q) => getQuestionText(q))
      .join(". ");

    const fullText = [report.reportTitle, summary, dietSpeech, questionSpeech]
      .filter(Boolean)
      .join(". ");

    const { voice, resolvedLang } = pickSmartVoice(voices, lang);
    const utterance = new SpeechSynthesisUtterance(fullText);
    utterance.lang = resolvedLang;
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.onend = () => setSpeechState("idle");
    utterance.onerror = () => setSpeechState("idle");

    window.speechSynthesis.cancel();
    setSpeechState("playing");
    window.speechSynthesis.speak(utterance);
  }

  function handlePlayOrResume() {
    if (!ttsSupported) return;
    if (speechState === "paused") {
      window.speechSynthesis.resume();
      setSpeechState("playing");
      return;
    }
    startSpeech();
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
    const text = normalizedQuestions
      .map((q, i) => `${i + 1}. [${q.priority}] ${getQuestionText(q)}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedQuestions(true);
    setTimeout(() => setCopiedQuestions(false), 2000);
  }

  function toggleQuestionChecked(idx: number) {
    setCheckedQuestions((prev) => ({ ...prev, [idx]: !prev[idx] }));
  }

  const checkedCount = Object.values(checkedQuestions).filter(Boolean).length;

  return (
    <section className="space-y-5">
      <MedicalDisclaimerBanner compact />

      {/* Header, Trilingual Switcher & Audio Player Bar */}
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

            <a
              href={buildWhatsAppReportUrl(report)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share on WhatsApp
            </a>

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

        {/* Upgraded Voice Narration Player Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-teal-50/50 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-900">
              <Volume2
                className={`h-4 w-4 text-teal-700 ${
                  speechState === "playing" ? "animate-pulse" : ""
                }`}
              />
              {speechState === "playing"
                ? `Speaking (${
                    lang === "en"
                      ? "English"
                      : lang === "roman"
                      ? "Roman Urdu"
                      : "اردو"
                  })...`
                : speechState === "paused"
                ? "Audio Paused"
                : `Voice Read-Aloud (${
                    lang === "en"
                      ? "English"
                      : lang === "roman"
                      ? "Roman Urdu"
                      : "اردو"
                  })`}
            </span>

            {speechState === "playing" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-600" />
                LIVE
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white p-0.5">
              {([0.85, 1, 1.2] as PlaybackSpeed[]).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => {
                    setPlaybackSpeed(spd);
                    if (speechState === "playing") {
                      startSpeech(spd);
                    }
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                    playbackSpeed === spd
                      ? "bg-teal-700 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {spd === 1 ? "1.0x" : `${spd}x`}
                </button>
              ))}
            </div>

            {speechState !== "playing" ? (
              <button
                type="button"
                onClick={handlePlayOrResume}
                disabled={!ttsSupported}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {speechState === "paused" ? "Resume" : "Play"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePauseSpeech}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Pause className="h-3.5 w-3.5" />
                Pause
              </button>
            )}

            <button
              type="button"
              onClick={handleStopSpeech}
              disabled={speechState === "idle"}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop
            </button>
          </div>
        </div>

        {/* Summary Narrative + Status Counters */}
        <div className="mt-4 grid gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 md:grid-cols-[1fr_auto]">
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
                isRtl ? "font-urdu text-base leading-loose" : "leading-relaxed"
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

        {/* High-Contrast 4-Module Tab Bar + Biomarker Filter */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1">
            {(
              [
                { key: "all", label: "All 4 Modules", badge: null },
                {
                  key: "biomarkers",
                  label: "Report Analysis",
                  badge: report.biomarkers.length,
                },
                { key: "diet", label: "Desi Diet Plan", badge: 4 },
                {
                  key: "questions",
                  label: "Doctor Questions",
                  badge: normalizedQuestions.length,
                },
                {
                  key: "trends",
                  label: "Trend Charts",
                  badge: trendReports?.length || 1,
                },
              ] as Array<{ key: SectionView; label: string; badge: number | null }>
            ).map(({ key, label, badge }) => (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  section === key
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-700 hover:bg-white hover:text-teal-800"
                }`}
              >
                <span>{label}</span>
                {badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      section === key
                        ? "bg-white/20 text-white"
                        : "bg-teal-100 text-teal-800"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {(section === "all" || section === "biomarkers") && (
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setAbnormalOnly(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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
          )}
        </div>
      </div>

      {/* Biomarker Results Cards */}
      {(section === "all" || section === "biomarkers") &&
        (visibleBiomarkers.length === 0 ? (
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
                    isRtl ? "font-urdu text-right leading-loose" : "leading-relaxed"
                  }`}
                >
                  {getMarkerExplanation(marker)}
                </p>
              </article>
            ))}
          </div>
        ))}

      {/* Section 1: Smart "Doctor Se Poochne Wale Sawal" */}
      {(section === "all" || section === "questions") && (
        <div className="rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50/85 to-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
                <Stethoscope className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {lang === "ur"
                    ? "ڈاکٹر سے پوچھنے والے سوالات"
                    : "Doctor Se Poochne Wale Sawal (Questions for Your Doctor)"}
                </h3>
                <p className="text-xs text-slate-600">
                  Clinic checklist linked to your biomarkers ({checkedCount}/
                  {normalizedQuestions.length} checked off)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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

              <a
                href={buildWhatsAppQuestionsUrl(report, normalizedQuestions, lang)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <Share2 className="h-3.5 w-3.5" />
                Send on WhatsApp
              </a>
            </div>
          </div>

          <ul
            dir={isRtl ? "rtl" : "ltr"}
            className={`mt-4 space-y-2.5 ${isRtl ? "text-right" : ""}`}
          >
            {normalizedQuestions.map((q, idx) => {
              const isChecked = Boolean(checkedQuestions[idx]);
              return (
                <li
                  key={idx}
                  onClick={() => toggleQuestionChecked(idx)}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                    isChecked
                      ? "border-emerald-200 bg-emerald-50/70 text-slate-500"
                      : "border-teal-100 bg-white text-slate-800 hover:border-teal-300"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    aria-label={`Mark question ${idx + 1} asked`}
                    className="mt-1 h-4 w-4 shrink-0 accent-teal-700"
                  />

                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          q.priority === "High Priority"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                        }`}
                      >
                        {q.priority}
                      </span>
                    </div>
                    <p
                      className={`${
                        isChecked ? "line-through opacity-75" : ""
                      } ${
                        isRtl
                          ? "font-urdu text-base leading-loose"
                          : "leading-relaxed"
                      }`}
                    >
                      {getQuestionText(q)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Section 2: Structured Pakistani "Desi Diet Plan" */}
      {(section === "all" || section === "diet") && (
        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
                <Utensils className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {lang === "ur"
                    ? "پاکستانی دیسی ڈائٹ پلان"
                    : "Pakistani Desi Diet Plan — Rozana Ka Mamool"}
                </h3>
                <p className="text-xs text-slate-600">
                  General wellness &amp; home-food ideas tailored to your lab
                  results — please confirm dietary changes with your doctor.
                </p>
              </div>
            </div>
          </div>

          {/* 1. Rozana Ka Desi Meal Plan (4 Cards) */}
          <div className="mt-5">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
              {lang === "ur"
                ? "روزانہ کا دیسی کھانے کا پلان"
                : "Rozana Ka Desi Meal Plan"}
            </h4>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  title:
                    lang === "ur" ? "ناشتہ (Breakfast)" : "Nashta (Breakfast)",
                  icon: Sun,
                  accent: "text-amber-600 bg-amber-50 border-amber-200",
                  text: getTrilingualText(activeDietPlan.nashta),
                },
                {
                  title:
                    lang === "ur"
                      ? "دوپہر کا کھانا (Lunch)"
                      : "Dopehar Ka Khana (Lunch)",
                  icon: Salad,
                  accent: "text-emerald-700 bg-emerald-50 border-emerald-200",
                  text: getTrilingualText(activeDietPlan.lunch),
                },
                {
                  title:
                    lang === "ur"
                      ? "شام کی چائے / اسنیک"
                      : "Sham Ki Chai / Snack",
                  icon: Coffee,
                  accent: "text-teal-700 bg-teal-50 border-teal-200",
                  text: getTrilingualText(activeDietPlan.snack),
                },
                {
                  title:
                    lang === "ur"
                      ? "رات کا کھانا (Dinner)"
                      : "Raat Ka Khana (Dinner)",
                  icon: Moon,
                  accent: "text-indigo-700 bg-indigo-50 border-indigo-200",
                  text: getTrilingualText(activeDietPlan.dinner),
                },
              ].map((meal) => {
                const Icon = meal.icon;
                return (
                  <div
                    key={meal.title}
                    dir={isRtl ? "rtl" : "ltr"}
                    className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs ${
                      isRtl ? "text-right" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${meal.accent}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <h5 className="text-sm font-bold text-slate-900">
                        {meal.title}
                      </h5>
                    </div>
                    <p
                      className={`mt-2 text-sm text-slate-600 ${
                        isRtl
                          ? "font-urdu leading-loose"
                          : "leading-relaxed"
                      }`}
                    >
                      {meal.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Kya Khayein vs Kin Cheezon Se Parhez Karein */}
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div
              dir={isRtl ? "rtl" : "ltr"}
              className={`rounded-2xl border border-emerald-200 bg-white p-4 ${
                isRtl ? "text-right" : ""
              }`}
            >
              <div className="flex items-center gap-2 text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <h4 className="text-sm font-bold">
                  {lang === "ur"
                    ? "کیا کھائیں (Foods to Include)"
                    : "Kya Khayein (Foods to Include)"}
                </h4>
              </div>
              <ul className="mt-3 space-y-2">
                {getTrilingualList(activeDietPlan.include).map((item, idx) => (
                  <li
                    key={idx}
                    className={`flex items-start gap-2 text-sm text-slate-700 ${
                      isRtl ? "font-urdu leading-loose" : "leading-relaxed"
                    }`}
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              dir={isRtl ? "rtl" : "ltr"}
              className={`rounded-2xl border border-rose-200 bg-white p-4 ${
                isRtl ? "text-right" : ""
              }`}
            >
              <div className="flex items-center gap-2 text-rose-700">
                <Ban className="h-4 w-4 shrink-0" />
                <h4 className="text-sm font-bold">
                  {lang === "ur"
                    ? "کن چیزوں سے پرہیز کریں (Foods to Limit)"
                    : "Kin Cheezon Se Parhez Karein (Limit / Avoid)"}
                </h4>
              </div>
              <ul className="mt-3 space-y-2">
                {getTrilingualList(activeDietPlan.avoid).map((item, idx) => (
                  <li
                    key={idx}
                    className={`flex items-start gap-2 text-sm text-slate-700 ${
                      isRtl ? "font-urdu leading-loose" : "leading-relaxed"
                    }`}
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Module 4: Biomarker Trend Analytics */}
      {(section === "all" || section === "trends") && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <TrendingUp className="h-4 w-4 text-teal-700" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-teal-800">
              Biomarker Trend Charts
            </h3>
          </div>
          <BiomarkerTrendsChart
            reports={trendReports && trendReports.length > 0 ? trendReports : [report]}
          />
        </div>
      )}
    </section>
  );
}
