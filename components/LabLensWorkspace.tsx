"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Eye,
  FileText,
  FlaskConical,
  History,
  Loader2,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import BiomarkerTrendsChart from "@/components/BiomarkerTrendsChart";
import MedicalDisclaimerBanner from "@/components/MedicalDisclaimerBanner";
import ReportResultView from "@/components/ReportResultView";
import { prepareLabReportUpload } from "@/lib/imageCompression";
import { SAMPLE_REPORTS } from "@/lib/sampleReports";
import type { LabReportData } from "@/types/report";

export default function LabLensWorkspace() {
  const [activeTab, setActiveTab] = useState<"analyze" | "history">("analyze");
  const [activeReport, setActiveReport] = useState<LabReportData | null>(null);
  const [saveNote, setSaveNote] = useState<string>("");

  const [savedReports, setSavedReports] = useState<LabReportData[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [dbConfigured, setDbConfigured] = useState(true);

  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadInfo, setUploadInfo] = useState("");
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  async function loadSavedReports() {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        reports?: LabReportData[];
        dbConfigured?: boolean;
      };
      if (res.ok && Array.isArray(data.reports)) {
        setSavedReports(data.reports);
        setDbConfigured(data.dbConfigured !== false);
      }
    } catch {
      // Keep UI usable even if offline or DB unavailable
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/reports", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          reports?: LabReportData[];
          dbConfigured?: boolean;
        };
        if (active && res.ok && Array.isArray(data.reports)) {
          setSavedReports(data.reports);
          setDbConfigured(data.dbConfigured !== false);
        }
      })
      .catch(() => {
        // Keep UI usable even if offline or DB unavailable
      })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleFileSelection(file: File | undefined | null) {
    if (!file) return;
    setError("");
    setSaveNote("");
    setAnalyzing(true);
    setUploadInfo("Preparing file for sharp OCR...");

    try {
      const prepared = await prepareLabReportUpload(file);
      const kb = Math.max(1, Math.round(prepared.preparedBytes / 1024));
      setUploadInfo(
        prepared.mimeType === "application/pdf"
          ? `Uploading PDF (${kb} KB) to LabLens AI...`
          : `Compressed photo to ${kb} KB JPEG. Extracting biomarkers...`
      );

      const response = await fetch("/api/analyze-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileBase64: prepared.fileBase64,
          mimeType: prepared.mimeType,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        report?: LabReportData;
        saved?: boolean;
        warning?: string;
        error?: string;
      };

      if (!response.ok || !data.report) {
        throw new Error(
          data.error || `Failed to analyze report (HTTP ${response.status}).`
        );
      }

      setActiveReport(data.report);
      setSaveNote(
        data.saved
          ? "Saved to MongoDB History"
          : data.warning || "Analyzed in preview mode"
      );
      setActiveTab("analyze");
      if (data.saved) {
        await loadSavedReports();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to analyze this lab report. Please try a clearer image."
      );
    } finally {
      setAnalyzing(false);
      setUploadInfo("");
    }
  }

  function handleLoadSample(sampleIndex: number) {
    const sample = SAMPLE_REPORTS[sampleIndex];
    if (!sample) return;
    setError("");
    setSaveNote("Interactive Sample Mode (Not Saved to DB)");
    setActiveReport(sample.report);
    setActiveTab("analyze");
  }

  async function handleDeleteReport(id: string) {
    setDeletingId(id);
    setError("");
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete report.");
      }
      setSavedReports((prev) => prev.filter((item) => item._id !== id));
      if (activeReport?._id === id) {
        setActiveReport(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete report."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const trendReports =
    savedReports.length > 0
      ? savedReports
      : activeReport
      ? [activeReport]
      : SAMPLE_REPORTS.map((s) => s.report);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  LabLens AI
                </h1>
                <span className="rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold tracking-wider text-teal-800">
                  BY SAIM
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Smart Lab Report Explainer &amp; Biomarker Tracker &bull; Saim Arshad
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("analyze")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                activeTab === "analyze"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UploadCloud className="h-4 w-4" />
              Analyze Report
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                activeTab === "history"
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="h-4 w-4" />
              History &amp; Trends
              <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                {savedReports.length}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Mandatory Top Disclaimer Banner */}
        <MedicalDisclaimerBanner />

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activeTab === "analyze" ? (
          <div className="space-y-6">
            {/* Uploader + Sample Demo Mode Card */}
            <section className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              {/* Upload Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handleFileSelection(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col justify-between rounded-2xl border-2 border-dashed p-6 transition ${
                  isDragging
                    ? "border-teal-600 bg-teal-50/70"
                    : "border-slate-300 bg-white hover:border-teal-500/70"
                }`}
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    <FileText className="h-3.5 w-3.5" />
                    CBC • Lipid • LFT • KFT • Thyroid • HbA1c
                  </span>
                  <h2 className="mt-3 text-xl font-bold text-slate-900">
                    Upload Lab Report Photo or PDF
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Drag &amp; drop your lab report here. Photos are resized in
                    your browser (&le;1400px, &lt;400 KB) for crisp OCR; PDFs up
                    to 3.5 MB are supported directly.
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileSelection(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileSelection(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {analyzing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UploadCloud className="h-4 w-4" />
                    )}
                    {analyzing ? "Analyzing Report..." : "Choose File / PDF"}
                  </button>

                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4 text-teal-700" />
                    Take Photo
                  </button>
                </div>

                {uploadInfo && (
                  <p className="mt-3 text-xs font-medium text-teal-800">
                    {uploadInfo}
                  </p>
                )}
              </div>

              {/* Try Sample Lab Report Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div>
                  <div className="flex items-center gap-2 text-teal-700">
                    <Sparkles className="h-5 w-5" />
                    <h2 className="text-lg font-bold text-slate-900">
                      Try Sample Lab Report
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    No report nearby? Load a realistic demo report in one click
                    to inspect flags, English/Roman Urdu explanations, Read Aloud,
                    and PDF export.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    {SAMPLE_REPORTS.map((sample, idx) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleLoadSample(idx)}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-teal-400 hover:bg-teal-50/50"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {sample.label}
                          </p>
                          <p className="text-xs text-slate-500">
                            {sample.badge}
                          </p>
                        </div>
                        <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-teal-800 shadow-2xs border border-slate-200">
                          Load
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-500">
                  Tip: Saved reports automatically appear in{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className="font-semibold text-teal-700 underline-offset-2 hover:underline"
                  >
                    History &amp; Trends
                  </button>
                  .
                </p>
              </div>
            </section>

            {/* Active Report Results */}
            {activeReport && (
              <ReportResultView
                report={activeReport}
                saveStatusNote={saveNote}
              />
            )}
          </div>
        ) : (
          /* History & Biomarker Trend Charts Tab */
          <div className="space-y-6">
            {!dbConfigured && (
              <div className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs text-slate-600">
                MongoDB is not configured (`MONGODB_URI` missing). Displaying
                sample/preview data in trend chart until a database URI is set.
              </div>
            )}

            <BiomarkerTrendsChart reports={trendReports} />

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Saved Lab Reports
                  </h2>
                  <p className="text-xs text-slate-500">
                    Reports extracted by LabLens AI and persisted in MongoDB.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadSavedReports()}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Refresh
                </button>
              </div>

              {loadingHistory ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                  Loading saved reports...
                </div>
              ) : savedReports.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No saved reports in MongoDB yet.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload a lab report photo or PDF on the Analyze tab to build
                    your personal biomarker timeline.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {savedReports.map((item) => {
                    const flagged = item.biomarkers.filter(
                      (b) => b.status !== "Normal"
                    ).length;
                    return (
                      <div
                        key={item._id}
                        className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-slate-900">
                              {item.reportTitle}
                            </h3>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                              {item.reportDate}
                            </span>
                            {flagged > 0 ? (
                              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                                {flagged} Out-of-Range
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                                All Normal
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                            {item.patientName} &bull; {item.biomarkers.length}{" "}
                            biomarkers extracted
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveReport(item);
                              setSaveNote("Loaded from MongoDB History");
                              setActiveTab("analyze");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5 text-teal-700" />
                            View
                          </button>
                          {item._id && (
                            <button
                              type="button"
                              disabled={deletingId === item._id}
                              onClick={() => void handleDeleteReport(item._id!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <p className="font-medium text-slate-700">
            LabLens AI &bull; Developed by{" "}
            <span className="font-semibold text-teal-800">Saim Arshad</span>{" "}
            <span className="ml-1 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 border border-teal-200">
              BY SAIM
            </span>
          </p>
          <p>For educational &amp; informational reference only.</p>
        </div>
      </footer>
    </div>
  );
}
