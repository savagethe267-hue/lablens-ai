import { z } from "zod";
import type {
  BiomarkerStatus,
  DesiDietPlan,
  DoctorQuestionItem,
  DoctorQuestionPriority,
  LabReportData,
} from "@/types/report";

export class GeminiAnalysisError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = "GEMINI_ANALYSIS_ERROR") {
    super(message);
    this.name = "GeminiAnalysisError";
    this.status = status;
    this.code = code;
  }
}

export const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const FALLBACK_GEMINI_MODEL = "gemini-2.5-flash";
export const ALLOWED_GEMINI_MODELS = [
  PRIMARY_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
] as const;

const MODEL_TIMEOUT_MS: Record<string, number> = {
  "gemini-3.5-flash-lite": 25000,
  "gemini-2.5-flash": 35000,
};

const RETRYABLE_STATUSES = new Set([404, 429, 503, 504]);

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getModelTimeoutMs(model: string): number {
  return MODEL_TIMEOUT_MS[model] ?? 25000;
}

export function stripMarkdownFences(rawText: string): string {
  const trimmed = String(rawText || "").trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

export function stripDataUrlPrefix(base64Input: string): string {
  const trimmed = String(base64Input || "").trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

function resolveApiKeys(): string[] {
  const raw = [process.env.GEMINI_API_KEY || "", process.env.GEMINI_API_KEYS || ""]
    .filter(Boolean)
    .join(",");

  const keys = raw
    .split(/[,\s]+/)
    .map((k) => k.trim().replace(/^["']|["']$/g, "").trim())
    .filter(Boolean);

  return [...new Set(keys)];
}

function normalizeStatus(rawStatus: unknown): BiomarkerStatus {
  const value = String(rawStatus || "").trim().toLowerCase();
  if (value === "borderline" || value === "mild" || value === "marginal") {
    return "Borderline";
  }
  if (value === "low" || value === "below" || value === "l") return "Low";
  if (value === "high" || value === "elevated" || value === "h") return "High";
  if (value === "critical" || value === "panic" || value === "urgent") {
    return "Critical";
  }
  return "Normal";
}

function normalizePriority(rawPriority: unknown): DoctorQuestionPriority {
  const val = String(rawPriority || "").trim().toLowerCase();
  if (val.includes("high")) return "High Priority";
  return "Routine";
}

function parseNumericValue(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw;
  }
  const text = String(raw ?? "").replace(/,/g, "").trim();
  const match = text.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

const nullSafeString = (fallback = "") =>
  z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined) return fallback;
      const cleaned = String(val).trim();
      return cleaned || fallback;
    });

const nullSafeStringArray = () =>
  z
    .array(z.union([z.string(), z.null(), z.undefined()]))
    .nullable()
    .optional()
    .transform((arr) =>
      Array.isArray(arr)
        ? arr.map((s) => (typeof s === "string" ? s.trim() : "")).filter(Boolean)
        : []
    );

const trilingualTextRawSchema = (fallbackEn: string, fallbackRoman: string, fallbackUrdu: string) =>
  z
    .object({
      en: nullSafeString(fallbackEn),
      roman: nullSafeString(fallbackRoman),
      urduScript: nullSafeString(fallbackUrdu),
    })
    .nullable()
    .optional()
    .transform((val) => ({
      en: val?.en || fallbackEn,
      roman: val?.roman || fallbackRoman,
      urduScript: val?.urduScript || fallbackUrdu,
    }));

const trilingualListRawSchema = () =>
  z
    .object({
      en: nullSafeStringArray(),
      roman: nullSafeStringArray(),
      urduScript: nullSafeStringArray(),
    })
    .nullable()
    .optional()
    .transform((val) => ({
      en: val?.en || [],
      roman: val?.roman || [],
      urduScript: val?.urduScript || [],
    }));

const biomarkerRawSchema = z.object({
  name: nullSafeString("Biomarker"),
  value: z.union([z.number(), z.string()]),
  unit: nullSafeString(""),
  referenceRange: nullSafeString("See lab reference"),
  status: z.any().optional(),
  explanationEn: nullSafeString("Measured laboratory biomarker result."),
  explanationUr: nullSafeString("Yeh aap ke lab test ka nateeja hai."),
  explanationUrduScript: nullSafeString("یہ آپ کے لیب ٹیسٹ کا نتیجہ ہے۔"),
});

const structuredQuestionRawSchema = z.object({
  priority: z.any().optional(),
  en: nullSafeString(""),
  roman: nullSafeString(""),
  urduScript: nullSafeString(""),
});

const geminiReportRawSchema = z.object({
  isLabReport: z.boolean().nullable().optional(),
  rejectionReason: nullSafeString(""),
  reportTitle: nullSafeString("Laboratory Test Report"),
  reportDate: nullSafeString(""),
  patientName: nullSafeString("Patient"),
  overallSummaryEn: nullSafeString(
    "Your laboratory report has been extracted and reviewed for out-of-range markers."
  ),
  overallSummaryUr: nullSafeString(
    "Aap ki lab report ka khulasa nikal liya gaya hai aur ghair-mamooli values ki nishandahi kar di gayi hai."
  ),
  overallSummaryUrduScript: nullSafeString(
    "آپ کی لیب رپورٹ کا خلاصہ نکال لیا گیا ہے اور غیر معمولی نتائج کی نشاندہی کر دی گئی ہے۔"
  ),
  biomarkers: z.array(biomarkerRawSchema).nullable().optional(),
  structuredQuestions: z.array(structuredQuestionRawSchema).nullable().optional(),
  questionsForDoctor: nullSafeStringArray(),
  questionsForDoctorRoman: nullSafeStringArray(),
  questionsForDoctorUrduScript: nullSafeStringArray(),
  desiDietPlan: z
    .object({
      nashta: trilingualTextRawSchema(
        "Boiled egg or chana with whole-wheat roti and low-sugar tea/milk.",
        "Ubla anda ya kalay chanay, chakki aatay ki roti aur kam cheeni wali chai ya doodh.",
        "ابلا ہوا انڈا یا کالے چنے، چکی آٹے کی روٹی اور کم چینی والی چائے یا دودھ۔"
      ),
      lunch: trilingualTextRawSchema(
        "Home-cooked daal/sabzi or grilled chicken/fish with fresh kachumar salad and 1–2 rotis.",
        "Ghar ki paki daal/sabzi ya grilled chicken/machli, taza salad aur 1–2 roti.",
        "گھر کی بنی دال/سبزی یا گرلڈ چکن/مچھلی، تازہ سلاد اور ایک سے دو روٹی۔"
      ),
      snack: trilingualTextRawSchema(
        "Roasted chickpeas (bhuna chana), 2 dates (khajoor) or a handful of almonds with unsweetened chai.",
        "Bhuna chana, 2 khajoor ya chand badam aur baghair cheeni/kam cheeni chai.",
        "بھنا چنا، دو کھجور یا چند بادام اور بغیر چینی یا کم چینی والی چائے۔"
      ),
      dinner: trilingualTextRawSchema(
        "Light mixed vegetables, moong/masoor daal, and whole-wheat roti prepared with minimal oil.",
        "Halki sabzi, moong/masoor daal aur kam oil mein bani roti.",
        "ہلکی سبزی، مونگ یا مسور کی دال اور کم تیل میں بنی روٹی۔"
      ),
      include: trilingualListRawSchema(),
      avoid: trilingualListRawSchema(),
    })
    .nullable()
    .optional(),
  wellnessTips: trilingualListRawSchema().optional(),
});

function normalizeReportDate(rawDate: string): string {
  const cleaned = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }
  const parsed = Date.parse(cleaned);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return getTodayIso();
}

interface EndpointResult {
  apiResponse: { ok: boolean; status: number };
  responseData: {
    error?: { message?: string };
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  } | null;
}

interface EndpointTarget {
  model: string;
  endpoint: string;
  headers: Record<string, string>;
  provider: "vertex" | "aistudio";
}

const AISTUDIO_FALLBACK_MODELS = [
  PRIMARY_GEMINI_MODEL,
  "gemini-3.1-flash-lite",
];

function buildEndpointTargets(apiKey: string): EndpointTarget[] {
  const cleanKey = apiKey.trim();
  const targets: EndpointTarget[] = [];

  if (cleanKey.startsWith("AQ.")) {
    // Primary for Vertex AI Express keys
    targets.push({
      model: "gemini-2.5-flash",
      endpoint: `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        cleanKey
      )}`,
      headers: {
        "Content-Type": "application/json",
      },
      provider: "vertex",
    });

    // Fallback for AQ. keys bound to Google AI Studio / generativelanguage.googleapis.com
    for (const model of AISTUDIO_FALLBACK_MODELS) {
      targets.push({
        model,
        endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cleanKey,
        },
        provider: "aistudio",
      });
    }
  } else {
    // Standard Google AI Studio (AIzaSy...) keys
    for (const model of [FALLBACK_GEMINI_MODEL, ...AISTUDIO_FALLBACK_MODELS.filter((m) => m !== FALLBACK_GEMINI_MODEL)]) {
      targets.push({
        model,
        endpoint: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cleanKey,
        },
        provider: "aistudio",
      });
    }
  }

  return targets;
}

