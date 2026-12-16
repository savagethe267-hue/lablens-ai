"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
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
}

export default function BiomarkerTrendsChart({
  reports,
}: BiomarkerTrendsChartProps) {
  const biomarkerNames = useMemo(() => {
    const names = new Set<string>();
    for (const report of reports) {
      for (const marker of report.biomarkers) {
        if (marker.name && typeof marker.value === "number") {
          names.add(marker.name);
        }
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [reports]);

  const [selectedMarker, setSelectedMarker] = useState<string>("");

  const activeMarker =
    selectedMarker && biomarkerNames.includes(selectedMarker)
      ? selectedMarker
      : biomarkerNames[0] || "";

  const chartData = useMemo<TrendPoint[]>(() => {
    if (!activeMarker) return [];
    const points: TrendPoint[] = [];

    for (const report of reports) {
      const match = report.biomarkers.find(
        (b) => b.name.toLowerCase() === activeMarker.toLowerCase()
      );
      if (match && typeof match.value === "number") {
        points.push({
          date: report.reportDate,
          value: match.value,
          unit: match.unit,
          status: match.status,
          reportTitle: report.reportTitle,
        });
      }
    }

    return points.sort((a, b) => a.date.localeCompare(b.date));
  }, [reports, activeMarker]);

  const activeUnit = chartData[0]?.unit || "";

  if (biomarkerNames.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <TrendingUp className="mx-auto mb-2 h-8 w-8 text-teal-600/70" />
        <h3 className="text-base font-semibold text-slate-800">
          Biomarker Trend Chart
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Analyze and save at least one lab report to track Hemoglobin,
          Cholesterol, HbA1c, Platelets, or other biomarkers over time.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-teal-700">
            <TrendingUp className="h-5 w-5" />
            <h3 className="text-lg font-semibold text-slate-900">
              Biomarker Trend Over Time
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Select a biomarker from your saved reports to view longitudinal
            changes{activeUnit ? ` (${activeUnit})` : ""}.
          </p>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span className="shrink-0">Biomarker:</span>
          <select
            value={activeMarker}
            onChange={(e) => setSelectedMarker(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          >
            {biomarkerNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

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
              tick={{ fill: "#475569", fontSize: 12 }}
              stroke="#cbd5e1"
              width={52}
            />
            <Tooltip
              contentStyle={{
                borderRadius: "10px",
                borderColor: "#cbd5e1",
                fontSize: "12px",
              }}
              formatter={(val) => [`${val} ${activeUnit}`.trim(), activeMarker]}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke="#0f766e"
              strokeWidth={3}
              dot={{ r: 5, fill: "#0f766e", strokeWidth: 2, stroke: "#ffffff" }}
              activeDot={{ r: 7, fill: "#0d9488" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {chartData.length === 1 && (
        <p className="mt-3 text-xs text-slate-500">
          Showing 1 saved data point ({chartData[0].date}: {chartData[0].value}{" "}
          {activeUnit}). Save future reports containing{" "}
          <span className="font-medium text-slate-700">{activeMarker}</span> to
          see a multi-date trend line.
        </p>
      )}
    </div>
  );
}
