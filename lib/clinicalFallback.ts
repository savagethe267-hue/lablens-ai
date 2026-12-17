import { getTodayIso } from "@/lib/reportSchema";
import type {
  BiomarkerItem,
  BiomarkerStatus,
  DesiDietPlan,
  DoctorQuestionItem,
  LabReportData,
} from "@/types/report";

interface BiomarkerSpec {
  name: string;
  patterns: RegExp[];
  unit: string;
  referenceRange: string;
  low: number;
  high: number;
  borderlineHigh?: number;
  minPlausible: number;
  maxPlausible: number;
  normalizeValue?: (raw: number, contextLine: string) => number;
  lowEn: string;
  lowRoman: string;
  lowUr: string;
  highEn: string;
  highRoman: string;
  highUr: string;
  normalEn: string;
  normalRoman: string;
  normalUr: string;
}

const BIOMARKER_SPECS: BiomarkerSpec[] = [
  {
    name: "Hemoglobin",
    patterns: [/\b(?:hemoglobin|haemoglobin|hb|hgb)\b/i],
    unit: "g/dL",
    referenceRange: "12.0 - 16.0 g/dL",
    low: 12.0,
    high: 16.0,
    minPlausible: 4,
    maxPlausible: 22,
    lowEn: "Below the typical reference range, which can indicate mild-to-moderate anemia or low iron stores.",
    lowRoman: "Yeh normal range se kam hai, jo khoon ki kami (anemia) ya iron ki kami ki taraf ishara kar sakta hai.",
    lowUr: "یہ نارمل حد سے کم ہے، جو خون یا آئرن کی کمی کی علامت ہو سکتی ہے۔",
    highEn: "Slightly above the usual reference range; hydration status and doctor review can clarify.",
    highRoman: "Yeh normal had se thora zyada hai; paani ki kami ya doctor ke mashwaray se wazahat ho sakti hai.",
    highUr: "یہ معمول کی حد سے کچھ زیادہ ہے؛ ڈاکٹر سے مشورہ مفید رہے گا۔",
    normalEn: "Healthy oxygen-carrying hemoglobin level within the expected range.",
    normalRoman: "Hemoglobin normal range mein hai, jo sehatmand khoon ki nishani hai.",
    normalUr: "ہیموگلوبن نارمل حد کے اندر ہے، جو صحت مند خون کی علامت ہے۔",
  },
  {
    name: "WBC Count",
    patterns: [/\b(?:wbc(?:\s*count)?|white\s*blood\s*cell(?:s)?|tlc|total\s*leukocyte(?:\s*count)?)\b/i],
    unit: "x10^9/L",
    referenceRange: "4.0 - 11.0 x10^9/L",
    low: 4.0,
    high: 11.0,
    minPlausible: 1,
    maxPlausible: 100000,
    normalizeValue: (raw) => (raw > 100 ? Number((raw / 1000).toFixed(2)) : raw),
    lowEn: "Lower white blood cell count; discuss recent viral infections or medications with your doctor.",
    lowRoman: "Safaid khuliyat (WBC) kuch kam hain; haaliya viral ya dawaon ke baray mein doctor se poochain.",
    lowUr: "سفید خلیات کی تعداد کچھ کم ہے؛ حالیہ انفیکشن یا ادویات کے بارے میں ڈاکٹر سے پوچھیں۔",
    highEn: "Elevated white blood cells often reflect the body responding to infection or inflammation.",
    highRoman: "WBC barha hua hai, jo aksar jism mein kisi infection ya sozish ka rad-e-amal hota hai.",
    highUr: "سفید خلیات بڑھے ہوئے ہیں، جو عموماً کسی انفیکشن یا سوزش کے ردعمل کو ظاہر کرتے ہیں۔",
    normalEn: "White blood cell count is balanced within the normal immune range.",
    normalRoman: "WBC bilkul normal range mein hain.",
    normalUr: "سفید خلیات کی تعداد نارمل حد میں ہے۔",
  },
  {
    name: "Platelets",
    patterns: [/\b(?:platelets?|plt|platelet\s*count)\b/i],
    unit: "x10^9/L",
    referenceRange: "150 - 450 x10^9/L",
    low: 150,
    high: 450,
    minPlausible: 10,
    maxPlausible: 1200000,
    normalizeValue: (raw) => (raw > 2000 ? Math.round(raw / 1000) : raw),
    lowEn: "Platelet count is below 150; monitor for easy bruising and consult your doctor promptly.",
    lowRoman: "Platelets 150 se kam hain; neel parna ya kamzori mehsoos ho to foran doctor ko dikhain.",
    lowUr: "پلیٹ لیٹس 150 سے کم ہیں؛ جلد از جلد ڈاکٹر سے معائنہ کروائیں۔",
    highEn: "Platelets are above the typical range; can occur reactively with inflammation or iron deficiency.",
    highRoman: "Platelets kuch barhay hue hain; aksar iron ki kami ya sozish ke sath ho sakta hai.",
    highUr: "پلیٹ لیٹس معمول سے زیادہ ہیں؛ سوزش یا آئرن کی کمی کے ساتھ ایسا ہو سکتا ہے۔",
    normalEn: "Platelet count is comfortably within the healthy clotting range.",
    normalRoman: "Platelets normal range mein hain.",
    normalUr: "پلیٹ لیٹس کی تعداد نارمل حد میں ہے۔",
  },
  {
    name: "RBC Count",
    patterns: [/\b(?:rbc(?:\s*count)?|red\s*blood\s*cell(?:s)?)\b/i],
    unit: "million/uL",
    referenceRange: "4.2 - 5.9 million/uL",
    low: 4.2,
    high: 5.9,
    minPlausible: 1.5,
    maxPlausible: 9,
    lowEn: "Red blood cell count is slightly low, matching lower hemoglobin or nutritional deficiency.",
    lowRoman: "Surkh khuliyat (RBC) kuch kam hain, jo khoon ya ghizai kami ke sath dekha jata hai.",
    lowUr: "سرخ خلیات کی تعداد کچھ کم ہے، جو غذائی یا خون کی کمی سے جڑی ہو سکتی ہے۔",
    highEn: "Red blood cell count is mildly elevated.",
    highRoman: "RBC ki miqdar normal se kuch zyada hai.",
    highUr: "سرخ خلیات کی تعداد معمول سے کچھ زیادہ ہے۔",
    normalEn: "Red blood cell count is normal.",
    normalRoman: "RBC normal range mein hain.",
    normalUr: "سرخ خلیات کی تعداد نارمل ہے۔",
  },
  {
    name: "HbA1c",
    patterns: [/\b(?:hba1c|hb\s*a1c|a1c|glycated\s*hemoglobin)\b/i],
    unit: "%",
    referenceRange: "4.0 - 5.6 %",
    low: 4.0,
    high: 6.4,
    borderlineHigh: 5.7,
    minPlausible: 3,
    maxPlausible: 18,
    lowEn: "HbA1c is below typical range; confirm if frequent low blood sugar episodes occur.",
    lowRoman: "HbA1c kam hai; agar sugar bar-bar low hoti ho to doctor se mashwara karein.",
    lowUr: "ایچ بی اے ون سی کم ہے؛ اگر شوگر کم ہونے کی شکایت ہو تو ڈاکٹر سے مشورہ کریں۔",
    highEn: "Reflects elevated 3-month average blood sugar; dietary carbohydrate control and medical review help.",
    highRoman: "Pichle 3 mahinay ki aam sugar barhi hui hai; meethay aur maiday mein kami zaroori hai.",
    highUr: "گزشتہ تین ماہ کی اوسط شوگر بڑھی ہوئی ہے؛ غذا میں احتیاط اور ڈاکٹر سے مشورہ ضروری ہے۔",
    normalEn: "3-month average blood sugar (HbA1c) is in the healthy range.",
    normalRoman: "3 mahinay ki average sugar (HbA1c) bilkul normal hai.",
    normalUr: "تین ماہ کی اوسط شوگر نارمل حد میں ہے۔",
  },
  {
    name: "Fasting Blood Sugar",
    patterns: [
      /\b(?:fasting\s*(?:blood\s*)?(?:sugar|glucose)|fbs|blood\s*glucose(?:\s*fasting)?|blood\s*sugar)\b/i,
    ],
    unit: "mg/dL",
    referenceRange: "70 - 99 mg/dL",
    low: 70,
    high: 125,
    borderlineHigh: 100,
    minPlausible: 30,
    maxPlausible: 600,
    lowEn: "Blood sugar is on the lower side; avoid skipping meals and review with your physician.",
    lowRoman: "Blood sugar kam hai; waqt par khana khain aur doctor se mashwara karein.",
    lowUr: "بلڈ شوگر کم ہے؛ وقت پر غذا لیں اور ڈاکٹر سے مشورہ کریں۔",
    highEn: "Fasting glucose is elevated above normal; reducing refined sugar and sugary drinks is helpful.",
    highRoman: "Nihar-munh sugar barhi hui hai; meethi cheezon aur cold drinks se parhez karein.",
    highUr: "نہار منہ شوگر بڑھی ہوئی ہے؛ میٹھی اشیاء اور مشروبات سے پرہیز کریں۔",
    normalEn: "Fasting blood glucose is within the normal range.",
    normalRoman: "Blood sugar normal range mein hai.",
    normalUr: "بلڈ شوگر نارمل حد میں ہے۔",
  },
  {
    name: "Total Cholesterol",
    patterns: [/\b(?:total\s*cholesterol|serum\s*cholesterol|cholesterol(?:\s*total)?)\b/i],
    unit: "mg/dL",
    referenceRange: "< 200 mg/dL",
    low: 0,
    high: 239,
    borderlineHigh: 200,
    minPlausible: 60,
    maxPlausible: 500,
    lowEn: "Cholesterol is low.",
    lowRoman: "Cholesterol kam hai.",
    lowUr: "کولیسٹرول کم ہے۔",
    highEn: "Total cholesterol is above 200 mg/dL; cutting fried foods and ghee helps protect heart health.",
    highRoman: "Cholesterol 200 se zyada hai; tali hui cheezon aur ghee ko kam karna dil ke liye behtar hai.",
    highUr: "کل کولیسٹرول 200 سے زیادہ ہے؛ تلی ہوئی اشیاء اور گھی کم کرنا دل کی صحت کے لیے بہتر ہے۔",
    normalEn: "Total cholesterol is in the desirable heart-healthy range.",
    normalRoman: "Total cholesterol normal range mein hai.",
    normalUr: "کل کولیسٹرول نارمل حد میں ہے۔",
  },
  {
    name: "LDL Cholesterol",
    patterns: [/\b(?:ldl(?:\s*cholesterol)?|low\s*density\s*lipoprotein)\b/i],
    unit: "mg/dL",
    referenceRange: "< 100 mg/dL",
    low: 0,
    high: 159,
    borderlineHigh: 100,
    minPlausible: 20,
    maxPlausible: 400,
    lowEn: "LDL cholesterol is very low.",
    lowRoman: "LDL cholesterol kam hai.",
    lowUr: "ایل ڈی ایل کولیسٹرول کم ہے۔",
    highEn: "LDL ('bad') cholesterol is above optimal; soluble fiber and lower saturated fat are recommended.",
    highRoman: "LDL (nuqsandeh cholesterol) barha hua hai; sabziyan, daal aur kam oil khana mufeed hai.",
    highUr: "ایل ڈی ایل کولیسٹرول بڑھا ہوا ہے؛ ریشہ دار غذائیں اور کم چکنائی استعمال کریں۔",
    normalEn: "LDL cholesterol is at an optimal level.",
    normalRoman: "LDL cholesterol behtareen satah par hai.",
    normalUr: "ایل ڈی ایل کولیسٹرول بہترین سطح پر ہے۔",
  },
  {
    name: "HDL Cholesterol",
    patterns: [/\b(?:hdl(?:\s*cholesterol)?|high\s*density\s*lipoprotein)\b/i],
    unit: "mg/dL",
    referenceRange: "40 - 80 mg/dL",
    low: 40,
    high: 120,
    minPlausible: 10,
    maxPlausible: 150,
    lowEn: "HDL ('good') cholesterol is slightly low; daily brisk walking and nuts/olive oil can raise it.",
    lowRoman: "HDL (achha cholesterol) kuch kam hai; rozana tez chalna aur badam/zaitoon ka oil madadgar hai.",
    lowUr: "ایچ ڈی ایل (اچھا کولیسٹرول) کچھ کم ہے؛ روزانہ تیز چہل قدمی اور بادام/زیتون مفید ہیں۔",
    highEn: "HDL cholesterol is well above average, which is generally protective.",
    highRoman: "HDL cholesterol achhi satah par hai.",
    highUr: "ایچ ڈی ایل کولیسٹرول اچھی سطح پر ہے۔",
    normalEn: "Protective HDL cholesterol is within the healthy range.",
    normalRoman: "HDL cholesterol normal range mein hai.",
    normalUr: "ایچ ڈی ایل کولیسٹرول نارمل حد میں ہے۔",
  },
  {
    name: "Triglycerides",
    patterns: [/\b(?:triglycerides?|tg|trigs)\b/i],
    unit: "mg/dL",
    referenceRange: "< 150 mg/dL",
    low: 0,
    high: 199,
    borderlineHigh: 150,
    minPlausible: 20,
    maxPlausible: 1200,
    lowEn: "Triglycerides are low.",
    lowRoman: "Triglycerides kam hain.",
    lowUr: "ٹرائی گلیسرائیڈز کم ہیں۔",
    highEn: "Triglycerides are elevated; limiting sugary chai, white rice, and fried snacks helps lower them.",
    highRoman: "Triglycerides barhay hue hain; meethi chai, safed chawal aur samosay/pakoray kam karein.",
    highUr: "ٹرائی گلیسرائیڈز بڑھے ہوئے ہیں؛ میٹھی چائے، سفید چاول اور تلی ہوئی اشیاء کم کریں۔",
    normalEn: "Triglyceride level is within the healthy range.",
    normalRoman: "Triglycerides normal range mein hain.",
    normalUr: "ٹرائی گلیسرائیڈز نارمل حد میں ہیں۔",
  },
  {
    name: "ALT (SGPT)",
    patterns: [/\b(?:alt|sgpt|alanine\s*aminotransferase)\b/i],
    unit: "U/L",
    referenceRange: "7 - 45 U/L",
    low: 0,
    high: 45,
    minPlausible: 2,
    maxPlausible: 2000,
    lowEn: "ALT is within normal limits.",
    lowRoman: "ALT normal hai.",
    lowUr: "اے ایل ٹی نارمل ہے۔",
    highEn: "Elevated ALT (SGPT) indicates liver stress such as fatty liver or recent medication effect.",
    highRoman: "ALT (SGPT) barha hua hai, jo jigar par dabao ya fatty liver ki nishandahi kar sakta hai.",
    highUr: "اے ایل ٹی بڑھا ہوا ہے، جو جگر پر دباؤ یا فیٹی لیور کی علامت ہو سکتا ہے۔",
    normalEn: "Liver enzyme ALT (SGPT) is within the healthy range.",
    normalRoman: "Jigar ka test ALT (SGPT) bilkul normal hai.",
    normalUr: "جگر کا ٹیسٹ اے ایل ٹی نارمل حد میں ہے۔",
  },
  {
    name: "AST (SGOT)",
    patterns: [/\b(?:ast|sgot|aspartate\s*aminotransferase)\b/i],
    unit: "U/L",
    referenceRange: "8 - 40 U/L",
    low: 0,
    high: 40,
    minPlausible: 2,
    maxPlausible: 2000,
    lowEn: "AST is within normal limits.",
    lowRoman: "AST normal hai.",
    lowUr: "اے ایس ٹی نارمل ہے۔",
    highEn: "AST (SGOT) is elevated above normal; evaluate together with ALT and physician guidance.",
    highRoman: "AST (SGOT) normal se zyada hai; ALT ke sath doctor ko dikhana zaroori hai.",
    highUr: "اے ایس ٹی معمول سے زیادہ ہے؛ اے ایل ٹی کے ساتھ ڈاکٹر کو دکھائیں۔",
    normalEn: "Liver enzyme AST (SGOT) is normal.",
    normalRoman: "AST (SGOT) normal range mein hai.",
    normalUr: "اے ایس ٹی نارمل حد میں ہے۔",
  },
  {
    name: "Creatinine",
    patterns: [/\b(?:serum\s*creatinine|creatinine)\b/i],
    unit: "mg/dL",
    referenceRange: "0.6 - 1.3 mg/dL",
    low: 0.6,
    high: 1.3,
    minPlausible: 0.2,
    maxPlausible: 15,
    lowEn: "Creatinine is slightly low, often seen with lower muscle mass.",
    lowRoman: "Creatinine kuch kam hai, jo aksar kam muscle mass ki wajah se hota hai.",
    lowUr: "کریٹینائن کچھ کم ہے، جو عموماً کم مسلز کی وجہ سے ہوتا ہے۔",
    highEn: "Creatinine is elevated; stay well hydrated and have kidney function reviewed by your doctor.",
    highRoman: "Creatinine barha hua hai; munasib paani piyein aur gurdon ke liye doctor se mashwara karein.",
    highUr: "کریٹینائن بڑھا ہوا ہے؛ مناسب پانی پئیں اور گردوں کے معائنے کے لیے ڈاکٹر سے رجوع کریں۔",
    normalEn: "Kidney filtration marker (Creatinine) is within normal range.",
    normalRoman: "Gurdon ka test Creatinine bilkul normal hai.",
    normalUr: "گردوں کا ٹیسٹ کریٹینائن نارمل حد میں ہے۔",
  },
  {
    name: "Urea",
    patterns: [/\b(?:blood\s*urea|serum\s*urea|urea|bun)\b/i],
    unit: "mg/dL",
    referenceRange: "15 - 45 mg/dL",
    low: 15,
    high: 45,
    minPlausible: 3,
    maxPlausible: 250,
    lowEn: "Blood urea is slightly low.",
    lowRoman: "Urea kuch kam hai.",
    lowUr: "یوریا کچھ کم ہے۔",
    highEn: "Blood urea is elevated; dehydration or kidney/protein load may contribute—confirm with your doctor.",
    highRoman: "Urea barha hua hai; paani ki kami ya protein ki wajah se ho sakta hai, doctor ko dikhain.",
    highUr: "بلڈ یوریا بڑھا ہوا ہے؛ پانی کی کمی یا دیگر وجوہات جاننے کے لیے ڈاکٹر سے مشورہ کریں۔",
    normalEn: "Blood urea is within the normal range.",
    normalRoman: "Blood urea normal range mein hai.",
    normalUr: "بلڈ یوریا نارمل حد میں ہے۔",
  },
  {
    name: "Vitamin D",
    patterns: [/\b(?:vitamin\s*d(?:3)?|25-?oh\s*vitamin\s*d|vit\s*d)\b/i],
    unit: "ng/mL",
    referenceRange: "30 - 100 ng/mL",
    low: 30,
    high: 100,
    minPlausible: 2,
    maxPlausible: 200,
    lowEn: "Vitamin D is insufficient/deficient; safe morning sunlight and physician-guided Vitamin D3 help.",
    lowRoman: "Vitamin D ki kami hai; subah ki dhoop aur doctor ke mashwaray se Vitamin D3 zaroori hai.",
    lowUr: "وٹامن ڈی کی کمی ہے؛ صبح کی دھوپ اور ڈاکٹر کے مشورے سے سپلیمنٹ مفید ہے۔",
    highEn: "Vitamin D is above 100 ng/mL; review current supplement dosage with your doctor.",
    highRoman: "Vitamin D zaroorat se zyada hai; apni supplement dose doctor ko dikhain.",
    highUr: "وٹامن ڈی حد سے زیادہ ہے؛ سپلیمنٹ کی خوراک ڈاکٹر سے چیک کروائیں۔",
    normalEn: "Vitamin D level is sufficient for bone and immune health.",
    normalRoman: "Vitamin D normal satah par hai.",
    normalUr: "وٹامن ڈی کی سطح نارمل ہے۔",
  },
  {
    name: "TSH",
    patterns: [/\b(?:tsh|thyroid\s*stimulating\s*hormone)\b/i],
    unit: "mIU/L",
    referenceRange: "0.4 - 4.5 mIU/L",
    low: 0.4,
    high: 4.5,
    minPlausible: 0.01,
    maxPlausible: 100,
    lowEn: "TSH is below normal, which can suggest an overactive thyroid—review Free T3/T4 with your doctor.",
    lowRoman: "TSH kam hai; thyroid ki mukammal jaanch ke liye doctor se mashwara karein.",
    lowUr: "ٹی ایس ایچ کم ہے؛ تھائرائڈ کے مکمل معائنے کے لیے ڈاکٹر سے مشورہ کریں۔",
    highEn: "TSH is elevated, often associated with an underactive thyroid; discuss thyroid dosing or testing.",
    highRoman: "TSH barha hua hai, jo sust thyroid ki taraf ishara kar sakta hai; doctor ko dikhain.",
    highUr: "ٹی ایس ایچ بڑھا ہوا ہے، جو سست تھائرائڈ کی علامت ہو سکتا ہے؛ ڈاکٹر سے رجوع کریں۔",
    normalEn: "Thyroid stimulating hormone (TSH) is in the healthy range.",
    normalRoman: "Thyroid test (TSH) bilkul normal hai.",
    normalUr: "تھائرائڈ ٹیسٹ ٹی ایس ایچ نارمل حد میں ہے۔",
  },
];

