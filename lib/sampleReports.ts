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
        "White blood cells and platelets are within expected limits, while Hemoglobin (10.2 g/dL) is low and MCV (78.2 fL) is mildly borderline. Discussing iron stores (serum ferritin) and nutrition support with your physician can clarify the underlying cause.",
      overallSummaryUr:
        "White blood cells aur platelets normal had mein hain, jabke Hemoglobin (10.2 g/dL) kam aur MCV (78.2 fL) thoda kam (borderline) hai. Is ki asal wajah samajhne ke liye doctor se serum ferritin ya iron test par mashwara karein.",
      overallSummaryUrduScript:
        "سفید خلیات اور پلیٹ لیٹس نارمل حدود میں ہیں، جبکہ ہیموگلوبن (10.2 g/dL) کم اور ایم سی وی (78.2 fL) قدرے کم ہے۔ اس کی وجہ جاننے کے لیے اپنے ڈاکٹر سے آئرن یا فیریٹین ٹیسٹ کے بارے میں مشورہ کریں۔",
      biomarkers: [
        {
          name: "Hemoglobin",
          value: 10.2,
          unit: "g/dL",
          referenceRange: "12.0 - 15.5 g/dL",
          status: "Low",
          explanationEn:
            "Hemoglobin carries oxygen from your lungs throughout your body. A lower reading can cause tiredness or dizziness.",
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
            "MCV reflects average red blood cell size. A borderline lower reading alongside low hemoglobin often points to reduced iron stores.",
          explanationUr:
            "MCV red blood cells ka size batata hai. Halka sa kam size aur kam hemoglobin aksar iron ki kami ki taraf ishara karta hai.",
          explanationUrduScript:
            "ایم سی وی خون کے سرخ خلیات کا اوسط سائز بتاتا ہے۔ قدرے کم سائز اور کم ہیموگلوبن اکثر آئرن کی کمی کی نشاندہی کرتا ہے۔",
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
      structuredQuestions: [
        {
          priority: "High Priority",
          en: "My Hemoglobin is low at 10.2 g/dL and MCV is 78.2 fL — should we check Serum Ferritin, Iron, or Vitamin B12?",
          roman: "Mera Hemoglobin 10.2 g/dL low aur MCV 78.2 fL hai — kya mujhe Serum Ferritin, Iron ya Vitamin B12 test ki zaroorat hai?",
          urduScript: "میرا ہیموگلوبن 10.2 g/dL کم اور ایم سی وی 78.2 fL ہے — کیا مجھے سیرم فیریٹین، آئرن یا وٹامن بی 12 ٹیسٹ کی ضرورت ہے؟",
        },
        {
          priority: "High Priority",
          en: "Could my daily fatigue, cold hands, or shortness of breath be caused by this hemoglobin drop?",
          roman: "Kya meri rozana ki thakawat ya saans phoolna is hemoglobin ki kami ki wajah se ho sakta hai?",
          urduScript: "کیا میری روزانہ کی تھکاوٹ یا سانس پھولنا ہیموگلوبن کی اس کمی کی وجہ سے ہو سکتا ہے؟",
        },
        {
          priority: "High Priority",
          en: "Do I need an oral iron supplement right now, and for how many weeks should I take it?",
          roman: "Kya mujhe abhi iron supplement lena chahiye, aur kitne hafton tak jari rakhna hoga?",
          urduScript: "کیا مجھے اس وقت آئرن سپلیمنٹ لینا چاہیے، اور کتنے ہفتوں تک جاری رکھنا ہو گا؟",
        },
        {
          priority: "Routine",
          en: "How long should I wait between drinking chai and eating iron-rich meals or supplements?",
          roman: "Chai peenay aur iron wali ghiza ya goli khane ke darmiyan kitna waqfa rakhna chahiye?",
          urduScript: "چائے پینے اور آئرن والی غذا یا گولی کھانے کے درمیان کتنا وقفہ رکھنا چاہیے؟",
        },
        {
          priority: "Routine",
          en: "When should I repeat the CBC test to confirm my hemoglobin is improving?",
          roman: "Hemoglobin mein behtari check karne ke liye CBC test dobara kab karwana chahiye?",
          urduScript: "ہیموگلوبن میں بہتری دیکھنے کے لیے سی بی سی (CBC) ٹیسٹ دوبارہ کب کرانا چاہیے؟",
        },
      ],
      questionsForDoctor: [
        "My Hemoglobin is low at 10.2 g/dL and MCV is 78.2 fL — should we check Serum Ferritin, Iron, or Vitamin B12?",
        "Could my daily fatigue, cold hands, or shortness of breath be caused by this hemoglobin drop?",
        "Do I need an oral iron supplement right now, and for how many weeks should I take it?",
        "How long should I wait between drinking chai and eating iron-rich meals or supplements?",
        "When should I repeat the CBC test to confirm my hemoglobin is improving?",
      ],
      desiDietPlan: {
        nashta: {
          en: "1 boiled egg or kalay chanay (black chickpeas) with 1 whole-wheat chakki roti, plus 1 glass water (avoid chai right with breakfast).",
          roman: "1 ubla anda ya kalay chanay aur chakki aatay ki 1 roti; nashtay ke foran sath chai na piyen.",
          urduScript: "ایک ابلا ہوا انڈا یا کالے چنے اور چکی آٹے کی ایک روٹی؛ ناشتے کے فوراً ساتھ چائے نہ پئیں۔",
        },
        lunch: {
          en: "Palak/saag or masoor daal with grilled chicken or kaleji (occasionally, if cleared by doctor), lemon-dressed salad, and 1–2 rotis.",
          roman: "Palak/saag ya masoor daal, grilled chicken (ya doctor ke mashwaray se kabhi kaleji), leemo wala salad aur 1–2 roti.",
          urduScript: "پالک، ساگ یا مسور کی دال، گرلڈ چکن، لیموں والا تازہ سلاد اور ایک سے دو روٹی۔",
        },
        snack: {
          en: "Handful of bhuna chana, 2–3 dates (khajoor), and 5–6 soaked almonds; enjoy light chai separately 1+ hour after meals.",
          roman: "Mutthi bhar bhuna chana, 2–3 khajoor aur 5–6 bheege badam; chai khane se kam az kam 1 ghanta baad piyen.",
          urduScript: "مٹھی بھر بھنا چنا، دو سے تین کھجور اور پانچ سے چھ بھیگے بادام؛ چائے کھانے سے کم از کم ایک گھنٹہ بعد پئیں۔",
        },
        dinner: {
          en: "Moong daal khichdi or mixed green vegetables with whole-wheat roti and fresh mint chutney.",
          roman: "Moong daal ki khichdi ya hari sabzi aur chakki roti podinay ki chutney ke sath.",
          urduScript: "مونگ دال کی کھچڑی یا ہری سبزی اور چکی کی روٹی پودینے کی چٹنی کے ساتھ۔",
        },
        include: {
          en: [
            "Palak (spinach), methi, and chukandar (beetroot) with fresh lemon juice (Vitamin C boosts iron absorption)",
            "Kalay chanay, masoor/lobia daal, eggs, and lean poultry/fish",
            "2–3 dates (khajoor) and soaked kishmish (raisins) in moderation",
          ],
          roman: [
            "Palak, methi aur chukandar par taza leemo nichor kar khayein (Vitamin C iron jazb karne mein madad karta hai)",
            "Kalay chanay, masoor/lobia daal, anday aur chicken/machli",
            "Munasib miqdar mein 2–3 khajoor aur bheegi hui kishmish",
          ],
          urduScript: [
            "پالک، میتھی اور چقندر پر تازہ لیموں نچوڑ کر کھائیں (وٹامن سی آئرن جذب کرنے میں مدد دیتا ہے)",
            "کالے چنے، مسور یا لوبیا دال، انڈے اور چکن یا مچھلی",
            "اعتدال میں دو سے تین کھجور اور بھیگی ہوئی کشمش",
          ],
        },
        avoid: {
          en: [
            "Drinking black tea, doodh patti, or green tea within 1 hour of iron-rich meals",
            "Sugary cold drinks, bakery biscuits, and packaged chips replacing real meals",
            "Skipping breakfast or relying only on white-flour nan/paratha",
          ],
          roman: [
            "Khane ke 1 ghantay ke andar doodh patti chai ya sabz chai peena",
            "Cold drinks, bakery biscuits aur chips ko khane ki jagah lena",
            "Nashta chhorna ya sirf maiday ke naan/parathay par guzara karna",
          ],
          urduScript: [
            "کھانے کے ایک گھنٹے کے اندر دودھ پتی چائے یا سبز چائے پینا",
            "کولڈ ڈرنکس، بیکری بسکٹ اور پیکٹ کے چپس کھانا",
            "ناشتہ چھوڑنا یا صرف میدے کے نان اور پراٹھے پر انحصار کرنا",
          ],
        },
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
        "Total Cholesterol (248 mg/dL), LDL (168 mg/dL), and Triglycerides (235 mg/dL) are above target, while HDL (38 mg/dL) is borderline low. Sharing this fasting panel with your doctor helps plan safe heart-healthy nutrition and follow-up.",
      overallSummaryUr:
        "Total Cholesterol (248 mg/dL), LDL (168 mg/dL) aur Triglycerides (235 mg/dL) normal had se zyada hain, jabke HDL (38 mg/dL) thoda kam hai. Is report par doctor se parhez, walk aur ilaj par baat karein.",
      overallSummaryUrduScript:
        "ٹوٹل کولیسٹرول (248 mg/dL)، ایل ڈی ایل (168 mg/dL) اور ٹرائی گلیسرائیڈز (235 mg/dL) مقررہ حد سے زیادہ ہیں، جبکہ ایچ ڈی ایل (38 mg/dL) قدرے کم ہے۔ اس رپورٹ پر اپنے ڈاکٹر سے غذا، ورزش اور علاج کے بارے میں مشورہ کریں۔",
      biomarkers: [
        {
          name: "Total Cholesterol",
          value: 248,
          unit: "mg/dL",
          referenceRange: "< 200 mg/dL",
          status: "High",
          explanationEn:
            "Total cholesterol sums all cholesterol in your blood. Levels over 200 mg/dL deserve a preventive heart-health review.",
          explanationUr:
            "Total cholesterol khoon mein kul chiknai ki miqdar batata hai. 200 mg/dL se zyada honay par doctor se mashwara zaroori hai.",
          explanationUrduScript:
            "ٹوٹل کولیسٹرول خون میں موجود کل چکنائی کی مقدار بتاتا ہے۔ 200 mg/dL سے زیادہ ہونے پر ڈاکٹر سے مشورہ ضروری ہے۔",
        },
        {
          name: "LDL Cholesterol",
          value: 168,
          unit: "mg/dL",
          referenceRange: "< 100 mg/dL",
          status: "High",
          explanationEn:
            "LDL cholesterol can gradually deposit inside artery walls. Cutting fried saturated fats and following doctor advice protects your heart.",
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
            "Triglycerides spike quickly with sugary chai, mithai, refined rice/flour, and late-night heavy dinners.",
          explanationUr:
            "Triglycerides meethi chai, mithai, cold drinks aur raat ko der se bhari khana khane se barhtay hain.",
          explanationUrduScript:
            "ٹرائی گلیسرائیڈز میٹھی چائے، مٹھائی، مشروبات اور رات دیر سے بھاری کھانا کھانے سے بڑھ سکتے ہیں۔",
        },
        {
          name: "HDL Cholesterol",
          value: 38,
          unit: "mg/dL",
          referenceRange: "> 40 mg/dL",
          status: "Borderline",
          explanationEn:
            "HDL helps clear excess fats from blood. Daily 30-minute brisk walking and healthy nuts help raise HDL.",
          explanationUr:
            "HDL faida-mand cholesterol hai jo chiknai saaf karta hai. Rozana 30 minute tez walk se yeh behtar ho sakta hai.",
          explanationUrduScript:
            "ایچ ڈی ایل فائدہ مند کولیسٹرول ہے جو اضافی چکنائی صاف کرتا ہے۔ روزانہ 30 منٹ تیز چہل قدمی سے یہ بہتر ہو سکتا ہے۔",
        },
      ],
      structuredQuestions: [
        {
          priority: "High Priority",
          en: "With LDL at 168 mg/dL and Triglycerides at 235 mg/dL, what is my 10-year heart risk score?",
          roman: "Mera LDL 168 aur Triglycerides 235 mg/dL high hain — mere dil ki sehat ka risk kitna hai?",
          urduScript: "میرا ایل ڈی ایل (168) اور ٹرائی گلیسرائیڈز (235) زیادہ ہیں — دل کی صحت کا مجموعی خطرہ کتنا ہے؟",
        },
        {
          priority: "High Priority",
          en: "Can we try 3 months of strict Pakistani diet changes and brisk walking first, or do I need a statin?",
          roman: "Kya main pehle 3 mahinay sakht parhez aur walk kar sakta hoon, ya abhi cholesterol ki dawai shuru karni hogi?",
          urduScript: "کیا پہلے 3 ماہ پرہیز اور ورزش پر عمل کیا جا سکتا ہے، یا ابھی کولیسٹرول کی دوا شروع کرنا ضروری ہے؟",
        },
        {
          priority: "High Priority",
          en: "Since Triglycerides are 235 mg/dL, should we also check Fasting Blood Sugar and HbA1c?",
          roman: "Triglycerides 235 hone ki wajah se kya mujhe Fasting Sugar aur HbA1c bhi check karwana chahiye?",
          urduScript: "ٹرائی گلیسرائیڈز 235 ہونے کی وجہ سے کیا مجھے فاسٹنگ شوگر اور HbA1c بھی چیک کرانا چاہیے؟",
        },
        {
          priority: "Routine",
          en: "What daily cooking oil and fat limits do you recommend for home meals?",
          roman: "Ghar ke khanon mein rozana kitna aur kaun sa cooking oil istemal karna behtar hoga?",
          urduScript: "گھر کے کھانوں میں روزانہ کتنا اور کون سا کوکنگ آئل استعمال کرنا بہتر ہوگا؟",
        },
        {
          priority: "Routine",
          en: "When should I repeat a 12-hour fasting lipid profile?",
          roman: "Dobara 12 ghantay fasting ke sath lipid profile test kab karwana chahiye?",
          urduScript: "دوبارہ 12 گھنٹے فاسٹنگ کے ساتھ لپڈ پروفائل ٹیسٹ کب کرانا چاہیے؟",
        },
      ],
      questionsForDoctor: [
        "With LDL at 168 mg/dL and Triglycerides at 235 mg/dL, what is my 10-year heart risk score?",
        "Can we try 3 months of strict Pakistani diet changes and brisk walking first, or do I need a statin?",
        "Since Triglycerides are 235 mg/dL, should we also check Fasting Blood Sugar and HbA1c?",
        "What daily cooking oil and fat limits do you recommend for home meals?",
        "When should I repeat a 12-hour fasting lipid profile?",
      ],
      desiDietPlan: {
        nashta: {
          en: "Jau ka dalya (oats/barley porridge) cooked in water/skimmed milk OR egg-white omelette with 1 dry whole-wheat roti and sugar-free tea.",
          roman: "Jau ka dalya ya sirf anday ki safedi ka omelette, 1 sookhi chakki roti aur baghair cheeni ki chai.",
          urduScript: "جو کا دلیہ یا انڈے کی سفیدی کا آملیٹ، ایک خشک چکی کی روٹی اور بغیر چینی کی چائے۔",
        },
        lunch: {
          en: "1 bowl kachumar salad first, then daal or grilled fish/chicken with 1–2 whole-wheat rotis cooked with minimal oil.",
          roman: "Khane se pehle 1 pyala kachumar salad, phir kam oil wali daal ya grilled machli/chicken aur 1–2 roti.",
          urduScript: "کھانے سے پہلے ایک پیالہ تازہ سلاد، پھر کم تیل والی دال یا گرلڈ مچھلی/چکن اور ایک سے دو روٹی۔",
        },
        snack: {
          en: "4–5 walnuts (akhrot) or almonds + cucumber slices with green tea/sugar-free chai (skip biscuits & samosas).",
          roman: "4–5 akhrot ya badam, kheera aur sabz chai/baghair cheeni chai (biscuits aur samosay band karein).",
          urduScript: "چار سے پانچ اخروٹ یا بادام، کھیرا اور سبز یا بغیر چینی والی چائے (بسکٹ اور سموسے نہ کھائیں)۔",
        },
        dinner: {
          en: "Early light dinner before 8:30 PM: steamed/lauki/tori sabzi with moong daal and 1 roti, followed by a 15-min walk.",
          roman: "Raat 8:30 se pehle halka khana: lauki/tori ki sabzi ya moong daal aur 1 roti, phir 15 minute walk.",
          urduScript: "رات ساڑھے آٹھ بجے سے پہلے ہلکا کھانا: لوکی یا توری کی سبزی، مونگ دال اور ایک روٹی، اس کے بعد پندرہ منٹ چہل قدمی۔",
        },
        include: {
          en: [
            "Oats (jau), whole-wheat chakki atta, daal, and high-fiber vegetables (bhindi, lauki, tinda)",
            "Fatty/grilled fish, small portion of walnuts/almonds, and fresh lemon salad before meals",
            "30-minute brisk daily walk (as cleared by your physician)",
          ],
          roman: [
            "Jau ka dalya, chakki aata, daalein aur fiber wali sabziyan (bhindi, lauki, tinda)",
            "Grilled machli, thode akhrot/badam aur khane se pehle taza salad",
            "Doctor ki ijazat se rozana 30 minute tez chahal qadmi (brisk walk)",
          ],
          urduScript: [
            "جو کا دلیہ، چکی کا آٹا، دالیں اور فائبر والی سبزیاں (بھنڈی، لوکی، ٹنڈا)",
            "گرلڈ مچھلی، چند اخروٹ یا بادام اور کھانے سے پہلے تازہ سلاد",
            "ڈاکٹر کے مشورے سے روزانہ تیس منٹ تیز چہل قدمی",
          ],
        },
        avoid: {
          en: [
            "Banaspati ghee, butter parathas, nihari/paye, and fried samosas/pakoras",
            "Sugary doodh patti chai, mithai, cold drinks, and white rice/maida naan",
            "Late heavy dinners and packaged bakery rusks/cakes",
          ],
          roman: [
            "Banaspati ghee, makhan/paratha, nihari/paye aur samose/pakoray",
            "Meethi doodh patti chai, mithai, cold drinks aur maiday ke naan",
            "Raat ko der se bhari khana aur bakery ke cake/papay",
          ],
          urduScript: [
            "بناسپتی گھی، پراٹھے، نہاری/پائے اور تلے ہوئے سموسے/پکوڑے",
            "میٹھی دودھ پتی چائے، مٹھائی، کولڈ ڈرنکس اور میدے کے نان",
            "رات دیر سے بھاری کھانا اور بیکری کے کیک یا رس",
          ],
        },
      },
      isSample: true,
    },
  },
];
