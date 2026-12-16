"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import type { LabReportData } from "@/types/report";

interface BiomarkerTrendsChartProps {
  reports: LabReportData[];
}

interface TrendPoint {
  date: string;
  value: number;
  unit: string;
  status: string;
  reportTitle: string;
  referenceRange: string;
}

interface NormalBand {
  min: number;
  max: number;
  label: string;
}

const QUICK_PILL_BIOMARKERS = [
  "Hemoglobin",
  "HbA1c",
  "Blood Sugar",
  "Vitamin D",
  "Cholesterol",
  "Platelets",
];

const DEFAULT_NORMAL_BANDS: Record<string, NormalBand> = {
  hemoglobin: { min: 12.0, max: 16.0, label: "12.0 – 16.0 g/dL" },
  hba1c: { min: 4.0, max: 5.6, label: "4.0 – 5.6 %" },
  "blood sugar": { min: 70, max: 100, label: "70 – 100 mg/dL" },
  "vitamin d": { min: 30, max: 100, label: "30 – 100 ng/mL" },
  cholesterol: { min: 100, max: 200, label: "< 200 mg/dL" },
  "total cholesterol": { min: 100, max: 200, label: "< 200 mg/dL" },
  platelets: { min: 150, max: 450, label: "150 – 450 10^3/uL" },
};

const SAMPLE_MULTI_REPORT_SERIES: Record<string, TrendPoint[]> = {
  Hemoglobin: [
    { date: "2026-08-10", value: 9.6, unit: "g/dL", status: "Low", reportTitle: "CBC Check (Aug)", referenceRange: "12.0 - 15.5 g/dL" },
    { date: "2026-09-22", value: 10.4, unit: "g/dL", status: "Low", reportTitle: "Follow-up CBC", referenceRange: "12.0 - 15.5 g/dL" },
    { date: "2026-11-05", value: 11.5, unit: "g/dL", status: "Borderline", reportTitle: "CBC Iron Check", referenceRange: "12.0 - 15.5 g/dL" },
    { date: "2026-12-12", value: 12.6, unit: "g/dL", status: "Normal", reportTitle: "CBC Latest", referenceRange: "12.0 - 15.5 g/dL" },
  ],
  HbA1c: [
    { date: "2026-05-14", value: 7.4, unit: "%", status: "High", reportTitle: "Diabetes Panel", referenceRange: "4.0 - 5.6 %" },
    { date: "2026-08-18", value: 6.8, unit: "%", status: "High", reportTitle: "3-Month Follow-up", referenceRange: "4.0 - 5.6 %" },
    { date: "2026-11-28", value: 6.1, unit: "%", status: "Borderline", reportTitle: "HbA1c Latest", referenceRange: "4.0 - 5.6 %" },
  ],
  "Blood Sugar": [
    { date: "2026-08-05", value: 146, unit: "mg/dL", status: "High", reportTitle: "Fasting Glucose", referenceRange: "70 - 100 mg/dL" },
    { date: "2026-10-12", value: 118, unit: "mg/dL", status: "Borderline", reportTitle: "Fasting Sugar", referenceRange: "70 - 100 mg/dL" },
    { date: "2026-12-08", value: 96, unit: "mg/dL", status: "Normal", reportTitle: "Fasting Sugar Latest", referenceRange: "70 - 100 mg/dL" },
  ],
  "Vitamin D": [
    { date: "2026-07-02", value: 14, unit: "ng/mL", status: "Low", reportTitle: "25-OH Vitamin D", referenceRange: "30 - 100 ng/mL" },
    { date: "2026-09-20", value: 24, unit: "ng/mL", status: "Borderline", reportTitle: "Vitamin D Recheck", referenceRange: "30 - 100 ng/mL" },
    { date: "2026-12-01", value: 36, unit: "ng/mL", status: "Normal", reportTitle: "Vitamin D Latest", referenceRange: "30 - 100 ng/mL" },
  ],
  Cholesterol: [
    { date: "2026-07-15", value: 248, unit: "mg/dL", status: "High", reportTitle: "Lipid Profile", referenceRange: "< 200 mg/dL" },
    { date: "2026-10-03", value: 222, unit: "mg/dL", status: "High", reportTitle: "Lipid Follow-up", referenceRange: "< 200 mg/dL" },
    { date: "2026-12-06", value: 192, unit: "mg/dL", status: "Normal", reportTitle: "Lipid Latest", referenceRange: "< 200 mg/dL" },
  ],
  Platelets: [
    { date: "2026-09-01", value: 172, unit: "10^3/uL", status: "Normal", reportTitle: "CBC Check", referenceRange: "150 - 450 10^3/uL" },
    { date: "2026-10-24", value: 215, unit: "10^3/uL", status: "Normal", reportTitle: "CBC Recheck", referenceRange: "150 - 450 10^3/uL" },
    { date: "2026-12-10", value: 248, unit: "10^3/uL", status: "Normal", reportTitle: "CBC Latest", referenceRange: "150 - 450 10^3/uL" },
  ],
};

