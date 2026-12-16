import type { LabReportData } from "@/types/report";

export interface SampleReportOption {
  id: string;
  label: string;
  badge: string;
  report: LabReportData;
}

export const SAMPLE_REPORTS: SampleReportOption[] = [
  {
    id: "cbc-low-hb",
    label: "CBC with Low Hemoglobin",
    badge: "Hematology • 2 Flags",
    report: {
      reportTitle: "Complete Blood Count (CBC)",
      reportDate: "2026-11-18",
      patientName: "Ayesha Khan (Sample)",
      overallSummaryEn:
        "Most blood counts including white cells and platelets are within expected limits, but Hemoglobin and MCV are mildly below the reference range. This pattern is commonly discussed with a doctor alongside iron studies or vitamin levels.",
      overallSummaryUr:
        "Aap ke zyadatar blood counts jese white blood cells aur platelets normal hain, lekin Hemoglobin aur MCV normal had se thode kam hain. Is baray mein apne doctor se iron ya vitamin tests ke baray mein mashwara karna mufeed rahega.",
      biomarkers: [
        {
          name: "Hemoglobin",
          value: 10.2,
          unit: "g/dL",
          referenceRange: "12.0 - 15.5 g/dL",
          status: "Low",
          explanationEn:
            "Hemoglobin carries oxygen from your lungs to the rest of your body. A mildly low value can contribute to fatigue or shortness of breath during exertion.",
          explanationUr:
            "Hemoglobin phephron se poore jism mein oxygen pohanchata hai. Is ki kami se thakawat ya kamzori mehsoos ho sakti hai.",
        },
        {
          name: "MCV (Mean Corpuscular Volume)",
          value: 74.5,
          unit: "fL",
          referenceRange: "80.0 - 100.0 fL",
          status: "Low",
          explanationEn:
            "MCV measures the average size of your red blood cells. Smaller red blood cells alongside low hemoglobin often prompt doctors to check iron reserves (ferritin).",
          explanationUr:
            "MCV red blood cells ka average size batata hai. Chhotay cells aur kam hemoglobin hone par doctor aksar iron ya ferritin check karwatay hain.",
        },
        {
          name: "WBC Count",
          value: 6.8,
          unit: "10^3/uL",
          referenceRange: "4.0 - 11.0 10^3/uL",
          status: "Normal",
          explanationEn:
            "White blood cells help your immune system fight infection. Your level sits comfortably in the middle of the normal range.",
          explanationUr:
            "White blood cells jism ko infection se bachate hain. Aap ka count bilkul normal had ke andar hai.",
        },
        {
          name: "Platelets",
          value: 245,
          unit: "10^3/uL",
          referenceRange: "150 - 450 10^3/uL",
          status: "Normal",
          explanationEn:
            "Platelets help blood clot properly after minor cuts or bruising. Your platelet count is completely normal.",
          explanationUr:
            "Platelets chot lagne par khoon jamne mein madad karte hain. Aap ke platelets bilkul theek hain.",
        },
        {
          name: "RBC Count",
          value: 4.35,
          unit: "10^6/uL",
          referenceRange: "3.80 - 5.20 10^6/uL",
          status: "Normal",
          explanationEn:
            "Red blood cell count reflects the total number of oxygen-carrying cells and is within the typical adult range.",
          explanationUr:
            "RBC count red blood cells ki tadad batata hai jo is report mein normal had ke mutabiq hai.",
        },
      ],
      questionsForDoctor: [
        "Since my Hemoglobin (10.2 g/dL) and MCV (74.5 fL) are both low, should we check serum Ferritin, Iron, or Vitamin B12?",
        "Could my fatigue or dizziness be linked to this mild drop in hemoglobin?",
        "What iron-rich foods or supplements (if needed) are safe for me, and how should I take them for better absorption?",
        "When should I repeat a CBC to make sure my hemoglobin is recovering?",
      ],
      isSample: true,
    },
  },
  {
    id: "lipid-high-chol",
    label: "Lipid Profile with High Cholesterol",
    badge: "Cardio • 3 Flags",
    report: {
      reportTitle: "Fasting Lipid Profile",
      reportDate: "2026-12-02",
      patientName: "Tariq Mahmood (Sample)",
      overallSummaryEn:
        "Total Cholesterol, LDL ('bad' cholesterol), and Triglycerides are elevated above standard targets, while protective HDL cholesterol is slightly low. Sharing this panel with your physician helps plan tailored lifestyle steps and follow-up timing.",
      overallSummaryUr:
        "Total Cholesterol, LDL (nuksan-deh cholesterol) aur Triglycerides normal had se zyada hain, jabke faida-mand HDL thoda kam hai. Is report par doctor se khurak, exercise aur ilaj ke baray mein baat karna zaroori hai.",
      biomarkers: [
        {
          name: "Total Cholesterol",
          value: 248,
          unit: "mg/dL",
          referenceRange: "< 200 mg/dL",
          status: "High",
          explanationEn:
            "Total cholesterol sums all cholesterol circulating in your blood. Values above 200 mg/dL warrant a preventive cardiovascular discussion with your doctor.",
          explanationUr:
            "Total cholesterol khoon mein maujood kul cholesterol ko zahir karta hai. 200 mg/dL se zyada honay par doctor se dil ki sehat ke baray mein mashwara zaroori hai.",
        },
        {
          name: "LDL Cholesterol",
          value: 168,
          unit: "mg/dL",
          referenceRange: "< 100 mg/dL",
          status: "High",
          explanationEn:
            "LDL carries cholesterol that can gradually build up inside artery walls. Lowering LDL through diet, exercise, or prescribed therapy protects blood vessels.",
          explanationUr:
            "LDL ko 'bad cholesterol' kaha jata hai kyunke yeh khoon ki naliyon mein jama ho sakta hai. Parhez aur warzish se isay kam karne mein madad milti hai.",
        },
        {
          name: "Triglycerides",
          value: 235,
          unit: "mg/dL",
          referenceRange: "< 150 mg/dL",
          status: "High",
          explanationEn:
            "Triglycerides are blood fats closely influenced by sugary drinks, refined carbohydrates, and meal timing before the blood draw.",
          explanationUr:
            "Triglycerides khoon ki chiknai hai jo meethi cheezon, chawal/maida aur ghair-fasting test se barh sakti hai.",
        },
        {
          name: "HDL Cholesterol",
          value: 36,
          unit: "mg/dL",
          referenceRange: "> 40 mg/dL",
          status: "Low",
          explanationEn:
            "HDL helps clear excess cholesterol from the bloodstream. Regular brisk walking and healthy fats (olive oil, nuts) often help nudge HDL upward.",
          explanationUr:
            "HDL 'good cholesterol' hai jo izafi chiknai ko saaf karta hai. Rozana tez chalna aur sehatmand oil isay behtar bana sakte hain.",
        },
      ],
      questionsForDoctor: [
        "Given my LDL of 168 mg/dL and Triglycerides of 235 mg/dL, what is my overall 10-year cardiovascular risk?",
        "Should I try targeted dietary changes and regular exercise for 3 months first, or do I need cholesterol-lowering medication?",
        "Should we also check my HbA1c, fasting glucose, or liver/thyroid function alongside elevated triglycerides?",
        "How soon should I repeat a fasting lipid profile to check my progress?",
      ],
      isSample: true,
    },
  },
];