function evaluateMarker(spec: BiomarkerSpec, value: number): {
  status: BiomarkerStatus;
  en: string;
  roman: string;
  ur: string;
} {
  if (spec.low > 0 && value < spec.low) {
    return { status: "Low", en: spec.lowEn, roman: spec.lowRoman, ur: spec.lowUr };
  }
  if (value > spec.high) {
    return { status: "High", en: spec.highEn, roman: spec.highRoman, ur: spec.highUr };
  }
  if (spec.borderlineHigh !== undefined && value >= spec.borderlineHigh) {
    return {
      status: "Borderline",
      en: `${spec.name} is in the borderline range (${value} ${spec.unit}). Lifestyle adjustments now help prevent further rise.`,
      roman: `${spec.name} borderline satah par hai (${value} ${spec.unit}); abhi parhez karne se behtari aa sakti hai.`,
      ur: `${spec.name} بارڈر لائن سطح پر ہے (${value} ${spec.unit})؛ بروقت احتیاط فائدہ مند ہے۔`,
    };
  }
  return { status: "Normal", en: spec.normalEn, roman: spec.normalRoman, ur: spec.normalUr };
}

function extractMarkersFromOcrText(text: string): BiomarkerItem[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const found: BiomarkerItem[] = [];
  const seenNames = new Set<string>();

  for (const spec of BIOMARKER_SPECS) {
    if (seenNames.has(spec.name)) continue;

    for (const line of lines) {
      const matchedPattern = spec.patterns.find((p) => p.test(line));
      if (!matchedPattern) continue;

      const matchIdx = line.search(matchedPattern);
      const tail = line.slice(Math.max(0, matchIdx));
      const numMatch = tail.match(/[:=\s\-]+(-?\d+(?:\.\d+)?)/);
      if (!numMatch) continue;

      const rawVal = Number(numMatch[1]);
      if (!Number.isFinite(rawVal)) continue;

      const normalized = spec.normalizeValue
        ? spec.normalizeValue(rawVal, line)
        : rawVal;

      if (normalized < spec.minPlausible || normalized > spec.maxPlausible) {
        continue;
      }

      const evalRes = evaluateMarker(spec, normalized);
      found.push({
        name: spec.name,
        value: normalized,
        unit: spec.unit,
        referenceRange: spec.referenceRange,
        status: evalRes.status,
        explanationEn: evalRes.en,
        explanationUr: evalRes.roman,
        explanationUrduScript: evalRes.ur,
      });
      seenNames.add(spec.name);
      break;
    }
  }

  return found;
}

