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
const GROQ_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";
const GROQ_TEXT_MODELS = [
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
];
const GROQ_TIMEOUT_MS = 45000;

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
 * Analyzes lab report images (via Groq Llama 4 Scout Vision when available) or extracted/plain text
 * (via Llama 3.3 / GPT-OSS models) with automatic failover across active Groq models.
 */
export async function analyzeLabReportWithGroq(params: {
  images?: string[];
  mimeType?: string;
  reportText?: string;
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
  const cleanText = (params.reportText || "").trim();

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
  let lastModel = GROQ_VISION_MODEL;

  // 1) Try Groq Vision if raster images exist (skip raw PDF base64; PDFs use extracted text below)
  if (cleanImages.length > 0 && params.mimeType !== "application/pdf") {
    const visionPrompt = buildLabReportPrompt(
      `${cleanImages.length} lab report page image(s)`
    );
    const visionContent = [
      { type: "text", text: visionPrompt },
      ...cleanImages.map((b64) => ({
        type: "image_url",
        image_url: { url: `data:${imageMime};base64,${b64}` },
      })),
    ];

    lastResult = await callGroqModel({
      model: GROQ_VISION_MODEL,
      apiKey: cleanKey,
      userContent: visionContent,
    });
    if (lastResult.ok) {
      return parseAndValidateLabReportJson(lastResult.content);
    }

    // Immediate bail only on bad auth key
    if (lastResult.status === 401 || lastResult.status === 403) {
      throw new AIProviderError(
        `Groq API key rejected: ${lastResult.errorMessage}`,
        401,
        "GROQ_AUTH_ERROR"
      );
    }
  }

  // 2) Try Groq Text models if report text / extracted PDF text is present
  if (cleanText) {
    const textPrompt = buildLabReportPrompt(`lab report text:\n${cleanText}`);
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
  const finalMsg = lastResult?.errorMessage || "Groq request failed.";
  if (finalStatus === 429) {
    throw new AIProviderError(
      `Groq rate limit reached: ${finalMsg}`,
      429,
      "GROQ_RATE_LIMIT"
    );
  }
  if (finalStatus === 404) {
    throw new AIProviderError(
      `Groq vision model (${lastModel}) is unavailable on this Groq org.`,
      404,
      "GROQ_VISION_UNAVAILABLE"
    );
  }
  throw new AIProviderError(
    `Groq AI error (${lastModel}, HTTP ${finalStatus}): ${finalMsg}`,
    502,
    "GROQ_API_ERROR"
  );
}
