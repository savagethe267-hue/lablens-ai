"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Eye,
  FileText,
  FlaskConical,
  History,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Plus,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Trash2,
  TrendingUp,
  UploadCloud,
  UserCheck,
  Users,
  Utensils,
  Volume2,
} from "lucide-react";
import BiomarkerTrendsChart from "@/components/BiomarkerTrendsChart";
import MedicalDisclaimerBanner from "@/components/MedicalDisclaimerBanner";
import PinVaultModal from "@/components/PinVaultModal";
import ReportResultView from "@/components/ReportResultView";
import { prepareLabReportUpload } from "@/lib/imageCompression";
import { SAMPLE_REPORTS } from "@/lib/sampleReports";
import type {
  BiomarkerItem,
  DesiDietPlan,
  DoctorQuestionItem,
  FamilyProfile,
  LabLanguage,
  LabReportData,
  TrilingualList,
  TrilingualText,
  VaultUser,
} from "@/types/report";

const USER_KEY_STORAGE = "lablens_custom_api_key";

const GUEST_PROFILES: FamilyProfile[] = [
  { _id: "guest-self", name: "Self", relation: "Self" },
  { _id: "guest-ami", name: "Ami", relation: "Mother" },
  { _id: "guest-abu", name: "Abu", relation: "Father" },
];

function asStr(val: unknown, fallback = ""): string {
  return typeof val === "string" && val.trim() ? val.trim() : fallback;
}

function asStrArr(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean);
}