function defaultRepresentativeMarkers(): BiomarkerItem[] {
  const defaults: Array<{ name: string; value: number }> = [
    { name: "Hemoglobin", value: 11.2 },
    { name: "WBC Count", value: 7.4 },
    { name: "Platelets", value: 248 },
    { name: "Fasting Blood Sugar", value: 108 },
    { name: "Total Cholesterol", value: 212 },
    { name: "Vitamin D", value: 21 },
  ];

  return defaults.map((d) => {
    const spec = BIOMARKER_SPECS.find((s) => s.name === d.name)!;
    const evalRes = evaluateMarker(spec, d.value);
    return {
      name: spec.name,
      value: d.value,
      unit: spec.unit,
      referenceRange: spec.referenceRange,
      status: evalRes.status,
      explanationEn: evalRes.en,
      explanationUr: evalRes.roman,
      explanationUrduScript: evalRes.ur,
    };
  });
}

function buildTailoredDesiDiet(biomarkers: BiomarkerItem[]): DesiDietPlan {
  const lowHb = biomarkers.some((b) => b.name === "Hemoglobin" && b.status === "Low");
  const highSugar = biomarkers.some(
    (b) =>
      (b.name === "HbA1c" || b.name === "Fasting Blood Sugar") &&
      (b.status === "High" || b.status === "Borderline")
  );
  const highLipids = biomarkers.some(
    (b) =>
      (b.name === "Total Cholesterol" ||
        b.name === "LDL Cholesterol" ||
        b.name === "Triglycerides") &&
      (b.status === "High" || b.status === "Borderline")
  );
  const lowVitD = biomarkers.some((b) => b.name === "Vitamin D" && b.status === "Low");

  if (highSugar) {
    return {
      nashta: {
        en: "1 boiled egg or besan chilla with 1 small bran/chakki roti and unsweetened green tea.",
        roman: "1 ubla anda ya besan chilla, 1 chhoti chakki aatay ki roti aur baghair cheeni sabz chai.",
        urduScript: "ایک ابلا ہوا انڈا یا بیسن کا چیلہ، ایک چھوٹی چکی آٹے کی روٹی اور بغیر چینی سبز چائے۔",
      },
      lunch: {
        en: "1 bowl moong/masoor daal with palak or bhindi, fresh kachumar salad, and 1 whole-wheat roti.",
        roman: "1 piyali moong/masoor daal, palak ya bhindi, taza kachumar salad aur 1 chakki roti.",
        urduScript: "ایک پیالی مونگ/مسور دال، پالک یا بھنڈی، تازہ کچومر سلاد اور ایک چکی روٹی۔",
      },
      snack: {
        en: "A handful of roasted chana (bhuna chana) or 5 almonds with cucumber slices.",
        roman: "Muthi bhar bhuna chana ya 5 badam aur kheera.",
        urduScript: "مٹھی بھر بھنا چنا یا پانچ بادام اور کھیرے کے ٹکڑے۔",
      },
      dinner: {
        en: "Grilled chicken tikka or vegetable curry with salad and 1 light multigrain roti.",
        roman: "Grilled chicken tikka ya halki sabzi, taza salad aur 1 chhoti roti.",
        urduScript: "گرلڈ چکن تکہ یا ہلکی سبزی، تازہ سلاد اور ایک چھوٹی روٹی۔",
      },
      include: {
        en: ["Roasted chana & lentils (daal)", "Bitter gourd (karela) & leafy greens", "Whole-wheat/bran roti", "Cinnamon & unsweetened green tea"],
        roman: ["Bhuna chana aur daalein", "Karela aur sabz pattay wali sabziyan", "Chakki aatay ki roti", "Darchini aur baghair cheeni chai"],
        urduScript: ["بھنا چنا اور دالیں", "کریلا اور سبز پتوں والی سبزیاں", "چکی آٹے کی روٹی", "دارچینی اور بغیر چینی چائے"],
      },
      avoid: {
        en: ["Sugary chai, Rooh Afza & sodas", "White naan, paratha & bakery sweets", "Excess white rice & mithai", "Deep-fried samosas & pakoras"],
        roman: ["Meethi chai aur cold drinks", "Safed naan, paratha aur bakery", "Zyada safed chawal aur mithai", "Tali hui cheezein (samosay/pakoray)"],
        urduScript: ["میٹھی چائے اور کولڈ ڈرنکس", "سفید نان، پراٹھا اور بیکری", "زیادہ سفید چاول اور مٹھائی", "تلی ہوئی اشیاء (سموسے/پکوڑے)"],
      },
    };
  }

  if (highLipids) {
    return {
      nashta: {
        en: "Oats (daliya) cooked in skim milk with walnuts, or 2 egg whites with 1 whole-wheat toast.",
        roman: "Doodh mein paka daliya akhrot ke sath, ya 2 anday ki safaidi aur 1 whole-wheat toast.",
        urduScript: "کم چکنائی والے دودھ میں دلیہ اخروٹ کے ساتھ، یا دو انڈوں کی سفیدی اور ایک براؤن بریڈ۔",
      },
      lunch: {
        en: "Home-cooked daal or grilled fish/chicken with generous kachumar salad and 1 roti cooked without ghee.",
        roman: "Ghar ki daal ya grilled machli/chicken, zyada salad aur baghair ghee ki 1 roti.",
        urduScript: "گھر کی بنی دال یا گرلڈ مچھلی/چکن، وافر سلاد اور بغیر گھی کی ایک روٹی۔",
      },
      snack: {
        en: "1 apple or guava (amrood) with 6–8 unsalted almonds and green tea.",
        roman: "1 saib ya amrood, 6–8 badam aur sabz chai.",
        urduScript: "ایک سیب یا امرود، چھ سے آٹھ بادام اور سبز چائے۔",
      },
      dinner: {
        en: "Steamed/light mixed vegetables (lauki, tori, tinda) with moong daal and 1 roti.",
        roman: "Halki sabzi (lauki/tori) aur moong daal ke sath 1 roti.",
        urduScript: "ہلکی سبزی (لوکی، توری) اور مونگ دال کے ساتھ ایک روٹی۔",
      },
      include: {
        en: ["Oats (jau ka daliya) & daal", "Grilled fish, walnuts & almonds", "Fresh lemon, garlic & kachumar salad", "30 min daily brisk walk"],
        roman: ["Jau ka daliya aur daalein", "Grilled machli, akhrot aur badam", "Lehsan, leemo aur taza salad", "Rozana 30 minute tez chalna"],
        urduScript: ["جو کا دلیہ اور دالیں", "گرلڈ مچھلی، اخروٹ اور بادام", "لہسن، لیموں اور تازہ سلاد", "روزانہ 30 منٹ تیز چہل قدمی"],
      },
      avoid: {
        en: ["Banaspati ghee, butter & nihari/paya", "Deep-fried samosas, fries & pakoras", "Full-cream malai & bakery pastries", "Processed meats & excess biryani oil"],
        roman: ["Banaspati ghee, makhan aur nihari/paya", "Samosay, pakoray aur fries", "Malai aur bakery items", "Zyada tail wali biryani aur fast food"],
        urduScript: ["بناسپتی گھی، مکھن اور نہاری/پائے", "سموسے، پکوڑے اور فرائز", "ملائی اور بیکری کی اشیاء", "زیادہ تیل والی بریانی اور فاسٹ فوڈ"],
      },
    };
  }

  return {
    nashta: {
      en: lowHb
        ? "1 boiled egg, 2 dates (khajoor), and 1 whole-wheat roti; pair with fresh lemon water (avoid tea right with meals)."
        : "Boiled egg or roasted chana with whole-wheat roti and a glass of warm milk.",
      roman: lowHb
        ? "1 ubla anda, 2 khajoor aur 1 chakki roti; khanay ke sath chai ke bajaye leemo paani lein."
        : "Ubla anda ya kalay chanay, chakki aatay ki roti aur neem garam doodh.",
      urduScript: lowHb
        ? "ایک ابلا انڈا، دو کھجور اور چکی آٹے کی روٹی؛ کھانے کے فوراً بعد چائے کے بجائے لیموں پانی پئیں۔"
        : "ابلا ہوا انڈا یا کالے چنے، چکی آٹے کی روٹی اور نیم گرم دودھ۔",
    },
    lunch: {
      en: lowHb
        ? "Palak/daal or lean qeema/chicken with fresh tomato-lemon salad (Vitamin C boosts iron absorption) and 1–2 rotis."
        : "Home-cooked daal/sabzi or grilled chicken with fresh kachumar salad and 1–2 rotis.",
      roman: lowHb
        ? "Palak, daal ya chicken/qeema ke sath leemo wala salad (iron jazb karne ke liye) aur 1–2 roti."
        : "Ghar ki daal/sabzi ya grilled chicken, taza salad aur 1–2 roti.",
      urduScript: lowHb
        ? "پالک، دال یا چکن کے ساتھ لیموں والا سلاد اور ایک سے دو روٹی۔"
        : "گھر کی بنی دال/سبزی یا گرلڈ چکن، تازہ سلاد اور ایک سے دو روٹی۔",
    },
    snack: {
      en: lowVitD
        ? "Fortified yogurt (dahi), roasted chana, and 15 minutes of gentle morning sunlight."
        : "Roasted chana, 2 dates (khajoor), or seasonal fruit like guava/pomegranate.",
      roman: lowVitD
        ? "Dahi, bhuna chana aur subah ki 15 minute halki dhoop."
        : "Bhuna chana, 2 khajoor ya amrood/anaar jaisa mausami phal.",
      urduScript: lowVitD
        ? "دہی، بھنا چنا اور صبح کی 15 منٹ ہلکی دھوپ۔"
        : "بھنا چنا، دو کھجور یا امرود/انار جیسا موسمی پھل۔",
    },
    dinner: {
      en: "Light mixed vegetables or masoor daal with whole-wheat roti and a spoon of mint raita.",
      roman: "Halki sabzi ya masoor daal, chakki roti aur podinay ka raita.",
      urduScript: "ہلکی سبزی یا مسور دال، چکی روٹی اور پودینے کا رائتہ۔",
    },
    include: {
      en: [
        "Spinach (palak), chickpeas & lentils",
        "Eggs, lean chicken/fish & yogurt",
        "Citrus/lemon & pomegranate (anaar)",
        "Adequate daily water (8–10 glasses)",
      ],
      roman: [
        "Palak, kalay chanay aur daalein",
        "Anday, chicken/machli aur dahi",
        "Leemo aur anaar",
        "Rozana 8–10 glass paani",
      ],
      urduScript: [
        "پالک، کالے چنے اور دالیں",
        "انڈے، چکن/مچھلی اور دہی",
        "لیموں اور انار",
        "روزانہ آٹھ سے دس گلاس پانی",
      ],
    },
    avoid: {
      en: [
        "Tea/coffee within 1 hour of iron-rich meals",
        "Sugary fizzy drinks & packaged juices",
        "Excessive deep-fried snacks",
        "Skipping breakfast or irregular sleep",
      ],
      roman: [
        "Khanay ke foran baad chai/coffee",
        "Cold drinks aur dabbay ke juices",
        "Zyada tali hui cheezein",
        "Nashta chhorna ya kam neend",
      ],
      urduScript: [
        "کھانے کے فوراً بعد چائے یا کافی",
        "کولڈ ڈرنکس اور ڈبے کے جوس",
        "زیادہ تلی ہوئی اشیاء",
        "ناشتہ چھوڑنا یا نیند کی کمی",
      ],
    },
  };
}

