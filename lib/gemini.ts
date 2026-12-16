import { z } from "zod";
import type { BiomarkerStatus, LabReportData } from "@/types/report";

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
    .map((k) => k.trim())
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
  questionsForDoctor: nullSafeStringArray(),
  questionsForDoctorRoman: nullSafeStringArray(),
  questionsForDoctorUrduScript: nullSafeStringArray(),
  wellnessTips: z
    .object({
      en: nullSafeStringArray(),
      roman: nullSafeStringArray(),
      urduScript: nullSafeStringArray(),
    })
    .nullable()
    .optional(),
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

async function callGeminiEndpoint(params: {
  model: string;
  apiKey: string;
  parts: Array<Record<string, unknown>>;
}): Promise<EndpointResult> {
  const { model, apiKey, parts } = params;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const timeoutMs = getModelTimeoutMs(model);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    temperature: 0.2,
    ...(model === FALLBACK_GEMINI_MODEL
      ? { thinkingConfig: { thinkingBudget: 0 } }
      : {}),
  };

  let apiResponse: Response;
  try {
    apiResponse = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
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
 * (English, Roman Urdu, Urdu Script) biomarker insights, Pakistani wellness tips,
 * and tailored questions for a doctor.
 */
export async function analyzeLabReportWithGemini(params: {
  fileBase64: string;
  mimeType: string;
}): Promise<LabReportData> {
  const cleanBase64 = stripDataUrlPrefix(params.fileBase64);
  if (!cleanBase64 || cleanBase64.length < 50) {
    throw new GeminiAnalysisError(
      "Uploaded file payload is missing or invalid.",
      400,
      "EMPTY_FILE"
    );
  }

  const apiKeys = resolveApiKeys();
  if (apiKeys.length === 0) {
    throw new GeminiAnalysisError(
      "GEMINI_API_KEY is not configured on the server.",
      500,
      "MISSING_API_KEY"
    );
  }

  const todayIso = getTodayIso();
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
     * "overallSummaryUr": simple, natural Roman Urdu
     * "overallSummaryUrduScript": natural Urdu script (اردو)
   - "biomarkers": array of ALL numeric test rows visible on the report:
     * "name": standardized biomarker name (e.g., "Hemoglobin", "WBC Count", "Platelets", "Total Cholesterol", "LDL Cholesterol", "HbA1c", "Vitamin D", "Uric Acid", "ALT (SGPT)", "Creatinine", "TSH").
     * "value": plain numeric number (e.g. 10.4, NOT "10.4 g/dL"). Skip non-numeric rows.
     * "unit": unit string (e.g., "g/dL", "mg/dL", "%", "ng/mL").
     * "referenceRange": printed reference range.
     * "status": strictly one of "Normal", "Borderline", "Low", "High", or "Critical".
     * "explanationEn": 1-2 plain English sentences.
     * "explanationUr": 1-2 clear Roman Urdu sentences.
     * "explanationUrduScript": 1-2 natural Urdu script sentences (اردو).
   - Doctor questions (4 practical, specific questions based on actual results) in all 3 languages:
     * "questionsForDoctor": array of English questions
     * "questionsForDoctorRoman": array of matching Roman Urdu questions
     * "questionsForDoctorUrduScript": array of matching Urdu script questions (اردو)
   - "wellnessTips": 3-4 general Pakistani diet & daily lifestyle wellness ideas tailored to out-of-range markers (e.g., palak, chana, khajoor, morning sunlight, hydration, reducing sugary chai/fried items) labeled as general habits to discuss with a doctor:
     * "en": English tips array
     * "roman": Roman Urdu tips array
     * "urduScript": Urdu script tips array (اردو)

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
  "questionsForDoctor": ["string"],
  "questionsForDoctorRoman": ["string"],
  "questionsForDoctorUrduScript": ["string"],
  "wellnessTips": {
    "en": ["string"],
    "roman": ["string"],
    "urduScript": ["string"]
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

  const attempts: Array<{ apiKey: string; model: string }> = [];
  for (const model of ALLOWED_GEMINI_MODELS) {
    for (const apiKey of apiKeys) {
      attempts.push({ apiKey, model });
    }
  }

  let lastResult: EndpointResult | null = null;
  let lastModel: string = PRIMARY_GEMINI_MODEL;

  for (let idx = 0; idx < attempts.length; idx += 1) {
    const { apiKey, model } = attempts[idx];
    lastModel = model;

    const result = await callGeminiEndpoint({ model, apiKey, parts });
    lastResult = result;

    if (result.apiResponse.ok) {
      break;
    }

    const status = result.apiResponse.status;
    const canRetry =
      RETRYABLE_STATUSES.has(status) ||
      ((status === 401 || status === 403) && idx < attempts.length - 1);

    if (!canRetry) {
      throw formatGeminiHttpError(status, result.responseData, model);
    }

    if (idx < attempts.length - 1) {
      console.warn(
        `Gemini failover ${model} (HTTP ${status}) -> ${attempts[idx + 1].model}`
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

  const defaultQuestionsEn = [
    "Which out-of-range values need follow-up testing or dietary adjustments?",
    "Do any of these findings explain my current symptoms?",
    "When should I repeat this lab panel to monitor progress?",
    "Are there any medications or supplements I should discuss before changing?",
  ];

  const questionsEn =
    data.questionsForDoctor.length > 0
      ? data.questionsForDoctor.slice(0, 6)
      : defaultQuestionsEn;

  const questionsRoman =
    data.questionsForDoctorRoman.length > 0
      ? data.questionsForDoctorRoman.slice(0, 6)
      : [
          "Kaun si ghair-mamooli values ke liye mazeed test ya parhez zaroori hai?",
          "Kya yeh nateeje meri mojooda alamaat ki wajah ban sakte hain?",
          "Mujhe yeh test dobara kab karwana chahiye?",
          "Kya mujhe apni mojooda dawaiyan ya supplements jari rakhni chahiye?",
        ];

  const questionsUrduScript =
    data.questionsForDoctorUrduScript.length > 0
      ? data.questionsForDoctorUrduScript.slice(0, 6)
      : [
          "کون سی غیر معمولی قدروں کے لیے مزید ٹیسٹ یا غذائی احتیاط ضروری ہے؟",
          "کیا یہ نتائج میری موجودہ علامات کی وضاحت کرتے ہیں؟",
          "پیش رفت دیکھنے کے لیے مجھے یہ ٹیسٹ دوبارہ کب کرانا چاہیے؟",
          "کیا کوئی دوائیں یا سپلیمنٹس ہیں جن پر بات کرنا ضروری ہے؟",
        ];

  const wellnessTips = {
    en:
      data.wellnessTips?.en && data.wellnessTips.en.length > 0
        ? data.wellnessTips.en.slice(0, 5)
        : [
            "Stay well-hydrated with plain water and balanced home-cooked meals; discuss targeted nutrition plans with your doctor.",
            "Include fresh seasonal vegetables, lentils (daal), and moderate daily walking as approved by your physician.",
          ],
    roman:
      data.wellnessTips?.roman && data.wellnessTips.roman.length > 0
        ? data.wellnessTips.roman.slice(0, 5)
        : [
            "Saada pani ka istemal barhayein aur ghar ka mutawazan khana khayein; makhsoos ghiza par doctor se mashwara karein.",
            "Rozana halki walk aur taza sabziyon/daal ko apne mamool mein shamil karein.",
          ],
    urduScript:
      data.wellnessTips?.urduScript && data.wellnessTips.urduScript.length > 0
        ? data.wellnessTips.urduScript.slice(0, 5)
        : [
            "سادہ پانی کا مناسب استعمال رکھیں اور گھر کا متوازن کھانا کھائیں؛ مخصوص غذا کے لیے ڈاکٹر سے مشورہ کریں۔",
            "روزانہ ہلکی چہل قدمی اور تازہ سبزیاں و دالیں اپنی روزمرہ غذا میں شامل کریں۔",
          ],
  };

  return {
    reportTitle: data.reportTitle,
    reportDate: normalizeReportDate(data.reportDate),
    patientName: data.patientName || "Patient",
    overallSummaryEn: data.overallSummaryEn,
    overallSummaryUr: data.overallSummaryUr,
    overallSummaryUrduScript: data.overallSummaryUrduScript,
    biomarkers,
    questionsForDoctor: questionsEn,
    questionsForDoctorRoman: questionsRoman,
    questionsForDoctorUrduScript: questionsUrduScript,
    wellnessTips,
  };
}
