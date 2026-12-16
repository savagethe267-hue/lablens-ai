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
  "gemini-3.5-flash-lite": 20000,
  "gemini-2.5-flash": 35000,
};

const RETRYABLE_STATUSES = new Set([404, 429, 503, 504]);

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getModelTimeoutMs(model: string): number {
  return MODEL_TIMEOUT_MS[model] ?? 20000;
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

const biomarkerRawSchema = z.object({
  name: nullSafeString("Biomarker"),
  value: z.union([z.number(), z.string()]),
  unit: nullSafeString(""),
  referenceRange: nullSafeString("See lab reference"),
  status: z.any().optional(),
  explanationEn: nullSafeString("Measured laboratory biomarker result."),
  explanationUr: nullSafeString("Yeh aap ke lab test ka nateeja hai."),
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
  biomarkers: z.array(biomarkerRawSchema).nullable().optional(),
  questionsForDoctor: z
    .array(z.union([z.string(), z.null(), z.undefined()]))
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
 * Analyzes an uploaded lab report image or PDF via Gemini and returns structured
 * English + Roman Urdu biomarker insights and questions for a doctor.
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
  const prompt = `You are LabLens AI, a clear and empathetic clinical laboratory report explainer for patients and families.
Today's date is ${todayIso}.

Examine the attached document (${params.mimeType}).
1. First verify whether it is a medical laboratory test report (CBC, Lipid Profile, LFT, KFT/RFT, Thyroid, HbA1c, Urine/Stool, Electrolytes, etc.). If it is clearly NOT a medical lab report (e.g., selfie, scenery, receipt, blank page), set "isLabReport": false and explain in "rejectionReason".
2. Otherwise set "isLabReport": true and extract:
   - "reportTitle": descriptive name of the panel (e.g., "Complete Blood Count (CBC)", "Lipid Profile").
   - "reportDate": printed collection/report date formatted as YYYY-MM-DD (if missing or unreadable, return "${todayIso}").
   - "patientName": printed patient name if visible, otherwise "Patient".
   - "overallSummaryEn": 2–3 calm, plain-English sentences summarizing key findings without diagnosing or prescribing.
   - "overallSummaryUr": 2–3 simple, natural Roman Urdu sentences summarizing key findings clearly for Pakistani/South Asian families.
   - "biomarkers": array of ALL numeric test rows visible on the report:
     * "name": standardized biomarker name (e.g., "Hemoglobin", "WBC Count", "Platelets", "Total Cholesterol", "LDL Cholesterol", "HbA1c", "ALT (SGPT)", "Creatinine", "TSH").
     * "value": strictly a plain numeric number (e.g. 10.4, NOT "10.4 g/dL"). Skip qualitative non-numeric rows.
     * "unit": unit string (e.g., "g/dL", "mg/dL", "%", "10^3/uL").
     * "referenceRange": printed reference interval (e.g., "12.0 - 16.0 g/dL").
     * "status": strictly one of "Normal", "Low", "High", or "Critical" (use "Critical" only for markedly dangerous out-of-range values).
     * "explanationEn": 1–2 plain-English sentences explaining what this marker measures and what the result means.
     * "explanationUr": 1–2 clear Roman Urdu sentences explaining what this marker measures and what the result means.
   - "questionsForDoctor": 4–5 specific, practical questions the patient can ask their doctor based on their actual out-of-range values (or general preventive questions if all values are normal).

Return ONLY raw valid JSON matching this schema:
{
  "isLabReport": true,
  "rejectionReason": "",
  "reportTitle": "string",
  "reportDate": "YYYY-MM-DD",
  "patientName": "string",
  "overallSummaryEn": "string",
  "overallSummaryUr": "string",
  "biomarkers": [
    {
      "name": "string",
      "value": 0,
      "unit": "string",
      "referenceRange": "string",
      "status": "Normal | Low | High | Critical",
      "explanationEn": "string",
      "explanationUr": "string"
    }
  ],
  "questionsForDoctor": ["string"]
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

  // Try primary model ('gemini-3.5-flash-lite') across keys, then fallback ('gemini-2.5-flash')
  const attempts: Array<{ apiKey: string; model: string }> = [];
  for (const model of ALLOWED_GEMINI_MODELS) {
    for (const apiKey of apiKeys) {
      attempts.push({ apiKey, model });
    }
  }

  let lastResult: EndpointResult | null = null;
  let lastModel = PRIMARY_GEMINI_MODEL;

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

  const questions = (data.questionsForDoctor || [])
    .map((q) => (typeof q === "string" ? q.trim() : ""))
    .filter(Boolean)
    .slice(0, 6);

  return {
    reportTitle: data.reportTitle,
    reportDate: normalizeReportDate(data.reportDate),
    patientName: data.patientName || "Patient",
    overallSummaryEn: data.overallSummaryEn,
    overallSummaryUr: data.overallSummaryUr,
    biomarkers,
    questionsForDoctor:
      questions.length > 0
        ? questions
        : [
            "Which out-of-range values need follow-up testing or dietary adjustments?",
            "Do any of these findings explain my current symptoms?",
            "When should I repeat this lab panel to monitor progress?",
            "Are there any medications or supplements I should discuss before changing?",
          ],
  };
}
