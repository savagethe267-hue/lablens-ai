"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Eye,
  FileText,
  FlaskConical,
  History,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
} from "lucide-react";
import BiomarkerTrendsChart from "@/components/BiomarkerTrendsChart";
import MedicalDisclaimerBanner from "@/components/MedicalDisclaimerBanner";
import PinVaultModal from "@/components/PinVaultModal";
import ReportResultView from "@/components/ReportResultView";
import { prepareLabReportUpload } from "@/lib/imageCompression";
import { SAMPLE_REPORTS } from "@/lib/sampleReports";
import type { FamilyProfile, LabReportData, VaultUser } from "@/types/report";

export default function LabLensWorkspace() {
  const [activeTab, setActiveTab] = useState<"analyze" | "history">("analyze");
  const [activeReport, setActiveReport] = useState<LabReportData | null>(null);
  const [saveNote, setSaveNote] = useState<string>("");

  // PIN Vault & Family Profiles State
  const [user, setUser] = useState<VaultUser | null>(null);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>("");
  const [historyFilterProfileId, setHistoryFilterProfileId] =
    useState<string>("all");

  // Add Family Member inline form
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileAge, setNewProfileAge] = useState("");
  const [newProfileGender, setNewProfileGender] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Reports & History State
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

  const loadVaultData = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [meRes, reportsRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/reports", { cache: "no-store" }),
      ]);

      const meData = (await meRes.json().catch(() => ({}))) as {
        user?: VaultUser | null;
      };
      const reportsData = (await reportsRes.json().catch(() => ({}))) as {
        reports?: LabReportData[];
        dbConfigured?: boolean;
      };

      const currentUser = meData.user ?? null;
      setUser(currentUser);
      setDbConfigured(reportsData.dbConfigured !== false);
      setSavedReports(
        currentUser && Array.isArray(reportsData.reports)
          ? reportsData.reports
          : []
      );

      if (currentUser) {
        const profRes = await fetch("/api/profiles", { cache: "no-store" });
        const profData = (await profRes.json().catch(() => ({}))) as {
          profiles?: FamilyProfile[];
        };
        if (profRes.ok && Array.isArray(profData.profiles)) {
          setProfiles(profData.profiles);
          setActiveProfileId((prev) =>
            prev && profData.profiles?.some((p) => p._id === prev)
              ? prev
              : profData.profiles?.[0]?._id || ""
          );
        }
      } else {
        setProfiles([]);
        setActiveProfileId("");
      }
    } catch {
      // Keep UI usable even if offline or DB unavailable
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/reports", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(async ([meData, reportsData]) => {
        if (!active) return;
        const currentUser = (meData as { user?: VaultUser | null }).user ?? null;
        const rData = reportsData as {
          reports?: LabReportData[];
          dbConfigured?: boolean;
        };
        setUser(currentUser);
        setDbConfigured(rData.dbConfigured !== false);
        setSavedReports(
          currentUser && Array.isArray(rData.reports) ? rData.reports : []
        );

        if (currentUser) {
          const profRes = await fetch("/api/profiles", { cache: "no-store" });
          const profData = (await profRes.json().catch(() => ({}))) as {
            profiles?: FamilyProfile[];
          };
          if (active && profRes.ok && Array.isArray(profData.profiles)) {
            setProfiles(profData.profiles);
            setActiveProfileId(profData.profiles[0]?._id || "");
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeProfile = useMemo(
    () => profiles.find((p) => p._id === activeProfileId) || null,
    [profiles, activeProfileId]
  );

  async function handleVaultSuccess(
    loggedInUser: VaultUser,
    initialProfiles?: FamilyProfile[]
  ) {
    setUser(loggedInUser);
    setError("");
    if (Array.isArray(initialProfiles) && initialProfiles.length > 0) {
      setProfiles(initialProfiles);
      setActiveProfileId(initialProfiles[0]._id);
    }
    await loadVaultData();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    setUser(null);
    setProfiles([]);
    setActiveProfileId("");
    setSavedReports([]);
    setHistoryFilterProfileId("all");
  }

  async function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    setSavingProfile(true);
    setError("");

    try {
      const res = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProfileName.trim(),
          age: newProfileAge.trim(),
          gender: newProfileGender.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: FamilyProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        throw new Error(data.error || "Could not create profile.");
      }

      setProfiles((prev) => [...prev, data.profile!]);
      setActiveProfileId(data.profile._id);
      setNewProfileName("");
      setNewProfileAge("");
      setNewProfileGender("");
      setShowAddProfile(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create family profile."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleDeleteProfile(profileId: string) {
    setError("");
    try {
      const res = await fetch(`/api/profiles/${encodeURIComponent(profileId)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Cannot remove profile.");
      }
      const next = profiles.filter((p) => p._id !== profileId);
      setProfiles(next);
      if (activeProfileId === profileId) {
        setActiveProfileId(next[0]?._id || "");
      }
      if (historyFilterProfileId === profileId) {
        setHistoryFilterProfileId("all");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove profile."
      );
    }
  }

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
          : `Compressed photo to ${kb} KB JPEG. Extracting trilingual insights...`
      );

      const response = await fetch("/api/analyze-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileBase64: prepared.fileBase64,
          mimeType: prepared.mimeType,
          ...(activeProfile ? { profileId: activeProfile._id } : {}),
          ...(activeProfile ? { patientName: activeProfile.name } : {}),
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
          ? `Saved under ${data.report.patientName || "Vault"}`
          : data.warning || "Analyzed in preview mode"
      );
      setActiveTab("analyze");
      if (data.saved) {
        await loadVaultData();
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
    setSaveNote("Guest / Sample Demo Mode");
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

  const filteredSavedReports = useMemo(() => {
    if (historyFilterProfileId === "all") return savedReports;
    return savedReports.filter(
      (r) => String(r.profileId || "") === historyFilterProfileId
    );
  }, [savedReports, historyFilterProfileId]);

  const trendReports =
    filteredSavedReports.length > 0
      ? filteredSavedReports
      : historyFilterProfileId === "all" && activeReport
      ? [activeReport]
      : historyFilterProfileId === "all" && !user
      ? SAMPLE_REPORTS.map((s) => s.report)
      : [];

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-50 via-teal-50/20 to-slate-100/70 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-teal-800 text-white shadow-sm">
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
                Smart Lab Explainer &bull; English / Roman Urdu / اردو
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("analyze")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  activeTab === "analyze"
                    ? "bg-white text-teal-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UploadCloud className="h-4 w-4" />
                Analyze
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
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

            {user ? (
              <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-1.5">
                <UserCheck className="h-4 w-4 text-teal-700" />
                <span className="text-xs font-semibold text-teal-900">
                  @{user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title="Lock Vault / Sign Out"
                  className="ml-1 inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-rose-700"
                >
                  <LogOut className="h-3 w-3" />
                  Lock
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setVaultModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700/25 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 transition hover:bg-teal-100"
              >
                <Lock className="h-3.5 w-3.5 text-teal-700" />
                PIN Vault Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Persistent Top Medical Disclaimer Banner */}
        <MedicalDisclaimerBanner />

        {/* Family / Patient Profile Bar (Logged-in Vault Users) or Guest Prompt */}
        {user ? (
          <section className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Users className="h-4 w-4 text-teal-700" />
                  Active Family Profile:
                </span>

                {profiles.map((prof) => {
                  const selected = prof._id === activeProfileId;
                  return (
                    <div key={prof._id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => setActiveProfileId(prof._id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400"
                        }`}
                      >
                        <span>{prof.name}</span>
                        {prof.age && (
                          <span
                            className={`text-[10px] ${
                              selected ? "text-teal-100" : "text-slate-400"
                            }`}
                          >
                            ({prof.age})
                          </span>
                        )}
                      </button>
                      {profiles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteProfile(prof._id)}
                          aria-label={`Remove ${prof.name}`}
                          className="ml-0.5 rounded p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowAddProfile((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5 text-teal-700" />
                Add Family Member
              </button>
            </div>

            {showAddProfile && (
              <form
                onSubmit={(e) => void handleCreateProfile(e)}
                className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-slate-100 pt-3"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="e.g. Ami, Abu, Zara"
                    className="mt-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Age (Optional)
                  </label>
                  <input
                    type="text"
                    value={newProfileAge}
                    onChange={(e) => setNewProfileAge(e.target.value)}
                    placeholder="e.g. 54"
                    className="mt-1 w-24 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Gender (Optional)
                  </label>
                  <select
                    value={newProfileGender}
                    onChange={(e) => setNewProfileGender(e.target.value)}
                    className="mt-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs focus:border-teal-600 focus:bg-white focus:outline-none"
                  >
                    <option value="">Select</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </form>
            )}
          </section>
        ) : (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-white/85 px-4 py-3 shadow-xs">
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <Lock className="h-4 w-4 shrink-0 text-teal-700" />
              <span>
                You are in <strong>Guest Mode</strong>. Unlock a private{" "}
                <strong>4–6 Digit PIN Vault</strong> to save reports under
                separate family profiles (<em>Self, Ami, Abu</em>) and track
                longitudinal trends.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setVaultModalOpen(true)}
              className="rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Open PIN Vault
            </button>
          </section>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800"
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
                className={`flex flex-col justify-between rounded-3xl border-2 border-dashed p-6 shadow-sm transition ${
                  isDragging
                    ? "border-teal-600 bg-teal-50/70"
                    : "border-slate-300 bg-white/95 hover:border-teal-500/80"
                }`}
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    <FileText className="h-3.5 w-3.5" />
                    CBC &bull; Lipid &bull; LFT &bull; KFT &bull; Thyroid &bull; HbA1c
                  </span>
                  <h2 className="mt-3 text-xl font-bold text-slate-900">
                    Upload Lab Report Photo or PDF
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {activeProfile ? (
                      <>
                        Saving automatically to{" "}
                        <strong className="text-teal-800">
                          {activeProfile.name}
                        </strong>{" "}
                        in your PIN Vault.{" "}
                      </>
                    ) : null}
                    Photos are resized cleanly (&le;1400px, &lt;400 KB); PDFs up
                    to 3.5 MB supported.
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
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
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
              <div className="flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-sm">
                <div>
                  <div className="flex items-center gap-2 text-teal-700">
                    <Sparkles className="h-5 w-5" />
                    <h2 className="text-lg font-bold text-slate-900">
                      Try Sample Lab Report
                    </h2>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    No login needed to preview. Test trilingual explanations (
                    <strong>English / Roman Urdu / اردو</strong>), Voice Read
                    Aloud, Diet Tips, WhatsApp Share, and Clinical PDF export.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    {SAMPLE_REPORTS.map((sample, idx) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => handleLoadSample(idx)}
                        className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left transition hover:border-teal-400 hover:bg-teal-50/50"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {sample.label}
                          </p>
                          <p className="text-xs text-slate-500">
                            {sample.badge}
                          </p>
                        </div>
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-teal-800 shadow-2xs">
                          Load
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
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
            {!user ? (
              <div className="rounded-3xl border border-teal-200 bg-white p-6 text-center shadow-sm">
                <Lock className="mx-auto mb-2 h-8 w-8 text-teal-700" />
                <h2 className="text-lg font-bold text-slate-900">
                  Private Family History Locked
                </h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                  Sign in with your 4–6 digit PIN Vault to view private family
                  reports and multi-date biomarker charts.
                </p>
                <button
                  type="button"
                  onClick={() => setVaultModalOpen(true)}
                  className="mt-4 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  Unlock / Create PIN Vault
                </button>
              </div>
            ) : !dbConfigured ? (
              <div className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs text-slate-600">
                MongoDB is not configured (`MONGODB_URI` missing).
              </div>
            ) : null}

            {/* Profile Filter Bar for History & Trends */}
            {user && profiles.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <span className="text-xs font-semibold text-slate-600">
                  Filter History &amp; Trend Chart by Family Member:
                </span>
                <select
                  value={historyFilterProfileId}
                  onChange={(e) => setHistoryFilterProfileId(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  <option value="all">All Family Profiles</option>
                  {profiles.map((prof) => (
                    <option key={prof._id} value={prof._id}>
                      {prof.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <BiomarkerTrendsChart reports={trendReports} />

            {user && (
              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Saved Vault Lab Reports
                    </h2>
                    <p className="text-xs text-slate-500">
                      Isolated to vault @{user.displayName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadVaultData()}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Refresh
                  </button>
                </div>

                {loadingHistory ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                    Loading private vault reports...
                  </div>
                ) : filteredSavedReports.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      No saved reports for this selection yet.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Upload a report on the Analyze tab while this profile is
                      selected.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredSavedReports.map((item) => {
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
                              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
                                {item.patientName}
                              </span>
                              {flagged > 0 ? (
                                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                                  {flagged} Out-of-Range
                                </span>
                              ) : (
                                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                  All Normal
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {item.biomarkers.length} biomarkers extracted
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveReport(item);
                                setSaveNote(`Vault: ${item.patientName}`);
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
            )}
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-slate-500 sm:px-6">
          <p className="font-medium text-slate-700">
            LabLens AI &bull; Developed by{" "}
            <span className="font-semibold text-teal-800">Saim Arshad</span>{" "}
            <span className="ml-1 rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
              BY SAIM
            </span>
          </p>
          <p>Not Medical Advice — For Educational &amp; Informational Use Only.</p>
        </div>
      </footer>

      <PinVaultModal
        isOpen={vaultModalOpen}
        onClose={() => setVaultModalOpen(false)}
        onSuccess={(u, profs) => void handleVaultSuccess(u, profs)}
        onContinueAsGuest={() => {
          if (!activeReport) handleLoadSample(0);
        }}
      />
    </div>
  );
}
