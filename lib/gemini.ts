import {
  AIProviderError,
  buildLabReportPrompt,
  LABLENS_SYSTEM_PROMPT,
  parseAndValidateLabReportJson,
  stripDataUrlPrefix,
} from "@/lib/reportSchema";
import type { LabReportData } from "@/types/report";

export { AIProviderError as GeminiAnalysisError, stripDataUrlPrefix };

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

function getModelTimeoutMs(model: string): number {
  return MODEL_TIMEOUT_MS[model] ?? 25000;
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
  const cleanKey = apiKey.trim().replace(/^["']|["']$/g, "").trim();
  const targets: EndpointTarget[] = [];

  if (cleanKey.startsWith("AQ.")) {
    targets.push({
      model: "gemini-2.5-flash",
      endpoint: `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        cleanKey
      )}`,
      headers: { "Content-Type": "application/json" },
      provider: "vertex",
    });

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
    for (const model of [
      FALLBACK_GEMINI_MODEL,
      ...AISTUDIO_FALLBACK_MODELS.filter((m) => m !== FALLBACK_GEMINI_MODEL),
    ]) {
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
  parts: Array<Record<string, unknown>>;
}): Promise<EndpointResult> {
  const { target, parts } = params;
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
          parts: [{ text: LABLENS_SYSTEM_PROMPT }],
        },
        contents: [{ role: "user", parts }],
        generationConfig,
      }),
    });
  } catch (networkError) {
    if (networkError instanceof Error && networkError.name === "AbortError") {
      return {
        apiResponse: { ok: false, status: 504 },
        responseData: {
          error: {
            message: `Request to ${model} timed out after ${timeoutMs / 1000}s.`,
          },
        },
      };
    }

    throw new AIProviderError(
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
): AIProviderError {
  const remoteMessage = responseData?.error?.message?.trim() || "";

  if (status === 401 || status === 403) {
    return new AIProviderError(
      `Gemini API key rejected: ${remoteMessage || `HTTP ${status}`}`,
      401,
      "GEMINI_AUTH_ERROR"
    );
  }
  if (status === 504) {
    return new AIProviderError(
      remoteMessage ||
        "Gemini AI timed out while reading this report. Please upload a clearer photo or smaller PDF.",
      504,
      "GEMINI_TIMEOUT"
    );
  }
  if (status === 429 || status === 503) {
    return new AIProviderError(
      remoteMessage
        ? `Gemini ${model} (HTTP ${status}): ${remoteMsgSafe(remoteMessage)}`
        : "AI analysis servers are busy right now. Please try again in a moment.",
      status,
      "AI_BUSY"
    );
  }
  if (status === 400) {
    return new AIProviderError(
      remoteMessage
        ? `Gemini could not process this file: ${remoteMessage}`
        : "The uploaded report could not be processed.",
      400,
      "BAD_INPUT"
    );
  }
  return new AIProviderError(
    remoteMessage
      ? `Gemini AI error (${model}, HTTP ${status}): ${remoteMessage}`
      : `Gemini AI error (${model}, HTTP ${status}).`,
    502,
    "GEMINI_API_ERROR"
  );
}

function remoteMsgSafe(msg: string): string {
  return msg.slice(0, 300);
}

export async function analyzeLabReportWithGemini(params: {
  images?: string[];
  fileBase64?: string;
  mimeType: string;
  reportText?: string;
  apiKey?: string;
}): Promise<LabReportData> {
  const rawImages = [
    ...(params.images || []),
    ...(params.fileBase64 ? [params.fileBase64] : []),
  ];
  const cleanImages = rawImages
    .map((img) => stripDataUrlPrefix(img))
    .filter((img) => img.length >= 50)
    .slice(0, 2);
  const cleanText = (params.reportText || "").trim();

  if (cleanImages.length === 0 && !cleanText) {
    throw new AIProviderError(
      "Uploaded file payload is missing or invalid.",
      400,
      "EMPTY_FILE"
    );
  }

  const trimmedParamKey = (params.apiKey || "").trim();
  const apiKeys = trimmedParamKey ? [trimmedParamKey] : resolveApiKeys();
  if (apiKeys.length === 0) {
    throw new AIProviderError(
      "GEMINI_API_KEY is not configured on the server.",
      500,
      "MISSING_API_KEY"
    );
  }

  const prompt = buildLabReportPrompt(
    cleanImages.length > 0 ? params.mimeType : `plain-text lab report:\n${cleanText}`
  );

  const parts: Array<Record<string, unknown>> = [
    { text: prompt },
    ...cleanImages.map((data) => ({
      inlineData: {
        mimeType: params.mimeType,
        data,
      },
    })),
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

    const result = await callGeminiEndpoint({ target, parts });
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

  return parseAndValidateLabReportJson(candidateText);
}