function matchesBiomarker(candidateName: string, pillName: string): boolean {
  const c = candidateName.toLowerCase();
  const p = pillName.toLowerCase();
  if (c === p) return true;
  if (p === "cholesterol" && c.includes("total cholesterol")) return true;
  if (
    p === "blood sugar" &&
    (c.includes("glucose") || c.includes("blood sugar") || c.includes("fbs"))
  ) {
    return true;
  }
  if (p === "hemoglobin" && (c === "hb" || c.includes("hemoglobin"))) return true;
  if (p === "vitamin d" && c.includes("vitamin d")) return true;
  return c.includes(p);
}

function parseReferenceBand(
  referenceRange: string,
  biomarkerName: string
): NormalBand | null {
  const rangeMatch = referenceRange.match(
    /(\d+(?:\.\d+)?)\s*[-–to]+\s*(\d+(?:\.\d+)?)/i
  );
  if (rangeMatch) {
    const min = Number(rangeMatch[1]);
    const max = Number(rangeMatch[2]);
    if (Number.isFinite(min) && Number.isFinite(max) && max > min) {
      return { min, max, label: referenceRange };
    }
  }

  const ltMatch = referenceRange.match(/<\s*(\d+(?:\.\d+)?)/);
  if (ltMatch) {
    const max = Number(ltMatch[1]);
    if (Number.isFinite(max) && max > 0) {
      return { min: 0, max, label: referenceRange };
    }
  }

  const lowerName = biomarkerName.toLowerCase();
  for (const [k, band] of Object.entries(DEFAULT_NORMAL_BANDS)) {
    if (lowerName.includes(k)) return band;
  }
  return null;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TrendPoint }>;
}

function TrendTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  const badgeColor =
    pt.status === "Normal"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : pt.status === "Borderline"
      ? "bg-amber-50 text-amber-800 border-amber-300"
      : "bg-rose-50 text-rose-700 border-rose-300";

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="flex items-center justify-between gap-3">
        <span className="font-bold text-slate-900">{pt.date}</span>
        <span className={`rounded-full border px-2 py-0.5 font-semibold ${badgeColor}`}>
          {pt.status}
        </span>
      </div>
      <p className="mt-1.5 text-base font-bold text-teal-800">
        {pt.value} {pt.unit}
      </p>
      <p className="mt-0.5 text-slate-500">{pt.reportTitle}</p>
      {pt.referenceRange && (
        <p className="mt-0.5 text-[11px] text-slate-400">
          Ref: {pt.referenceRange}
        </p>
      )}
    </div>
  );
}