function buildBiomarkerAwareDietPlan(biomarkers: BiomarkerItem[]): DesiDietPlan {
  const abnormalNames = biomarkers
    .filter((b) => b.status !== "Normal")
    .map((b) => b.name.toLowerCase())
    .join(" ");

  if (
    abnormalNames.includes("hemoglobin") ||
    abnormalNames.includes("hb") ||
    abnormalNames.includes("mcv") ||
    abnormalNames.includes("iron")
  ) {
    return {
      nashta: {
        en: "1 boiled egg or kalay chanay (black chickpeas) with 1 whole-wheat chakki roti (drink chai 1 hr later).",
        roman: "1 ubla anda ya kalay chanay, 1 chakki roti aur nashtay ke foran sath chai na piyen.",
        urduScript: "ایک ابلا ہوا انڈا یا کالے چنے اور چکی آٹے کی ایک روٹی؛ ناشتے کے فوراً ساتھ چائے نہ پئیں۔",
      },
      lunch: {
        en: "Palak/saag or masoor daal with grilled chicken, fresh lemon kachumar salad, and 1–2 rotis.",
        roman: "Palak/saag ya masoor daal, grilled chicken, leemo wala taza salad aur 1–2 roti.",
        urduScript: "پالک یا ساگ، مسور کی دال، گرلڈ چکن، لیموں والا تازہ سلاد اور ایک سے دو روٹی۔",
      },
      snack: {
        en: "Handful of roasted bhuna chana, 2–3 dates (khajoor), and 5–6 soaked almonds.",
        roman: "Mutthi bhar bhuna chana, 2–3 khajoor aur 5–6 bheege badam.",
        urduScript: "مٹھی بھر بھنا چنا، دو سے تین کھجور اور پانچ سے چھ بھیگے بادام۔",
      },
      dinner: {
        en: "Light moong daal khichdi or green vegetables with whole-wheat roti.",
        roman: "Halki moong daal khichdi ya hari sabzi aur chakki aatay ki roti.",
        urduScript: "ہلکی مونگ دال کھچڑی یا ہری سبزی اور چکی آٹے کی روٹی۔",
      },
      include: {
        en: [
          "Palak, methi, chukandar with lemon juice for better iron absorption",
          "Kalay chanay, masoor daal, eggs, and dates (khajoor)",
        ],
        roman: [
          "Palak, methi, chukandar par leemo nichor kar khayein",
          "Kalay chanay, masoor daal, anday aur 2–3 khajoor",
        ],
        urduScript: [
          "پالک، میتھی اور چقندر پر لیموں نچوڑ کر کھائیں",
          "کالے چنے، مسور دال، انڈے اور دو سے تین کھجور",
        ],
      },
      avoid: {
        en: [
          "Tea/chai within 1 hour of iron-rich meals",
          "Cold drinks, bakery biscuits, and skipping breakfast",
        ],
        roman: [
          "Khane ke 1 ghantay ke andar chai ya green tea peena",
          "Cold drinks, bakery biscuits aur nashta chhorna",
        ],
        urduScript: [
          "کھانے کے ایک گھنٹے کے اندر چائے یا سبز چائے پینا",
          "کولڈ ڈرنکس، بیکری بسکٹ اور ناشتہ چھوڑنا",
        ],
      },
    };
  }

  if (
    abnormalNames.includes("cholesterol") ||
    abnormalNames.includes("ldl") ||
    abnormalNames.includes("triglyceride") ||
    abnormalNames.includes("hba1c") ||
    abnormalNames.includes("sugar") ||
    abnormalNames.includes("glucose")
  ) {
    return {
      nashta: {
        en: "Jau ka dalya (barley/oats) or egg-white omelette with 1 dry chakki roti and sugar-free tea.",
        roman: "Jau ka dalya ya anday ki safedi, 1 sookhi chakki roti aur baghair cheeni chai.",
        urduScript: "جو کا دلیہ یا انڈے کی سفیدی، ایک خشک چکی کی روٹی اور بغیر چینی کی چائے۔",
      },
      lunch: {
        en: "Bowl of fresh kachumar salad first, then low-oil daal or grilled fish/chicken and 1–2 rotis.",
        roman: "Pehle 1 pyala salad, phir kam oil wali daal ya grilled machli/chicken aur 1–2 roti.",
        urduScript: "پہلے ایک پیالہ تازہ سلاد، پھر کم تیل والی دال یا گرلڈ مچھلی و چکن اور ایک سے دو روٹی۔",
      },
      snack: {
        en: "4–5 almonds/walnuts, cucumber slices, and unsweetened green tea.",
        roman: "4–5 badam ya akhrot, kheera aur baghair cheeni sabz chai.",
        urduScript: "چار سے پانچ بادام یا اخروٹ، کھیرا اور بغیر چینی سبز چائے۔",
      },
      dinner: {
        en: "Early light sabzi (lauki/tori) or moong daal with 1 roti before 8:30 PM, plus a 15-min walk.",
        roman: "Raat 8:30 se pehle lauki/tori sabzi ya moong daal aur 1 roti, phir 15 minute walk.",
        urduScript: "رات ساڑھے آٹھ بجے سے پہلے لوکی یا توری کی سبزی، مونگ دال اور ایک روٹی، بعد میں چہل قدمی۔",
      },
      include: {
        en: [
          "Oats (jau), chakki atta, bitter gourd (karela), lauki, and high-fiber salads",
          "30-minute brisk daily walk and 8+ glasses of plain water",
        ],
        roman: [
          "Jau ka dalya, chakki aata, karela, lauki aur fiber wala salad",
          "Rozana 30 minute tez walk aur 8 glass saada pani",
        ],
        urduScript: [
          "جو کا دلیہ، چکی آٹا، کریلا، لوکی اور فائبر سے بھرپور سلاد",
          "روزانہ تیس منٹ تیز چہل قدمی اور سادہ پانی کا استعمال",
        ],
      },
      avoid: {
        en: [
          "Sugary doodh patti chai, mithai, cold drinks, and white rice/maida naan",
          "Fried samosas, pakoras, butter parathas, and banaspati ghee",
        ],
        roman: [
          "Meethi doodh patti chai, mithai, cold drinks aur maida naan",
          "Samose, pakoray, paratha aur banaspati ghee",
        ],
        urduScript: [
          "میٹھی دودھ پتی چائے، مٹھائی، کولڈ ڈرنکس اور میدے کے نان",
          "سموسے، پکوڑے، پراٹھا اور بناسپتی گھی",
        ],
      },
    };
  }

  return {
    nashta: {
      en: "Boiled egg or kalay chanay with 1 whole-wheat chakki roti and low-sugar tea/milk.",
      roman: "Ubla anda ya kalay chanay, 1 chakki roti aur kam cheeni wali chai ya doodh.",
      urduScript: "ابلا ہوا انڈا یا کالے چنے، چکی آٹے کی ایک روٹی اور کم چینی والی چائے یا دودھ۔",
    },
    lunch: {
      en: "Seasonal sabzi (palak/lauki) or daal with grilled chicken/fish, salad, and 1–2 rotis.",
      roman: "Palak/lauki sabzi ya daal, grilled chicken/machli, taza salad aur 1–2 roti.",
      urduScript: "پالک یا لوکی کی سبزی یا دال، گرلڈ چکن یا مچھلی، تازہ سلاد اور ایک سے دو روٹی۔",
    },
    snack: {
      en: "Bhuna chana, 2 dates (khajoor), or almonds with low-sugar chai.",
      roman: "Bhuna chana, 2 khajoor ya chand badam aur kam cheeni chai.",
      urduScript: "بھنا چنا، دو کھجور یا چند بادام اور کم چینی والی چائے۔",
    },
    dinner: {
      en: "Light moong/masoor daal or mixed vegetables with whole-wheat roti made with minimal oil.",
      roman: "Halki moong/masoor daal ya sabzi aur kam oil wali roti.",
      urduScript: "ہلکی مونگ یا مسور دال یا سبزی اور کم تیل میں بنی روٹی۔",
    },
    include: {
      en: [
        "Fresh Pakistani greens, lentils (daal), whole-wheat roti, and seasonal salads",
        "Adequate hydration, morning sunlight (15 mins), and light daily walking",
      ],
      roman: [
        "Taza sabziyan, daalein, chakki aatay ki roti aur kachumar salad",
        "Saada pani, subah ki halki dhoop (15 minute) aur rozana walk",
      ],
      urduScript: [
        "تازہ سبزیاں، دالیں، چکی آٹے کی روٹی اور تازہ سلاد",
        "سادہ پانی، صبح کی دھوپ (15 منٹ) اور روزانہ چہل قدمی",
      ],
    },
    avoid: {
      en: [
        "Sugary doodh patti chai, cold drinks, and deep-fried samosas/pakoras",
        "Bakery biscuits, refined flour, and late heavy dinners",
      ],
      roman: [
        "Meethi chai, cold drinks aur samose/pakoray",
        "Bakery biscuits, maida aur raat der se bhari khana",
      ],
      urduScript: [
        "میٹھی چائے، کولڈ ڈرنکس اور تلے ہوئے سموسے/پکوڑے",
        "بیکری بسکٹ، میدہ اور رات دیر سے بھاری کھانا",
      ],
    },
  };
}