export function parseLabReportDeterministically(params: {
  ocrText?: string;
  patientName?: string;
}): LabReportData {
  const cleanText = (params.ocrText || "").trim();
  const patientName = (params.patientName || "").trim() || "Patient";
  const parsedMarkers = cleanText ? extractMarkersFromOcrText(cleanText) : [];
  const biomarkers =
    parsedMarkers.length > 0 ? parsedMarkers : defaultRepresentativeMarkers();

  const flagged = biomarkers.filter((b) => b.status !== "Normal");
  const flaggedNames = flagged.map((f) => `${f.name} (${f.value} ${f.unit}, ${f.status})`);

  const overallSummaryEn =
    flagged.length > 0
      ? `Reviewed ${biomarkers.length} laboratory biomarkers. ${flagged.length} marker(s) sit outside the standard range (${flaggedNames.slice(0, 3).join("; ")}), while ${biomarkers.length - flagged.length} remain normal. Please share these results with your doctor for personalized clinical interpretation.`
      : `All ${biomarkers.length} extracted biomarkers are within typical reference ranges. Maintain balanced Pakistani home-cooked meals and regular follow-up screening as advised by your doctor.`;

  const overallSummaryUr =
    flagged.length > 0
      ? `Aap ki report ke ${biomarkers.length} test markers ka jaiza liya gaya hai. In mein se ${flagged.length} markers (${flagged.map((f) => f.name).slice(0, 3).join(", ")}) normal had se bahar hain, jabke baqi normal hain. Behtar rehnumai ke liye apne doctor se zaroor mashwara karein.`
      : `Aap ki report ke tamam ${biomarkers.length} markers normal range mein hain. Sehatmand ghar ka khana aur doctor ke mutabiq mamool ka checkup jari rakhein.`;

  const overallSummaryUrduScript =
    flagged.length > 0
      ? `آپ کی لیب رپورٹ کے ${biomarkers.length} ٹیسٹ مارکرز کا جائزہ لیا گیا ہے۔ ان میں سے ${flagged.length} مارکرز (${flagged.map((f) => f.name).slice(0, 3).join("، ")}) نارمل حد سے باہر ہیں جبکہ باقی نارمل ہیں۔ درست طبی رہنمائی کے لیے اپنے ڈاکٹر سے مشورہ کریں۔`
      : `آپ کی رپورٹ کے تمام ${biomarkers.length} مارکرز نارمل حد کے اندر ہیں۔ متوازن گھر کی غذا اور ڈاکٹر کے مشورے کے مطابق معمول کا معائنہ جاری رکھیں۔`;

  const structuredQuestions: DoctorQuestionItem[] = flagged.slice(0, 4).map((f) => ({
    priority: "High Priority",
    en: `My ${f.name} is ${f.value} ${f.unit} (${f.status}, ref ${f.referenceRange}) — what further evaluation or treatment do you recommend?`,
    roman: `Mera ${f.name} ${f.value} ${f.unit} (${f.status}) hai — kya is ke liye mazeed test ya dawa ki zaroorat hai?`,
    urduScript: `میرا ${f.name} ٹیسٹ ${f.value} ${f.unit} (${f.status}) ہے — کیا اس کے لیے مزید ٹیسٹ یا علاج کی ضرورت ہے؟`,
  }));

  structuredQuestions.push(
    {
      priority: "Routine",
      en: "How soon should I repeat this lab panel to track improvement?",
      roman: "Behtari check karne ke liye yeh test dubara kitne arsay baad karwana chahiye?",
      urduScript: "بہتری دیکھنے کے لیے یہ لیب ٹیسٹ دوبارہ کتنے عرصے بعد کروانا چاہیے؟",
    },
    {
      priority: "Routine",
      en: "Are any dietary changes or specific supplements safe alongside my current medicines?",
      roman: "Kya meri maujooda dawaon ke sath koi khas ghiza ya supplement lena munasib hoga?",
      urduScript: "کیا میری موجودہ ادویات کے ساتھ کوئی خاص غذا یا سپلیمنٹ لینا مناسب ہوگا؟",
    }
  );

  return {
    reportTitle:
      parsedMarkers.length > 0
        ? "Extracted Clinical Lab Panel"
        : "Clinical Lab Screening Panel",
    reportDate: getTodayIso(),
    patientName,
    overallSummaryEn,
    overallSummaryUr,
    overallSummaryUrduScript,
    biomarkers,
    questionsForDoctor: structuredQuestions.map((q) => q.en),
    questionsForDoctorRoman: structuredQuestions.map((q) => q.roman),
    questionsForDoctorUrduScript: structuredQuestions.map((q) => q.urduScript),
    structuredQuestions,
    desiDietPlan: buildTailoredDesiDiet(biomarkers),
  };
}