export default function BiomarkerTrendsChart({
  reports,
}: BiomarkerTrendsChartProps) {
  const discoveredMarkers = useMemo(() => {
    const set = new Set<string>(QUICK_PILL_BIOMARKERS);
    for (const report of reports) {
      for (const marker of report.biomarkers) {
        if (!marker.name || typeof marker.value !== "number") continue;
        const alreadyQuick = QUICK_PILL_BIOMARKERS.some((pill) =>
          matchesBiomarker(marker.name, pill)
        );
        if (!alreadyQuick) set.add(marker.name);
      }
    }
    return Array.from(set);
  }, [reports]);

  const [selectedMarker, setSelectedMarker] = useState<string>("Hemoglobin");
  const [previewSampleTrend, setPreviewSampleTrend] = useState(false);

  const activeMarker = discoveredMarkers.includes(selectedMarker)
    ? selectedMarker
    : discoveredMarkers[0] || "Hemoglobin";

  const savedPoints = useMemo<TrendPoint[]>(() => {
    const points: TrendPoint[] = [];
    for (const report of reports) {
      const match = report.biomarkers.find((b) =>
        matchesBiomarker(b.name, activeMarker)
      );
      if (match && typeof match.value === "number") {
        points.push({
          date: report.reportDate,
          value: match.value,
          unit: match.unit,
          status: match.status,
          reportTitle: report.reportTitle,
          referenceRange: match.referenceRange,
        });
      }
    }
    return points.sort((a, b) => a.date.localeCompare(b.date));
  }, [reports, activeMarker]);

  const demoSeriesForMarker = useMemo(() => {
    if (SAMPLE_MULTI_REPORT_SERIES[activeMarker]) {
      return SAMPLE_MULTI_REPORT_SERIES[activeMarker];
    }
    return SAMPLE_MULTI_REPORT_SERIES.Hemoglobin;
  }, [activeMarker]);

  const useDemoSeries = previewSampleTrend && savedPoints.length < 2;
  const chartData = useDemoSeries ? demoSeriesForMarker : savedPoints;

  const activeUnit = chartData[0]?.unit || "";
  const normalBand = useMemo(
    () =>
      parseReferenceBand(
        chartData[0]?.referenceRange || "",
        activeMarker
      ),
    [chartData, activeMarker]
  );

  // Delta calculation between latest 2 measurements
  const deltaInfo = useMemo(() => {
    if (chartData.length < 2) return null;
    const prev = chartData[chartData.length - 2].value;
    const latest = chartData[chartData.length - 1].value;
    const diff = Number((latest - prev).toFixed(2));
    if (diff === 0) {
      return { text: `0 ${activeUnit} unchanged`, improved: true, direction: "up" as const };
    }

    const latestStatus = chartData[chartData.length - 1].status;
    const sign = diff > 0 ? "+" : "";
    const arrow = diff > 0 ? "▲" : "▼";
    let label = "changed";
    let improved = latestStatus === "Normal";

    if (normalBand) {
      const mid = (normalBand.min + normalBand.max) / 2;
      improved = Math.abs(latest - mid) <= Math.abs(prev - mid);
      label = improved ? "improved" : diff > 0 ? "increased" : "reduced";
    } else {
      label = diff > 0 ? "increased" : "reduced";
    }

    return {
      text: `${arrow} ${sign}${diff} ${activeUnit} ${label}`.trim(),
      improved,
      direction: diff > 0 ? ("up" as const) : ("down" as const),
    };
  }, [chartData, activeUnit, normalBand]);

  const yDomain = useMemo<[number, number]>(() => {
    const nums = chartData.map((d) => d.value);
    if (normalBand) {
      nums.push(normalBand.min, normalBand.max);
    }
    if (nums.length === 0) return [0, 100];
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const pad = Math.max((max - min) * 0.18, 1);
    return [
      Number(Math.max(0, min - pad).toFixed(1)),
      Number((max + pad).toFixed(1)),
    ];
  }, [chartData, normalBand]);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <TrendingUp className="h-5 w-5 text-teal-700" />
            <h3 className="text-lg font-bold text-slate-900">
              Clinical Biomarker Trend Analytics
            </h3>
            {deltaInfo && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                  deltaInfo.improved
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {deltaInfo.direction === "up" ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {deltaInfo.text}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Shaded emerald zone indicates normal reference interval
            {normalBand ? ` (${normalBand.label})` : ""}.
          </p>
        </div>

        {savedPoints.length < 2 && (
          <button
            type="button"
            onClick={() => setPreviewSampleTrend((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              previewSampleTrend
                ? "border-teal-700 bg-teal-700 text-white"
                : "border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {previewSampleTrend
              ? "Hide Sample Trend Preview"
              : "Preview Sample Multi-Report Trend"}
          </button>
        )}
      </div>

      {/* Biomarker Quick Filter Pills */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {discoveredMarkers.map((marker) => {
          const active = marker === activeMarker;
          return (
            <button
              key={marker}
              type="button"
              onClick={() => setSelectedMarker(marker)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "border-teal-700 bg-teal-700 text-white shadow-2xs"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-400 hover:bg-teal-50/40"
              }`}
            >
              {marker}
            </button>
          );
        })}
      </div>

      {chartData.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No saved readings found for <strong>{activeMarker}</strong> yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Upload a report containing {activeMarker}, or tap{" "}
            <strong>Preview Sample Multi-Report Trend</strong> above to inspect
            how the longitudinal chart and normal range band work.
          </p>
        </div>
      ) : (
        <div className="mt-5">
          {useDemoSeries && (
            <p className="mb-2 text-xs font-semibold text-teal-700">
              Previewing sample multi-report progression for {activeMarker}:
            </p>
          )}
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chartData}
                margin={{ top: 10, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#475569", fontSize: 12 }}
                  stroke="#cbd5e1"
                />
                <YAxis
                  domain={yDomain}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  stroke="#cbd5e1"
                  width={54}
                />
                {normalBand && (
                  <ReferenceArea
                    y1={normalBand.min}
                    y2={normalBand.max}
                    fill="#10b981"
                    fillOpacity={0.14}
                    stroke="#10b981"
                    strokeOpacity={0.35}
                  />
                )}
                <Tooltip content={<TrendTooltip />} />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#0f766e"
                  strokeWidth={3}
                  dot={{
                    r: 5,
                    fill: "#0f766e",
                    strokeWidth: 2,
                    stroke: "#ffffff",
                  }}
                  activeDot={{ r: 7, fill: "#0d9488" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {chartData.length === 1 && (
            <p className="mt-2 text-xs text-slate-500">
              Showing 1 saved data point ({chartData[0].date}: {chartData[0].value}{" "}
              {activeUnit}). Click{" "}
              <strong>Preview Sample Multi-Report Trend</strong> to preview a
              multi-month progression.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