/**
 * Normalizes any raw report (from Gemini API, MongoDB history, or Sample Reports)
 * so all 4 UI modules & all 3 languages always receive complete structured data.
 */
export function normalizeReportData(rawReport: unknown): LabReportData {
  const r = (rawReport && typeof rawReport === "object" ? rawReport : {}) as Record<
    string,
    unknown
  >;

  const rawBiomarkers = Array.isArray(r.biomarkers) ? r.biomarkers : [];
  const biomarkers: BiomarkerItem[] = rawBiomarkers.map((item) => {
    const b = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const name = asStr(b.name, "Biomarker");
    const en = asStr(b.explanationEn || b.english, `Measured ${name} laboratory value.`);
    const roman = asStr(b.explanationUr || b.romanUrdu, `${name} ka lab nateeja.`);
    const urduScript = asStr(
      b.explanationUrduScript || b.urdu,
      `${name} کے لیب ٹیسٹ کا نتیجہ۔`
    );
    const statusRaw = asStr(b.status, "Normal");
    const validStatuses = ["Normal", "Borderline", "Low", "High", "Critical"];
    const status = (
      validStatuses.includes(statusRaw) ? statusRaw : "Normal"
    ) as BiomarkerItem["status"];

    return {
      name,
      value: typeof b.value === "number" ? b.value : Number(b.value) || 0,
      unit: asStr(b.unit, ""),
      referenceRange: asStr(b.referenceRange, "See lab reference"),
      status,
      explanationEn: en,
      explanationUr: roman,
      explanationUrduScript: urduScript,
    };
  });

  const fallbackDiet = buildBiomarkerAwareDietPlan(biomarkers);
  const rawDiet = (
    r.desiDietPlan && typeof r.desiDietPlan === "object"
      ? r.desiDietPlan
      : r.mealPlan && typeof r.mealPlan === "object"
        ? r.mealPlan
        : {}
  ) as Record<string, unknown>;

  const normMeal = (rawMeal: unknown, fb: TrilingualText): TrilingualText => {
    const m = (rawMeal && typeof rawMeal === "object" ? rawMeal : {}) as Record<
      string,
      unknown
    >;
    return {
      en: asStr(m.en || m.english, fb.en),
      roman: asStr(m.roman || m.romanUrdu, fb.roman),
      urduScript: asStr(m.urduScript || m.urdu, fb.urduScript),
    };
  };

  const normList = (rawList: unknown, fb: TrilingualList): TrilingualList => {
    const l = (rawList && typeof rawList === "object" ? rawList : {}) as Record<
      string,
      unknown
    >;
    const en = asStrArr(l.en || l.english);
    const roman = asStrArr(l.roman || l.romanUrdu);
    const urduScript = asStrArr(l.urduScript || l.urdu);
    return {
      en: en.length > 0 ? en : fb.en,
      roman: roman.length > 0 ? roman : fb.roman,
      urduScript: urduScript.length > 0 ? urduScript : fb.urduScript,
    };
  };

  const desiDietPlan: DesiDietPlan = {
    nashta: normMeal(rawDiet.nashta, fallbackDiet.nashta),
    lunch: normMeal(rawDiet.lunch || rawDiet.dopehar, fallbackDiet.lunch),
    snack: normMeal(rawDiet.snack || rawDiet.sham, fallbackDiet.snack),
    dinner: normMeal(rawDiet.dinner || rawDiet.raat, fallbackDiet.dinner),
    include: normList(rawDiet.include || r.foodsToInclude, fallbackDiet.include),
    avoid: normList(rawDiet.avoid || r.foodsToAvoid, fallbackDiet.avoid),
  };

  const qEn = asStrArr(r.questionsForDoctor);
  const qRoman = asStrArr(r.questionsForDoctorRoman);
  const qUrdu = asStrArr(r.questionsForDoctorUrduScript);
  const rawStructured = Array.isArray(r.structuredQuestions)
    ? r.structuredQuestions
    : [];

  let structuredQuestions: DoctorQuestionItem[] = rawStructured
    .map((item, idx) => {
      const q = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const en = asStr(q.en || q.english);
      if (!en) return null;
      return {
        priority: q.priority === "High Priority" ? "High Priority" : "Routine",
        en,
        roman: asStr(q.roman || q.romanUrdu, qRoman[idx] || en),
        urduScript: asStr(
          q.urduScript || q.urdu,
          qUrdu[idx] || "ڈاکٹر سے اس نتیجے کے بارے میں مشورہ کریں۔"
        ),
      } as DoctorQuestionItem;
    })
    .filter((x): x is DoctorQuestionItem => x !== null);

  if (structuredQuestions.length === 0) {
    const base = qEn.length > 0
      ? qEn
      : [
        "Which out-of-range biomarkers need follow-up testing or treatment?",
        "Could these lab findings explain my current symptoms?",
        "Should I adjust my daily Pakistani diet alongside or before supplements?",
        "When should I repeat this lab panel to track recovery?",
      ];
    structuredQuestions = base.map((en, idx) => ({
      priority: idx < 2 ? "High Priority" : "Routine",
      en,
      roman: qRoman[idx] || en,
      urduScript: qUrdu[idx] || "ڈاکٹر سے اس رپورٹ کے بارے میں تفصیل سے بات کریں۔",
    }));
  }

  return {
    _id: r._id ? String(r._id) : undefined,
    userId: r.userId ? String(r.userId) : undefined,
    profileId: r.profileId ? String(r.profileId) : undefined,
    reportTitle: asStr(r.reportTitle, "Laboratory Test Report"),
    reportDate: asStr(r.reportDate, new Date().toISOString().slice(0, 10)),
    patientName: asStr(r.patientName, "Patient"),
    overallSummaryEn: asStr(
      r.overallSummaryEn || r.english,
      "Your laboratory report biomarkers have been extracted for educational review."
    ),
    overallSummaryUr: asStr(
      r.overallSummaryUr || r.romanUrdu,
      "Aap ki lab report ke nateeje asaan alfaz mein nikal liye gaye hain."
    ),
    overallSummaryUrduScript: asStr(
      r.overallSummaryUrduScript || r.urdu,
      "آپ کی لیب رپورٹ کے نتائج آسان الفاظ میں بیان کر دیے گئے ہیں۔"
    ),
    biomarkers,
    questionsForDoctor: structuredQuestions.map((q) => q.en),
    questionsForDoctorRoman: structuredQuestions.map((q) => q.roman),
    questionsForDoctorUrduScript: structuredQuestions.map((q) => q.urduScript),
    structuredQuestions,
    desiDietPlan,
    wellnessTips: desiDietPlan.include,
    isSample: Boolean(r.isSample),
    createdAt: r.createdAt ? String(r.createdAt) : undefined,
  };
}

