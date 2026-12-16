# LabLens AI — Smart Lab Report Explainer (By Saim Arshad)

**LabLens AI** translates complex medical laboratory reports (CBC, Lipid Profile, Liver/Kidney Function, Thyroid, HbA1c) into calm, plain-language **English** and **Roman Urdu** summaries, highlights out-of-range biomarkers, prepares personalized **Questions for Your Doctor**, tracks biomarkers longitudinally with **Recharts**, and exports clean **Doctor-Visit PDFs**.

> **Medical Disclaimer:** LabLens AI provides plain-language educational explanations only and is **NOT medical advice**. Always consult a qualified doctor for diagnosis and treatment.

## Author
- **Developer:** Saim Arshad (`BY SAIM`)
- **GitHub:** [savagethe267-hue/lablens-ai](https://github.com/savagethe267-hue/lablens-ai)

## Tech Stack
- **Frontend:** Next.js App Router (TypeScript), Tailwind CSS v4, Recharts, Lucide React
- **Backend & Database:** Next.js Route Handlers (`maxDuration = 60`), MongoDB Atlas + Mongoose, Zod
- **AI Vision / PDF:** Google Gemini REST API (`gemini-3.5-flash-lite` primary with `gemini-2.5-flash` fallback via `'x-goog-api-key'` header)
- **Accessibility & Export:** Browser `window.speechSynthesis` (Read Aloud) & `jsPDF` Doctor-Visit Summary PDF

## Environment Variables
Create `.env.local` from `.env.example`:
- `MONGODB_URI=` (MongoDB connection string pointing to `lablens_ai`)
- `GEMINI_API_KEY=` (Google AI Studio / Gemini API key)

## Local Development
```bash
npm install
npm run dev
```
