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

const GROQ_TEXT_MODELS = [
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
];

const GROQ_TIMEOUT_MS = 45000;
const GROQ_MODELS_TIMEOUT_MS = 10000;

async function findAvailableGroqVisionModel(apiKey: string): Promise<string | null> {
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
      return null;
    }

    const payload = (await res.json().catch(() => null)) as {
      data?: Array<{ id?: string }>;
    } | null;
    const enabledIds = new Set(
      (payload?.data || [])
        .map((m) => (typeof m?.id === "string" ? m.id.trim() : ""))
        .filter(Boolean)
    );

    for (const candidate of GROQ_VISION_CANDIDATES) {
      if (enabledIds.has(candidate)) {
        return candidate;
      }
    }
    return null;
  } catch {
    return null;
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
    throw new AIProviderError(
      `Unable to reach Groq AI: ${err instanceof Error ? err.message : "network error"}`,
      502,
      "GROQ_NETWORK_ERROR"
    );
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
 * Analyzes lab reports via Groq:
 * 1) Queries GET /openai/v1/models to check if any Groq vision model is enabled; if so, tries vision.
 * 2) Otherwise (or if vision fails), passes client OCR / extracted PDF text to llama-3.3-70b-versatile.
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

  let lastResult: {
    ok: boolean;
    status: number;
    content: string;
    errorMessage: string;
  } | null = null;
  let lastModel = GROQ_TEXT_MODELS[0];

  // Step B: Dynamically verify if any Groq vision model is enabled before calling vision
  if (cleanImages.length > 0 && params.mimeType !== "application/pdf") {
    const enabledVisionModel = await findAvailableGroqVisionModel(cleanKey);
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

      if (lastResult.ok) {
        return parseAndValidateLabReportJson(lastResult.content);
      }

      if (lastResult.status === 401 || lastResult.status === 403) {
        throw new AIProviderError(
          `Groq API key rejected: ${lastResult.errorMessage}`,
          401,
          "GROQ_AUTH_ERROR"
        );
      }
    }
  }

  // Step C: Groq text fallback (llama-3.3-70b-versatile) using browser OCR or PDF text
  if (cleanText) {
    const textPrompt = buildLabReportPrompt(`lab report OCR text:\n${cleanText}`);
    for (const model of GROQ_TEXT_MODELS) {
      lastModel = model;
      lastResult = await callGroqModel({
        model,
        apiKey: cleanKey,
        userContent: textPrompt,
      });

      if (lastResult.ok) {
        return parseAndValidateLabReportJson(lastResult.content);
      }

      if (lastResult.status === 401 || lastResult.status === 403) {
        throw new AIProviderError(
          `Groq API key rejected: ${lastResult.errorMessage}`,
          401,
          "GROQ_AUTH_ERROR"
        );
      }
    }
  }

  const finalStatus = lastResult?.status ?? 502;
  const finalMsg =
    lastResult?.errorMessage ||
    "Could not extract readable text from this report image. Please upload a sharper, well-lit photo or PDF.";
  if (finalStatus === 429) {
    throw new AIProviderError(
      `Groq rate limit reached: ${finalMsg}`,
      429,
      "GROQ_RATE_LIMIT"
    );
  }
  throw new AIProviderError(
    `AI analysis error (${lastModel}, HTTP ${finalStatus}): ${finalMsg}`,
    502,
    "GROQ_API_ERROR"
  );
}
