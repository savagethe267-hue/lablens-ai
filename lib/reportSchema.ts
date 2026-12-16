import { z } from "zod";
import type {
  BiomarkerStatus,
  DesiDietPlan,
  DoctorQuestionItem,
  DoctorQuestionPriority,
  LabReportData,
} from "@/types/report";

export class AIProviderError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 502, code = "AI_PROVIDER_ERROR") {
    super(message);
    this.name = "AIProviderError";
    this.status = status;
    this.code = code;
  }
}

export const LABLENS_SYSTEM_PROMPT =
  "You are LabLens AI, a clear, empathetic clinical laboratory report explainer for Pakistani patients and families. Return ONLY strict valid JSON matching the requested schema without markdown fences.";

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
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

const trilingualTextRawSchema = (
  fallbackEn: string,
  fallbackRoman: string,
  fallbackUrdu: string
) =>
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

const labReportRawSchema = z.object({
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

export function buildLabReportPrompt(sourceContext: string): string {
  const todayIso = getTodayIso();
  return `Today's date is ${todayIso}.
Examine the provided medical laboratory report (${sourceContext}).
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
     * "value": strictly a plain numeric number (e.g. 10.4, NOT "10.4 g/dL"). Skip non-numeric rows.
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
   - "desiDietPlan": practical Pakistani Desi Diet Plan tailored specifically to the abnormal biomarkers:
     * "nashta": { "en", "roman", "urduScript" }
     * "lunch": { "en", "roman", "urduScript" }
     * "snack": { "en", "roman", "urduScript" }
     * "dinner": { "en", "roman", "urduScript" }
     * "include": { "en": ["..."], "roman": ["..."], "urduScript": ["..."] } (3-4 Pakistani foods to include)
     * "avoid": { "en": ["..."], "roman": ["..."], "urduScript": ["..."] } (3-4 items to limit/avoid)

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
}

export function parseAndValidateLabReportJson(candidateText: string): LabReportData {
  if (!candidateText) {
    throw new AIProviderError(
      "AI returned an empty response. Please try a clearer image or PDF.",
      502,
      "EMPTY_AI_RESPONSE"
    );
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(stripMarkdownFences(candidateText));
  } catch {
    throw new AIProviderError(
      "Could not parse structured biomarkers from AI output. Please try again with a clearer report.",
      502,
      "INVALID_AI_JSON"
    );
  }

  const parsed = labReportRawSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new AIProviderError(
      "AI output did not match the expected lab report format.",
      502,
      "SCHEMA_MISMATCH"
    );
  }

  const data = parsed.data;
  if (data.isLabReport === false) {
    throw new AIProviderError(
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
    throw new AIProviderError(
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
      en: data.desiDietPlan?.include?.en.length
        ? data.desiDietPlan.include.en
        : [
            "Fresh seasonal vegetables (palak, saag) and lentils (daal)",
            "Whole-wheat chakki atta roti and fresh kachumar salad",
          ],
      roman: data.desiDietPlan?.include?.roman.length
        ? data.desiDietPlan.include.roman
        : [
            "Taza sabziyan (palak, saag) aur daalein",
            "Chakki aatay ki roti aur kachumar salad",
          ],
      urduScript: data.desiDietPlan?.include?.urduScript.length
        ? data.desiDietPlan.include.urduScript
        : [
            "تازہ پالک، ساگ اور دالیں",
            "چکی آٹے کی روٹی اور تازہ سلاد",
          ],
    },
    avoid: {
      en: data.desiDietPlan?.avoid?.en.length
        ? data.desiDietPlan.avoid.en
        : [
            "Sugary doodh patti chai, cold drinks, and deep-fried samosas/pakoras",
            "White-flour bakery biscuits and late heavy dinners",
          ],
      roman: data.desiDietPlan?.avoid?.roman.length
        ? data.desiDietPlan.avoid.roman
        : [
            "Meethi doodh patti chai, cold drinks aur samose/pakoray",
            "Bakery biscuits aur raat der se bhari khana",
          ],
      urduScript: data.desiDietPlan?.avoid?.urduScript.length
        ? data.desiDietPlan.avoid.urduScript
        : [
            "میٹھی دودھ پتی چائے، کولڈ ڈرنکس اور تلے ہوئے سموسے/پکوڑے",
            "بیکری بسکٹ اور رات دیر سے بھاری کھانا",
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