async function callGeminiEndpoint(params: {
  target: EndpointTarget;
  systemText: string;
  parts: Array<Record<string, unknown>>;
}): Promise<EndpointResult> {
  const { target, systemText, parts } = params;
  const { model, endpoint, headers, provider } = target;

  const timeoutMs = getModelTimeoutMs(model);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    temperature: 0.2,
    ...(provider === "aistudio" && model === FALLBACK_GEMINI_MODEL
      ? { thinkingConfig: { thinkingBudget: 0 } }
      : {}),
  };

  let apiResponse: Response;
  try {
    apiResponse = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemText }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig,
      }),
    });
  } catch (networkError) {
    if (networkError instanceof Error && networkError.name === "AbortError") {
      console.warn(`Gemini (${model}) request timed out after ${timeoutMs}ms.`);
      return {
        apiResponse: { ok: false, status: 504 },
        responseData: {
          error: {
            message: `Request to ${model} timed out after ${timeoutMs / 1000}s.`,
          },
        },
      };
    }

    throw new GeminiAnalysisError(
      `Unable to reach Gemini AI (${model}): ${
        networkError instanceof Error ? networkError.message : "network error"
      }`,
      502,
      "GEMINI_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const responseData = (await apiResponse.json().catch(() => null)) as
    | EndpointResult["responseData"]
    | null;
  return {
    apiResponse: { ok: apiResponse.ok, status: apiResponse.status },
    responseData,
  };
}

function formatGeminiHttpError(
  status: number,
  responseData: EndpointResult["responseData"],
  model: string
): GeminiAnalysisError {
  const remoteMessage = responseData?.error?.message?.trim() || "";

  if (status === 401 || status === 403) {
    return new GeminiAnalysisError(
      `Gemini API key rejected: ${remoteMessage || `HTTP ${status}`}`,
      502,
      "GEMINI_AUTH_ERROR"
    );
  }

  if (status === 504) {
    return new GeminiAnalysisError(
      remoteMessage ||
        "Gemini AI timed out while reading this report. Please upload a clearer photo or smaller PDF.",
      504,
      "GEMINI_TIMEOUT"
    );
  }

  if (status === 429 || status === 503) {
    return new GeminiAnalysisError(
      remoteMessage
        ? `Gemini ${model} (HTTP ${status}): ${remoteMessage}`
        : "AI analysis servers are busy right now. Please try again in a moment.",
      status,
      "AI_BUSY"
    );
  }

  if (status === 400) {
    return new GeminiAnalysisError(
      remoteMessage
        ? `Gemini could not process this file: ${remoteMessage}`
        : "The uploaded report could not be processed.",
      400,
      "BAD_INPUT"
    );
  }

  return new GeminiAnalysisError(
    remoteMessage
      ? `Gemini AI error (${model}, HTTP ${status}): ${remoteMessage}`
      : `Gemini AI error (${model}, HTTP ${status}).`,
    502,
    "GEMINI_API_ERROR"
  );
}

/**
 * Analyzes an uploaded lab report image or PDF via Gemini and returns trilingual
 * (English, Roman Urdu, Urdu Script) biomarker insights, prioritized Doctor Sawal,
 * and a structured Pakistani Desi Diet Plan.
 */
export async function analyzeLabReportWithGemini(params: {
  fileBase64: string;
  mimeType: string;
  apiKey?: string;
}): Promise<LabReportData> {
  const cleanBase64 = stripDataUrlPrefix(params.fileBase64);
  if (!cleanBase64 || cleanBase64.length < 50) {
    throw new GeminiAnalysisError(
      "Uploaded file payload is missing or invalid.",
      400,
      "EMPTY_FILE"
    );
  }

  const trimmedParamKey = (params.apiKey || "").trim();
  const apiKeys = trimmedParamKey ? [trimmedParamKey] : resolveApiKeys();
  if (apiKeys.length === 0) {
    throw new GeminiAnalysisError(
      "GEMINI_API_KEY is not configured on the server.",
      500,
      "MISSING_API_KEY"
    );
  }

  const todayIso = getTodayIso();
  const systemText =
    "You are LabLens AI, a clear, empathetic clinical laboratory report explainer for Pakistani patients and families. Return ONLY strict valid JSON matching the requested schema without markdown fences.";
  const prompt = `You are LabLens AI, a clear, empathetic clinical laboratory report explainer for Pakistani patients and families.
Today's date is ${todayIso}.

Examine the attached document (${params.mimeType}).
1. First verify whether it is a medical laboratory test report (CBC, Lipid Profile, LFT, KFT/RFT, Thyroid, HbA1c, Vitamin D/B12, Uric Acid, Urine/Stool, Electrolytes, etc.). If it is clearly NOT a medical lab report, set "isLabReport": false and explain in "rejectionReason".
2. Otherwise set "isLabReport": true and extract:
   - "reportTitle": descriptive name of the panel (e.g., "Complete Blood Count (CBC)", "Fasting Lipid Profile").
   - "reportDate": printed collection/report date as YYYY-MM-DD (default "${todayIso}").
   - "patientName": printed patient name if visible, otherwise "Patient".
   - Trilingual summaries (2-3 plain-language sentences each, educational only, never diagnosing):
     * "overallSummaryEn": plain English
     * "overallSummaryUr": natural Roman Urdu
     * "overallSummaryUrduScript": natural Pakistani Urdu script (اردو)
   - "biomarkers": array of ALL numeric test rows visible on the report:
     * "name": standardized biomarker name (e.g., "Hemoglobin", "WBC Count", "Platelets", "Total Cholesterol", "LDL Cholesterol", "HbA1c", "Blood Sugar", "Vitamin D", "Uric Acid", "ALT (SGPT)", "Creatinine", "TSH").
     * "value": plain numeric number (e.g. 10.4, NOT "10.4 g/dL"). Skip non-numeric rows.
     * "unit": unit string.
     * "referenceRange": printed reference range.
     * "status": strictly one of "Normal", "Borderline", "Low", "High", or "Critical".
     * "explanationEn": 1-2 plain English sentences.
     * "explanationUr": 1-2 natural Roman Urdu sentences.
     * "explanationUrduScript": 1-2 natural Urdu script sentences (اردو).
   - "structuredQuestions": 5 to 7 specific, practical questions directly referencing the patient's actual abnormal/borderline values (e.g. "Mera Hemoglobin 9.8 g/dL low hai — kya mujhe iron supplement ya mazeed test ki zaroorat hai?"). Each item:
     * "priority": "High Priority" (for abnormal/borderline/critical markers) or "Routine"
     * "en": English question
     * "roman": natural Pakistani Roman Urdu question
     * "urduScript": natural Urdu script question (اردو)
   - "desiDietPlan": practical Pakistani Desi Diet Plan tailored specifically to the abnormal biomarkers (low Hb/iron, low Vit D/B12, high glucose/HbA1c, high cholesterol/triglycerides, high uric acid, etc.):
     * "nashta": { "en", "roman", "urduScript" } (Breakfast e.g. anda, chana, jau/chakki roti, doodh/dahi)
     * "lunch": { "en", "roman", "urduScript" } (Lunch e.g. palak/saag, daal mash/moong, grilled chicken/machli, salad)
     * "snack": { "en", "roman", "urduScript" } (Evening chai/snack e.g. bhuna chana, khajoor, badam, sugar-free/kam cheeni chai)
     * "dinner": { "en", "roman", "urduScript" } (Dinner e.g. halki sabzi, daal, kam oil wali roti)
     * "include": { "en": ["..."], "roman": ["..."], "urduScript": ["..."] } (3-4 Pakistani foods to include)
     * "avoid": { "en": ["..."], "roman": ["..."], "urduScript": ["..."] } (3-4 items to limit/avoid e.g. meethi chai, bakery items, samosa/pakora, cold drinks)

Return ONLY valid raw JSON matching this schema:
{
  "isLabReport": true,
  "rejectionReason": "",
  "reportTitle": "string",
  "reportDate": "YYYY-MM-DD",
  "patientName": "string",
  "overallSummaryEn": "string",
  "overallSummaryUr": "string",
  "overallSummaryUrduScript": "string",
  "biomarkers": [
    {
      "name": "string",
      "value": 0,
      "unit": "string",
      "referenceRange": "string",
      "status": "Normal | Borderline | Low | High | Critical",
      "explanationEn": "string",
      "explanationUr": "string",
      "explanationUrduScript": "string"
    }
  ],
  "structuredQuestions": [
    {
      "priority": "High Priority | Routine",
      "en": "string",
      "roman": "string",
      "urduScript": "string"
    }
  ],
  "desiDietPlan": {
    "nashta": { "en": "string", "roman": "string", "urduScript": "string" },
    "lunch": { "en": "string", "roman": "string", "urduScript": "string" },
    "snack": { "en": "string", "roman": "string", "urduScript": "string" },
    "dinner": { "en": "string", "roman": "string", "urduScript": "string" },
    "include": { "en": ["string"], "roman": ["string"], "urduScript": ["string"] },
    "avoid": { "en": ["string"], "roman": ["string"], "urduScript": ["string"] }
  }
}`;

  const parts: Array<Record<string, unknown>> = [
    { text: prompt },
    {
      inlineData: {
        mimeType: params.mimeType,
        data: cleanBase64,
      },
    },
  ];

  const targets: EndpointTarget[] = [];
  for (const apiKey of apiKeys) {
    targets.push(...buildEndpointTargets(apiKey));
  }

  let lastResult: EndpointResult | null = null;
  let lastModel: string = FALLBACK_GEMINI_MODEL;

  for (let idx = 0; idx < targets.length; idx += 1) {
    const target = targets[idx];
    lastModel = target.model;

    const result = await callGeminiEndpoint({ target, systemText, parts });
    lastResult = result;

    if (result.apiResponse.ok) {
      break;
    }

    const status = result.apiResponse.status;
    const canRetry =
      (RETRYABLE_STATUSES.has(status) || status === 401 || status === 403) &&
      idx < targets.length - 1;

    if (!canRetry) {
      throw formatGeminiHttpError(status, result.responseData, target.model);
    }

    if (idx < targets.length - 1) {
      console.warn(
        `Gemini failover ${target.provider}/${target.model} (HTTP ${status}) -> ${
          targets[idx + 1].provider
        }/${targets[idx + 1].model}`
      );
    }
  }

  if (!lastResult || !lastResult.apiResponse.ok) {
    throw formatGeminiHttpError(
      lastResult?.apiResponse.status ?? 502,
      lastResult?.responseData ?? null,
      lastModel
    );
  }

  const candidateText =
    lastResult.responseData?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || "")
      .join("")
      .trim() || "";

  if (!candidateText) {
    throw new GeminiAnalysisError(
      "Gemini returned an empty response. Please try a clearer image or PDF.",
      502,
      "EMPTY_GEMINI_RESPONSE"
    );
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(stripMarkdownFences(candidateText));
  } catch {
    throw new GeminiAnalysisError(
      "Could not parse structured biomarkers from AI output. Please try again with a clearer report.",
      502,
      "INVALID_GEMINI_JSON"
    );
  }

  const parsed = geminiReportRawSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new GeminiAnalysisError(
      "AI output did not match the expected lab report format.",
      502,
      "SCHEMA_MISMATCH"
    );
  }

  const data = parsed.data;
  if (data.isLabReport === false) {
    throw new GeminiAnalysisError(
      data.rejectionReason ||
        "This file does not look like a medical lab report. Please upload a valid lab report photo or PDF.",
      400,
      "NOT_A_LAB_REPORT"
    );
  }

  const biomarkers = (data.biomarkers || [])
    .map((item) => {
      const numeric = parseNumericValue(item.value);
      if (numeric === null) return null;
      return {
        name: item.name,
        value: numeric,
        unit: item.unit,
        referenceRange: item.referenceRange,
        status: normalizeStatus(item.status),
        explanationEn: item.explanationEn,
        explanationUr: item.explanationUr,
        explanationUrduScript: item.explanationUrduScript,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (biomarkers.length === 0) {
    throw new GeminiAnalysisError(
      "No readable numeric biomarkers were found in this report. Please upload a sharper, well-lit photo or PDF.",
      400,
      "NO_BIOMARKERS_FOUND"
    );
  }

  const fallbackQuestions: DoctorQuestionItem[] = [
    {
      priority: "High Priority",
      en: "Which out-of-range values need follow-up testing or targeted treatment?",
      roman: "Kaun si ghair-mamooli values ke liye mazeed test ya ilaj zaroori hai?",
      urduScript: "کون سی غیر معمولی قدروں کے لیے مزید ٹیسٹ یا علاج ضروری ہے؟",
    },
    {
      priority: "High Priority",
      en: "Could these lab findings explain my current symptoms or fatigue?",
      roman: "Kya yeh lab nateeje meri mojooda alamaat ya kamzori ki wajah ho sakte hain?",
      urduScript: "کیا یہ لیب نتائج میری موجودہ علامات یا کمزوری کی وجہ ہو سکتے ہیں؟",
    },
    {
      priority: "Routine",
      en: "Should I adjust my daily Pakistani diet alongside or before starting supplements?",
      roman: "Kya mujhe supplement ke sath ya pehle rozana ki ghiza mein tabdeeli karni chahiye?",
      urduScript: "کیا مجھے سپلیمنٹ کے ساتھ روزمرہ کی خوراک میں تبدیلی کرنی چاہیے؟",
    },
    {
      priority: "Routine",
      en: "When should I repeat this lab test to monitor progress?",
      roman: "Behtari dekhne ke liye mujhe yeh test dobara kab karwana chahiye?",
      urduScript: "بہتری دیکھنے کے لیے مجھے یہ ٹیسٹ دوبارہ کب کرانا چاہیے؟",
    },
    {
      priority: "Routine",
      en: "Are any current medications or herbal remedies affecting these results?",
      roman: "Kya meri mojooda dawaiyan in nateejon par asar daal rahi hain?",
      urduScript: "کیا میری موجودہ دوائیں ان نتائج پر اثر ڈال رہی ہیں؟",
    },
  ];

  let structuredQuestions: DoctorQuestionItem[] = (
    data.structuredQuestions || []
  )
    .filter((q) => Boolean(q.en))
    .slice(0, 7)
    .map((q, idx) => ({
      priority: normalizePriority(q.priority),
      en: q.en,
      roman: q.roman || data.questionsForDoctorRoman[idx] || q.en,
      urduScript: q.urduScript || data.questionsForDoctorUrduScript[idx] || "",
    }));

  if (structuredQuestions.length < 3) {
    if (data.questionsForDoctor.length > 0) {
      structuredQuestions = data.questionsForDoctor.slice(0, 7).map((en, i) => ({
        priority: i < 2 ? "High Priority" : "Routine",
        en,
        roman: data.questionsForDoctorRoman[i] || en,
        urduScript: data.questionsForDoctorUrduScript[i] || "",
      }));
    } else {
      structuredQuestions = fallbackQuestions;
    }
  }

  const desiDietPlan: DesiDietPlan = {
    nashta: data.desiDietPlan?.nashta ?? {
      en: "Boiled egg or boiled chana with 1 whole-wheat chakki roti and low-sugar tea/milk.",
      roman: "Ubla anda ya kalay chanay, 1 chakki aatay ki roti aur kam cheeni wali chai ya doodh.",
      urduScript: "ابلا ہوا انڈا یا کالے چنے، ایک چکی آٹے کی روٹی اور کم چینی والی چائے یا دودھ۔",
    },
    lunch: data.desiDietPlan?.lunch ?? {
      en: "Seasonal sabzi (like palak/lauki) or daal with grilled chicken/fish, salad, and 1–2 rotis.",
      roman: "Palak/lauki sabzi ya daal, grilled chicken/machli, taza salad aur 1–2 roti.",
      urduScript: "پالک یا لوکی کی سبزی یا دال، گرلڈ چکن یا مچھلی، تازہ سلاد اور ایک سے دو روٹی۔",
    },
    snack: data.desiDietPlan?.snack ?? {
      en: "Roasted chickpeas (bhuna chana), 2 dates (khajoor), or almonds with sugar-free tea.",
      roman: "Bhuna chana, 2 khajoor ya chand badam aur baghair cheeni wali chai.",
      urduScript: "بھنا چنا، دو کھجور یا چند بادام اور بغیر چینی والی چائے۔",
    },
    dinner: data.desiDietPlan?.dinner ?? {
      en: "Light daal moong/masoor or mixed vegetables with whole-wheat roti made with minimal oil.",
      roman: "Halki moong/masoor daal ya sabzi aur kam oil mein bani roti.",
      urduScript: "ہلکی مونگ یا مسور کی دال یا سبزی اور کم تیل میں بنی روٹی۔",
    },
    include: {
      en:
        data.desiDietPlan?.include?.en.length
          ? data.desiDietPlan.include.en
          : [
              "Fresh leafy greens (palak, saag) & lentils (daal)",
              "Whole-wheat chakki atta roti & seasonal salads",
              "Plain water (8+ glasses) and soaked almonds/dates in moderation",
            ],
      roman:
        data.desiDietPlan?.include?.roman.length
          ? data.desiDietPlan.include.roman
          : [
              "Taza sabziyan (palak, saag) aur daalein",
              "Chakki aatay ki roti aur kachumar salad",
              "Saada pani (8 glass) aur munasib miqdar mein badam/khajoor",
            ],
      urduScript:
        data.desiDietPlan?.include?.urduScript.length
          ? data.desiDietPlan.include.urduScript
          : [
              "تازہ پالک، ساگ اور دالیں",
              "چکی آٹے کی روٹی اور تازہ سلاد",
              "سادہ پانی اور اعتدال میں بادام و کھجور",
            ],
    },
    avoid: {
      en:
        data.desiDietPlan?.avoid?.en.length
          ? data.desiDietPlan.avoid.en
          : [
              "Sugary doodh patti chai, cold drinks, and packaged juices",
              "Deep-fried samosas, pakoras, and heavy paratha/ghee",
              "White-flour bakery biscuits, cakes, and late-night heavy meals",
            ],
      roman:
        data.desiDietPlan?.avoid?.roman.length
          ? data.desiDietPlan.avoid.roman
          : [
              "Zyada cheeni wali chai, cold drinks aur dabba juice",
              "Samose, pakoray, paratha aur zyada ghee wali cheezein",
              "Bakery biscuits, cake aur raat der se bhari khana",
            ],
      urduScript:
        data.desiDietPlan?.avoid?.urduScript.length
          ? data.desiDietPlan.avoid.urduScript
          : [
              "زیادہ چینی والی چائے، کولڈ ڈرنکس اور ڈبہ جوس",
              "سموسے، پکوڑے، پراٹھا اور زیادہ گھی والی غذائیں",
              "بیکری کے بسکٹ، کیک اور رات دیر سے بھاری کھانا",
            ],
    },
  };

  return {
    reportTitle: data.reportTitle,
    reportDate: normalizeReportDate(data.reportDate),
    patientName: data.patientName || "Patient",
    overallSummaryEn: data.overallSummaryEn,
    overallSummaryUr: data.overallSummaryUr,
    overallSummaryUrduScript: data.overallSummaryUrduScript,
    biomarkers,
    questionsForDoctor: structuredQuestions.map((q) => q.en),
    questionsForDoctorRoman: structuredQuestions.map((q) => q.roman),
    questionsForDoctorUrduScript: structuredQuestions.map((q) => q.urduScript),
    structuredQuestions,
    desiDietPlan,
    wellnessTips: desiDietPlan.include,
  };
}