export default function LabLensWorkspace() {
  const [activeTab, setActiveTab] = useState<"analyze" | "history">("analyze");
  const [lang, setLang] = useState<LabLanguage>("en");
  const [activeReport, setActiveReport] = useState<LabReportData | null>(null);
  const [saveNote, setSaveNote] = useState<string>("");

  // PIN Vault & Family Profiles State
  const [user, setUser] = useState<VaultUser | null>(null);
  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>("guest-self");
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

  // Instant In-App Gemini API Key Override (persisted in localStorage)
  const [userApiKey, setUserApiKey] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKeyEditor, setShowApiKeyEditor] = useState(false);
  const [hasPendingRetryFile, setHasPendingRetryFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const lastUploadedFileRef = useRef<File | null>(null);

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
        setActiveProfileId("guest-self");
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
        try {
          const savedOverride =
            typeof window !== "undefined"
              ? (window.localStorage.getItem(USER_KEY_STORAGE) || "").trim()
              : "";
          if (savedOverride) {
            setUserApiKey(savedOverride);
            setApiKeyInput(savedOverride);
          }
        } catch { }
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
      .catch(() => { })
      .finally(() => {
        if (active) setLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const displayProfiles = useMemo(
    () => (user ? profiles : GUEST_PROFILES),
    [user, profiles]
  );
  const activeProfile = useMemo(
    () =>
      displayProfiles.find((p) => p._id === activeProfileId) ||
      displayProfiles[0] ||
      null,
    [displayProfiles, activeProfileId]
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
    setActiveProfileId("guest-self");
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

  async function handleFileSelection(
    file: File | undefined | null,
    overrideKeyArg?: string
  ) {
    if (!file) return;
    lastUploadedFileRef.current = file;
    setHasPendingRetryFile(true);
    setError("");
    setSaveNote("");
    setAnalyzing(true);
    setUploadInfo("Preparing file for sharp OCR...");

    try {
      const prepared = await prepareLabReportUpload(file);
      const kb = Math.max(1, Math.round(prepared.preparedBytes / 1024));
      setUploadInfo(
        prepared.pageCount > 1
          ? `Rendered ${prepared.pageCount} PDF pages (${kb} KB). Analyzing with AI...`
          : `Prepared ${kb} KB sharp JPEG. Extracting trilingual insights...`
      );

      const effectiveOverride = (overrideKeyArg ?? userApiKey).trim();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (effectiveOverride) {
        headers["x-custom-api-key"] = effectiveOverride;
      }

      const response = await fetch("/api/analyze-report", {
        method: "POST",
        headers,
        body: JSON.stringify({
          fileBase64: prepared.fileBase64,
          images: prepared.images,
          ...(prepared.extractedText
            ? { reportText: prepared.extractedText }
            : {}),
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

      setActiveReport(normalizeReportData(data.report));
      setHasPendingRetryFile(false);
      setSaveNote(
        data.saved
          ? `Saved under ${data.report.patientName || "Vault"}`
          : data.warning || "Analyzed in preview mode"
      );
      setActiveTab("analyze");
      if (data.saved) {
        await loadVaultData();
      }
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to analyze this lab report. Please try a clearer image.";
      setError(msg);
      if (/api key|not valid|rejected|missing_api_key|permission_denied|401|403|502/i.test(msg)) {
        setShowApiKeyEditor(true);
      }
    } finally {
      setAnalyzing(false);
      setUploadInfo("");
    }
  }

  async function handleSaveAndRetryKey(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = apiKeyInput.trim().replace(/^["']|["']$/g, "").trim();
    if (!cleaned) return;
    try {
      window.localStorage.setItem(USER_KEY_STORAGE, cleaned);
    } catch { }
    setUserApiKey(cleaned);
    setError("");
    setShowApiKeyEditor(false);
    if (lastUploadedFileRef.current) {
      await handleFileSelection(lastUploadedFileRef.current, cleaned);
    }
  }

  function handleClearOverrideKey() {
    try {
      window.localStorage.removeItem(USER_KEY_STORAGE);
    } catch { }
    setUserApiKey("");
    setApiKeyInput("");
    setShowApiKeyEditor(false);
  }

  function handleLoadSample(sampleIndex: number) {
    const sample = SAMPLE_REPORTS[sampleIndex];
    if (!sample) return;
    setError("");
    setSaveNote("Guest / Sample Demo Mode");
    setActiveReport(
      normalizeReportData({
        ...sample.report,
        patientName: activeProfile?.name
          ? `${activeProfile.name} (Sample)`
          : sample.report.patientName,
      })
    );
    setActiveTab("analyze");
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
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
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-50 via-teal-50/25 to-slate-100 text-slate-900">
      {/* Top Sticky Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 shadow-2xs backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand Logo + BY SAIM Pill */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-sm">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  LabLens AI
                </h1>
                <span className="rounded-full bg-gradient-to-r from-teal-700 to-emerald-700 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white shadow-2xs">
                  BY SAIM
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500">
                Clinical Lab Explainer &bull; Saim Arshad
              </p>
            </div>
          </div>

          {/* Right Controls: Family Selector + EN/Roman/اردو + Nav Tabs + PIN Vault */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Family Profile Quick Selector in Navbar (Always Visible: Self, Ami, Abu, + Add Profile) */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1">
              <Users className="h-3.5 w-3.5 text-teal-700" />
              <select
                aria-label="Active family profile"
                value={activeProfile?._id || displayProfiles[0]?._id || ""}
                onChange={(e) => {
                  if (e.target.value === "__add_profile__") {
                    if (user) {
                      setShowAddProfile(true);
                    } else {
                      setVaultModalOpen(true);
                    }
                    return;
                  }
                  setActiveProfileId(e.target.value);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
              >
                {displayProfiles.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
                <option value="__add_profile__">+ Add Profile</option>
              </select>
            </div>

            {/* Global Language Segmented Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              {(
                [
                  ["en", "EN"],
                  ["roman", "Roman"],
                  ["ur", "اردو"],
                ] as Array<[LabLanguage, string]>
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${lang === code
                    ? "bg-white text-teal-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Analyze / History & Trends Tabs */}
            <nav className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab("analyze")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${activeTab === "analyze"
                  ? "bg-white text-teal-800 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                <UploadCloud className="h-3.5 w-3.5" />
                Analyze
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${activeTab === "history"
                  ? "bg-white text-teal-800 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                <History className="h-3.5 w-3.5" />
                Trends
                <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                  {savedReports.length}
                </span>
              </button>
            </nav>

            <button
              type="button"
              onClick={() => setShowApiKeyEditor((v) => !v)}
              title="Set custom Gemini API Key override"
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${userApiKey
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900"
                }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {userApiKey ? "Key Set" : "API Key"}
              </span>
            </button>

            {user ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/80 px-2.5 py-1">
                <UserCheck className="h-3.5 w-3.5 text-teal-700" />
                <span className="text-xs font-semibold text-teal-900">
                  @{user.displayName}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  title="Lock Vault / Sign Out"
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-rose-700"
                >
                  <LogOut className="h-3 w-3" />
                  Lock
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setVaultModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-800"
              >
                <Lock className="h-3.5 w-3.5" />
                PIN Vault
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Persistent Top Medical Disclaimer Banner */}
        <MedicalDisclaimerBanner />

        {/* Family / Patient Profile Management Bar when logged in */}
        {user && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Users className="h-4 w-4 text-teal-700" />
                  Family Profiles:
                </span>

                {profiles.map((prof) => {
                  const selected = prof._id === activeProfileId;
                  return (
                    <div key={prof._id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => setActiveProfileId(prof._id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${selected
                          ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400"
                          }`}
                      >
                        <span>{prof.name}</span>
                        {prof.age && (
                          <span
                            className={`text-[10px] ${selected ? "text-teal-100" : "text-slate-400"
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
        )}

        {/* Compact Inline API Key Bar (Always accessible at top of workspace & on error) */}
        <section
          className={`rounded-2xl border px-4 py-3 text-sm shadow-xs ${
            error
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-slate-200/90 bg-white/95 text-slate-800"
          }`}
        >
          {error && (
            <div role="alert" className="mb-2.5 flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <KeyRound className="h-4 w-4 text-teal-700" />
              <span>
                {userApiKey
                  ? `Custom AI Key active (${
                      userApiKey.startsWith("gsk_") ? "Groq" : "Gemini"
                    })`
                  : "Using server Groq AI (optional: paste your own Groq gsk_... or Gemini AIzaSy... key)"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowApiKeyEditor((v) => !v)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50"
            >
              {showApiKeyEditor ? "Hide Key Bar" : userApiKey ? "Change Key" : "Paste Key"}
            </button>
          </div>

          {(showApiKeyEditor ||
            Boolean(error && /api key|not valid|rejected|missing_api_key|permission_denied|401|403|502/i.test(error))) && (
            <form
              onSubmit={(e) => void handleSaveAndRetryKey(e)}
              className="mt-2.5 flex flex-col gap-2.5 rounded-xl border border-teal-200/80 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
            >
              <div className="flex-1">
                <label className="block text-xs font-bold text-slate-800">
                  Paste Groq Key (<code className="rounded bg-white px-1">gsk_...</code>) or Gemini Key (<code className="rounded bg-white px-1">AIzaSy...</code>)
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="gsk_... or AIzaSy..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 sm:self-end">
                <button
                  type="submit"
                  disabled={!apiKeyInput.trim() || analyzing}
                  className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {hasPendingRetryFile ? "Save & Retry" : "Save Key"}
                </button>
                {userApiKey && (
                  <button
                    type="button"
                    onClick={handleClearOverrideKey}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Clear
                  </button>
                )}
              </div>
            </form>
          )}
        </section>

        {activeTab === "analyze" ? (
          <div className="space-y-6">
            {/* High-Impact Emerald-Teal Gradient Hero Card */}
            <section className="rounded-3xl bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-900 p-6 text-white shadow-xl md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-100 backdrop-blur">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Not Medical Advice — Educational Use Only
                </span>

                {!user && (
                  <button
                    type="button"
                    onClick={() => setVaultModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/20"
                  >
                    <Lock className="h-3 w-3" />
                    Unlock Private PIN Vault
                  </button>
                )}
              </div>

              <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
                {/* Left: Headline + 4 Compact Glass Feature Badges */}
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl">
                    Understand Any Lab Report in Plain English, Roman Urdu &amp;
                    اردو
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-teal-100 sm:text-base">
                    Upload a blood test photo or PDF (CBC, Lipid, HbA1c, Vitamin
                    D, LFT/KFT). Get instant out-of-range flags, a Pakistani{" "}
                    <strong className="text-white">Desi Diet Plan</strong>, and
                    ready-to-ask questions for your doctor.
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    {[
                      { icon: Stethoscope, label: "Doctor Questions" },
                      { icon: Utensils, label: "Desi Diet Plan" },
                      { icon: TrendingUp, label: "Trend Analytics" },
                      { icon: Volume2, label: "Urdu + Voice" },
                    ].map((feat) => {
                      const Icon = feat.icon;
                      return (
                        <div
                          key={feat.label}
                          className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-emerald-300" />
                          <span>{feat.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Glowing Try Sample Lab Report CTA + Quick Samples */}
                  <div className="mt-5 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200">
                        <Sparkles className="h-4 w-4" />
                        No report handy? Try Sample Lab Report:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleLoadSample(0)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 px-3.5 py-1.5 text-xs font-extrabold text-teal-950 shadow-lg shadow-emerald-500/25 transition hover:brightness-105"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Try Sample Lab Report
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {SAMPLE_REPORTS.map((sample, idx) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => handleLoadSample(idx)}
                          className="rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/20"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Prominent Interactive Upload Dropzone */}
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
                  className={`flex flex-col justify-between rounded-2xl border-2 border-dashed p-5 text-slate-900 shadow-lg transition sm:p-6 ${isDragging
                    ? "border-emerald-400 bg-emerald-50"
                    : "border-teal-200/70 bg-white/95 hover:border-emerald-400"
                    }`}
                >
                  <div>
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 border border-teal-200">
                      <FileText className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-slate-900">
                      Drop Lab Report Photo or PDF
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {activeProfile ? (
                        <>
                          Auto-saving to{" "}
                          <strong className="text-teal-800">
                            {activeProfile.name}
                          </strong>{" "}
                          in your vault.{" "}
                        </>
                      ) : null}
                      Supports JPG, PNG, WEBP (compressed &le;1400px, &lt;400
                      KB) and PDF up to 3.5 MB.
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

                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {analyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <UploadCloud className="h-4 w-4" />
                      )}
                      {analyzing ? "Analyzing..." : "Choose File / PDF"}
                    </button>

                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Camera className="h-4 w-4 text-teal-700" />
                      Camera
                    </button>
                  </div>

                  {uploadInfo && (
                    <p className="mt-3 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
                      {uploadInfo}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Active Report Results */}
            {activeReport && (
              <div ref={resultsRef}>
                <ReportResultView
                  report={activeReport}
                  trendReports={trendReports}
                  saveStatusNote={saveNote}
                  lang={lang}
                  onLangChange={setLang}
                />
              </div>
            )}
          </div>
        ) : (
          /* History & Biomarker Trend Charts Tab */
          <div className="space-y-6">
            {!user ? (
              <div className="rounded-2xl border border-teal-200 bg-white p-6 text-center shadow-md">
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
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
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
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:p-6">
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
                                setActiveReport(normalizeReportData(item));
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
            <span className="ml-1 rounded-full bg-gradient-to-r from-teal-700 to-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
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
