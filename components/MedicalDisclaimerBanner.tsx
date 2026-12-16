"use client";

import { ShieldAlert } from "lucide-react";
import { MEDICAL_DISCLAIMER } from "@/lib/constants";

interface MedicalDisclaimerBannerProps {
  compact?: boolean;
}

export default function MedicalDisclaimerBanner({
  compact = false,
}: MedicalDisclaimerBannerProps) {
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-xl border border-amber-300/80 bg-amber-50/90 text-amber-950 ${
        compact ? "px-3.5 py-2.5 text-xs" : "px-4 py-3 text-sm"
      }`}
    >
      <ShieldAlert
        className={`shrink-0 text-amber-700 ${
          compact ? "mt-0.5 h-4 w-4" : "mt-0.5 h-5 w-5"
        }`}
      />
      <p className="font-medium leading-relaxed">{MEDICAL_DISCLAIMER}</p>
    </div>
  );
}
