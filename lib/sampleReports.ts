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
    badge: "Hematology • Low Hb & Borderline MCV",
    report: {
      reportTitle: "Complete Blood Count (CBC)",
      reportDate: "2026-11-18",
      patientName: "Ayesha Khan (Sample)",
      overallSummaryEn:
        "White blood cells and platelets are within expected limits, while Hemoglobin is low and MCV is mildly low/borderline. Discussing iron studies (ferritin) or dietary support with your physician can clarify the underlying cause.",
      overallSummaryUr:
        "White blood cells aur platelets normal had mein hain, jabke Hemoglobin kam aur MCV thoda kam (borderline) hai. Is ki asal wajah samajhne ke liye doctor se iron/ferritin test ke baray mein mashwara karein.",
      overallSummaryUrduScript:
        "سفید خلیات اور پلیٹ لیٹس نارمل حدود میں ہیں، جبکہ ہیموگلوبن کم اور ایم سی وی (MCV) قدرے کم ہے۔ اس کی وجہ جاننے کے لیے اپنے ڈاکٹر سے آئرن یا فیریٹین ٹیسٹ کے بارے میں مشورہ کریں۔",
      biomarkers: [
        {
          name: "Hemoglobin",
          value: 10.2,
          unit: "g/dL",
          referenceRange: "12.0 - 15.5 g/dL",
          status: "Low",
          explanationEn:
            "Hemoglobin carries oxygen from your lungs throughout your body. A lower reading can contribute to tiredness or lightheadedness.",
          explanationUr:
            "Hemoglobin phephron se poore jism mein oxygen pohanchata hai. Is ki kami se thakawat ya chakkar mehsoos ho sakte hain.",
          explanationUrduScript:
            "ہیموگلوبن پھیپھڑوں سے پورے جسم میں آکسیجن پہنچاتا ہے۔ اس کی کمی سے تھکاوٹ یا چکر محسوس ہو سکتے ہیں۔",
        },
        {
          name: "MCV (Mean Corpuscular Volume)",
          value: 78.2,
          unit: "fL",
          referenceRange: "80.0 - 100.0 fL",
          status: "Borderline",
          explanationEn:
            "MCV reflects average red blood cell size. A borderline lower reading alongside low hemoglobin often accompanies reduced iron stores.",
          explanationUr:
            "MCV red blood cells ka size batata hai. Halka sa kam size aur kam hemoglobin aksar iron ki kami ki taraf ishara karta hai.",
          explanationUrduScript:
            "ایم سی وی خون کے سرخ خلیات کا اوسط سائز بتاتا ہے۔ قدرے کم سائز اور کم ہیموگلوبن اکثر آئرن کی کمی کے ساتھ دیکھا جاتا ہے۔",
        },
        {
          name: "WBC Count",
          value: 6.8,
          unit: "10^3/uL",
          referenceRange: "4.0 - 11.0 10^3/uL",
          status: "Normal",
          explanationEn:
            "White blood cells defend against infections. Your count sits comfortably inside the normal range.",
          explanationUr:
            "White blood cells jism ko infection se bachate hain. Aap ka count bilkul normal hai.",
          explanationUrduScript:
            "سفید خلیات جسم کو انفیکشن سے بچاتے ہیں۔ آپ کی یہ مقدار بالکل نارمل حد کے اندر ہے۔",
        },
        {
          name: "Platelets",
          value: 245,
          unit: "10^3/uL",
          referenceRange: "150 - 450 10^3/uL",
          status: "Normal",
          explanationEn:
            "Platelets support healthy blood clotting. Your platelet level is completely normal.",
          explanationUr:
            "Platelets chot lagne par khoon jamne mein madad karte hain. Yeh value bilkul theek hai.",
          explanationUrduScript:
            "پلیٹ لیٹس زخم لگنے پر خون جمنے میں مدد کرتے ہیں۔ آپ کے پلیٹ لیٹس کی تعداد بالکل درست ہے۔",
        },
      ],
      questionsForDoctor: [
        "Since Hemoglobin (10.2 g/dL) is low and MCV is borderline (78.2 fL), should we check Serum Ferritin or Vitamin B12?",
        "Could my fatigue or shortness of breath on stairs be linked to low hemoglobin?",
        "What iron-rich foods or safe supplements do you recommend, and how should I time them away from tea/chai?",
        "When should I repeat a CBC to track recovery?",
      ],
      questionsForDoctorRoman: [
        "Hemoglobin (10.2 g/dL) kam aur MCV (78.2 fL) borderline hone par kya Serum Ferritin ya Vitamin B12 check karwana chahiye?",
        "Kya meri thakawat ya saans phoolna is hemoglobin ki kami ki wajah se hai?",
        "Iron barhane ke liye kaun si ghiza ya supplement munasib rahega, aur chai se kitna waqfa rakhna chahiye?",
        "Behtari dekhne ke liye CBC dobara kab karwana chahiye?",
      ],
      questionsForDoctorUrduScript: [
        "ہیموگلوبن (10.2 g/dL) کم اور ایم سی وی (78.2 fL) بارڈر لائن ہونے پر کیا سیرم فیریٹین یا وٹامن بی 12 ٹیسٹ کرانا چاہیے؟",
        "کیا میری تھکاوٹ یا سیڑھیاں چڑھتے وقت سانس پھولنا کم ہیموگلوبن کی وجہ سے ہو سکتا ہے؟",
        "آئرن بہتر کرنے کے لیے کون سی غذائیں یا سپلیمنٹ محفوظ رہیں گے، اور چائے کے ساتھ وقفہ کیسے رکھیں؟",
        "بہتری چیک کرنے کے لیے دوبارہ سی بی سی (CBC) کب کرانا چاہیے؟",
      ],
      wellnessTips: {
        en: [
          "Pair iron-rich Pakistani staples like palak (spinach), kale chane (black chickpeas), dates (khajoor), and lentils with vitamin C (lemon juice) to help absorption — discuss supplements with your doctor.",
          "Avoid drinking black tea or doodh patti chai within 1 hour before or after iron-rich meals, as tannins reduce iron absorption.",
          "Include short morning sunlight (15–20 mins) and steady hydration throughout the day to support energy.",
        ],
        roman: [
          "Iron se bharpoor desi khane jese palak, kalay chanay, khajoor aur masoor ki daal mein thoda sa leemo (Vitamin C) shamil karein taa ke iron behtar jazb ho — dawaiyon ke liye doctor se mashwara karein.",
          "Khane ke foran baad ya pehle 1 ghantay tak chai (doodh patti/green tea) na piyen, kyunke chai jism mein iron jazb hone se rokti hai.",
          "Subah ki halki dhoop aur din bhar munasib pani peenay ki aadat banayein.",
        ],
        urduScript: [
          "آئرن سے بھرپور پاکستانی غذائیں جیسے پالک، کالے چنے، کھجور اور دالوں کے ساتھ لیموں (وٹامن سی) استعمال کریں تاکہ آئرن بہتر جذب ہو سکے۔",
          "کھانے کے فوراً بعد یا ایک گھنٹے کے اندر چائے یا دودھ پتی نہ پئیں کیونکہ چائے آئرن کے جذب ہونے میں رکاوٹ ڈالتی ہے۔",
          "صبح کی ہلکی دھوپ (15 سے 20 منٹ) اور دن بھر مناسب پانی پینے کا معمول بنائیں۔",
        ],
      },
      isSample: true,
    },
  },
  {
    id: "lipid-high-chol",
    label: "Lipid Profile with High Cholesterol",
    badge: "Cardio • Elevated LDL & Triglycerides",
    report: {
      reportTitle: "Fasting Lipid Profile",
      reportDate: "2026-12-02",
      patientName: "Tariq Mahmood (Sample)",
      overallSummaryEn:
        "Total Cholesterol, LDL, and Triglycerides are elevated above standard targets, while HDL is borderline low. Sharing this fasting panel with your doctor helps plan safe heart-healthy nutrition and follow-up timing.",
      overallSummaryUr:
        "Total Cholesterol, LDL aur Triglycerides normal had se zyada hain, jabke HDL thoda kam (borderline) hai. Is report par doctor se parhez, warzish aur follow-up ke baray mein zaroor baat karein.",
      overallSummaryUrduScript:
        "ٹوٹل کولیسٹرول، ایل ڈی ایل (LDL) اور ٹرائی گلیسرائیڈز مقررہ حد سے زیادہ ہیں، جبکہ ایچ ڈی ایل (HDL) قدرے کم ہے۔ اس رپورٹ پر اپنے ڈاکٹر سے غذا، ورزش اور علاج کے بارے میں مشورہ ضرور کریں۔",
      biomarkers: [
        {
          name: "Total Cholesterol",
          value: 248,
          unit: "mg/dL",
          referenceRange: "< 200 mg/dL",
          status: "High",
          explanationEn:
            "Total cholesterol sums all cholesterol circulating in blood. Levels above 200 mg/dL merit a preventive heart-health review.",
          explanationUr:
            "Total cholesterol khoon mein kul chiknai ki miqdar batata hai. 200 mg/dL se zyada honay par doctor se mashwara zaroori hai.",
          explanationUrduScript:
            "ٹوٹل کولیسٹرول خون میں موجود کل کولیسٹرول کو ظاہر کرتا ہے۔ 200 mg/dL سے زیادہ ہونے پر ڈاکٹر سے مشورہ ضروری ہے۔",
        },
        {
          name: "LDL Cholesterol",
          value: 168,
          unit: "mg/dL",
          referenceRange: "< 100 mg/dL",
          status: "High",
          explanationEn:
            "LDL cholesterol can gradually deposit along blood vessel walls. Managing saturated fats and following doctor guidance lowers long-term risk.",
          explanationUr:
            "LDL khoon ki naliyon mein jama ho sakta hai. Ghee, tali hui cheezon se parhez aur doctor ke mashwaray se isay kam kiya ja sakta hai.",
          explanationUrduScript:
            "ایل ڈی ایل خون کی شریانوں میں جمع ہو سکتا ہے۔ گھی اور تلی ہوئی چیزوں سے پرہیز اور ڈاکٹر کی ہدایت سے اسے کم کیا جا سکتا ہے۔",
        },
        {
          name: "Triglycerides",
          value: 235,
          unit: "mg/dL",
          referenceRange: "< 150 mg/dL",
          status: "High",
          explanationEn:
            "Triglycerides respond strongly to sugary tea/drinks, refined flour, and late heavy meals.",
          explanationUr:
            "Triglycerides meethi chai, cold drinks, maida aur raat ko der se bhari khana khane se barhtay hain.",
          explanationUrduScript:
            "ٹرائی گلیسرائیڈز میٹھی چائے، مشروبات، میدے اور رات دیر سے بھاری کھانا کھانے سے بڑھ سکتے ہیں۔",
        },
        {
          name: "HDL Cholesterol",
          value: 38,
          unit: "mg/dL",
          referenceRange: "> 40 mg/dL",
          status: "Borderline",
          explanationEn:
            "HDL helps clear excess fats from blood. Brisk walking 30 minutes daily and unsaturated fats help raise HDL.",
          explanationUr:
            "HDL faida-mand cholesterol hai jo chiknai saaf karta hai. Rozana 30 minute tez walk se yeh behtar ho sakta hai.",
          explanationUrduScript:
            "ایچ ڈی ایل فائدہ مند کولیسٹرول ہے جو اضافی چکنائی صاف کرتا ہے۔ روزانہ 30 منٹ تیز چہل قدمی سے یہ بہتر ہو سکتا ہے۔",
        },
      ],
      questionsForDoctor: [
        "Given my LDL of 168 mg/dL and Triglycerides of 235 mg/dL, what is my overall cardiovascular risk?",
        "Should I focus on 3 months of structured diet and brisk walking first, or do you advise lipid-lowering medication?",
        "Should we check HbA1c, fasting sugar, or thyroid function alongside elevated triglycerides?",
        "When should I repeat a fasting lipid profile?",
      ],
      questionsForDoctorRoman: [
        "LDL 168 aur Triglycerides 235 honay ke baad meri dil ki sehat ka khatra kitna hai?",
        "Kya pehle 3 mahinay parhez aur walk karni chahiye ya cholesterol ki dawai shuru karni hogi?",
        "Kya triglycerides barhne ke sath HbA1c ya sugar bhi check karwani chahiye?",
        "Dobara fasting lipid test kab karwana chahiye?",
      ],
      questionsForDoctorUrduScript: [
        "ایل ڈی ایل (168) اور ٹرائی گلیسرائیڈز (235) زیادہ ہونے کے پیش نظر دل کی صحت کا مجموعی خطرہ کتنا ہے؟",
        "کیا پہلے 3 ماہ غذا اور ورزش پر توجہ دینی چاہیے یا کولیسٹرول کی دوا شروع کرنا ضروری ہے؟",
        "کیا بڑھے ہوئے ٹرائی گلیسرائیڈز کے ساتھ شوگر (HbA1c) یا تھائیرائیڈ ٹیسٹ بھی کرانا چاہیے؟",
        "دوبارہ فاسٹنگ لپڈ پروفائل ٹیسٹ کب کرانا چاہیے؟",
      ],
      wellnessTips: {
        en: [
          "Cut down on deep-fried samosas/pakoras, banaspati ghee, and sugary chai; swap to grilled/steamed meals, whole-wheat roti, and plain water.",
          "Aim for a 30-minute brisk walk most days of the week (once cleared by your doctor) to support healthy HDL and triglyceride levels.",
          "Add fiber-rich foods such as ispaghol husk (if suitable), oats (jau), cucumbers, and mixed salads before main meals.",
        ],
        roman: [
          "Samose, pakoray, banaspati ghee aur meethi doodh patti chai kam karein; ghar ki chakki aatay ki roti, sabzi aur grill khana tarjeeh dein.",
          "Doctor ki ijazat se hafte mein kam az kam 5 din 30 minute tez chahal qadmi (brisk walk) karein.",
          "Khane se pehle kachumar salad, dalya (jau) ya munasib miqdar mein ispaghol shamil karein.",
        ],
        urduScript: [
          "سموسے، پکوڑے، بناسپتی گھی اور میٹھی چائے کم کریں؛ گھر کی گندم کی روٹی، سبزیاں اور کم تیل والا کھانا ترجیح دیں۔",
          "اپنے ڈاکٹر کے مشورے سے روزانہ یا ہفتے میں 5 دن کم از کم 30 منٹ تیز چہل قدمی کریں۔",
          "کھانے سے پہلے تازہ سلاد، جو کا دلیہ اور فائبر سے بھرپور غذائیں شامل کریں۔",
        ],
      },
      isSample: true,
    },
  },
];
