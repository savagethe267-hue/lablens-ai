import {
  AIProviderError,
  buildLabReportPrompt,
  LABLENS_SYSTEM_PROMPT,
  parseAndValidateLabReportJson,
  stripDataUrlPrefix,
} from "@/lib/reportSchema";
import type { LabReportData } from "@/types/report";

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";

const GROQ_VISION_CANDIDATES = [
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "llama-3.2-90b-vision-preview",
  "llama-3.2-11b-vision-preview",
];

const PRIMARY_GROQ_TEXT_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
];

const GROQ_TIMEOUT_MS = 20000;
const GROQ_MODELS_TIMEOUT_MS = 8000;

const EXCLUDED_MODEL_SUBSTRINGS = [
  "whisper",
  "guard",
  "safeguard",
  "tts",
  "playai",
  "orpheus",
  "prompt-guard",
];

function isChatCapableModelId(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  if (!lower) return false;
  return !EXCLUDED_MODEL_SUBSTRINGS.some((sub) => lower.includes(sub));
}

async function fetchEnabledGroqModels(apiKey: string): Promise<string[]> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GROQ_MODELS_TIMEOUT_MS);

  try {
    const res = await fetch(GROQ_MODELS_URL, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    if (!res.ok) {
      return [];
    }

    const payload = (await res.json().catch(() => null)) as {
      data?: Array<{ id?: string }>;
    } | null;

    return (payload?.data || [])
      .map((m) => (typeof m?.id === "string" ? m.id.trim() : ""))
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callGroqModel(params: {
  model: string;
  apiKey: string;
  userContent: string | Array<Record<string, unknown>>;
}): Promise<{ ok: boolean; status: number; content: string; errorMessage: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: LABLENS_SYSTEM_PROMPT },
          { role: "user", content: params.userContent },
        ],
      }),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return {
        ok: false,
        status: 504,
        content: "",
        errorMessage: `Groq (${params.model}) timed out.`,
      };
    }
    return {
      ok: false,
      status: 502,
      content: "",
      errorMessage: err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timeoutId);
  }

  const data = (await response.json().catch(() => null)) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  } | null;

  return {
    ok: response.ok,
    status: response.status,
    content: data?.choices?.[0]?.message?.content?.trim() || "",
    errorMessage: data?.error?.message?.trim() || `HTTP ${response.status}`,
  };
}

/**
 * Groq multi-model cascade:
 * 1) Queries GET /openai/v1/models for enabled models.
 * 2) If a Groq vision model is enabled and images exist, tries it first.
 * 3) Cascades through llama-3.3-70b-versatile -> llama-3.1-8b-instant -> any non-whisper,
 *    non-guard chat model returned by /openai/v1/models using OCR/PDF text.
 */
export async function analyzeLabReportWithGroq(params: {
  images?: string[];
  mimeType?: string;
  reportText?: string;
  ocrText?: string;
  apiKey: string;
}): Promise<LabReportData> {
  const cleanKey = params.apiKey.trim().replace(/^["']|["']$/g, "").trim();
  if (!cleanKey) {
    throw new AIProviderError(
      "GROQ_API_KEY is not configured on the server.",
      500,
      "MISSING_API_KEY"
    );
  }

  const cleanImages = (params.images || [])
    .map((img) => stripDataUrlPrefix(img))
    .filter((img) => img.length >= 50)
    .slice(0, 2);
  const cleanText = (params.ocrText || params.reportText || "").trim();

  if (cleanImages.length === 0 && !cleanText) {
    throw new AIProviderError(
      "Please upload a lab report photo/PDF or provide report text.",
      400,
      "EMPTY_FILE"
    );
  }

  const imageMime =
    params.mimeType && params.mimeType.startsWith("image/")
      ? params.mimeType
      : "image/jpeg";

  const enabledModels = await fetchEnabledGroqModels(cleanKey);
  const enabledSet = new Set(enabledModels);

  let lastResult: {
    ok: boolean;
    status: number;
    content: string;
    errorMessage: string;
  } | null = null;
  let lastModel = PRIMARY_GROQ_TEXT_MODELS[0];

  // Try an enabled Groq vision model if one is available on this org
  if (cleanImages.length > 0 && params.mimeType !== "application/pdf") {
    const enabledVisionModel = GROQ_VISION_CANDIDATES.find((m) =>
      enabledSet.has(m)
    );
    if (enabledVisionModel) {
      lastModel = enabledVisionModel;
      const visionPrompt = buildLabReportPrompt(
        `${cleanImages.length} lab report page image(s)${
          cleanText ? `\n\nBrowser OCR text reference:\n${cleanText}` : ""
        }`
      );
      const visionContent = [
        { type: "text", text: visionPrompt },
        ...cleanImages.map((b64) => ({
          type: "image_url",
          image_url: { url: `data:${imageMime};base64,${b64}` },
        })),
      ];

      lastResult = await callGroqModel({
        model: enabledVisionModel,
        apiKey: cleanKey,
        userContent: visionContent,
      });

      if (lastResult.ok && lastResult.content) {
        try {
          return parseAndValidateLabReportJson(lastResult.content);
        } catch {
          // Continue to text model cascade if vision JSON validation fails
        }
      }

      if (lastResult.status === 401 || lastResult.status === 403) {
        throw new AIProviderError(
          `Groq auth error: ${lastResult.errorMessage}`,
          401,
          "GROQ_AUTH_ERROR"
        );
      }
    }
  }

  // Build ordered text cascade: llama-3.3-70b-versatile -> llama-3.1-8b-instant -> other non-whisper/non-guard chat models
  if (cleanText) {
    const dynamicExtras = enabledModels.filter(
      (id) =>
        !PRIMARY_GROQ_TEXT_MODELS.includes(id) &&
        !GROQ_VISION_CANDIDATES.includes(id) &&
        isChatCapableModelId(id)
    );

    const cascadeModels = [
      ...PRIMARY_GROQ_TEXT_MODELS,
      ...dynamicExtras.slice(0, 4),
    ];

    const textPrompt = buildLabReportPrompt(`lab report OCR text:\n${cleanText}`);
    for (const model of cascadeModels) {
      lastModel = model;
      lastResult = await callGroqModel({
        model,
        apiKey: cleanKey,
        userContent: textPrompt,
      });

      if (lastResult.ok && lastResult.content) {
        try {
          return parseAndValidateLabReportJson(lastResult.content);
        } catch {
          // Continue cascade if output didn't match schema
        }
      }

      if (lastResult.status === 401 || lastResult.status === 403) {
        throw new AIProviderError(
          `Groq auth error: ${lastResult.errorMessage}`,
          401,
          "GROQ_AUTH_ERROR"
        );
      }
    }
  }

  throw new AIProviderError(
    `Groq cascade exhausted (${lastModel}): ${lastResult?.errorMessage || "unavailable"}`,
    lastResult?.status || 502,
    "GROQ_CASCADE_EXHAUSTED"
  );
}
