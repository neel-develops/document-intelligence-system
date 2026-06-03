"use client";

import React, { useState, useMemo } from "react";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { BarChart3, LineChart as LineIcon, PieChart as PieIcon } from "lucide-react";

interface ChartsWrapperProps {
  columns: string[];
  rows: any[];
}

const COLORS = [
  "#6366f1", // indigo-500
  "#14b8a6", // teal-500
  "#3b82f6", // blue-500
  "#f59e0b", // amber-500
  "#ec4899", // pink-500
  "#8b5cf6", // violet-500
  "#10b981", // emerald-500
  "#ef4444", // red-500
];

export default function ChartsWrapper({ columns, rows }: ChartsWrapperProps) {
  const [chartType, setChartType] = useState<"bar" | "line" | "pie">("bar");

  // Determine label key and value key automatically
  const { labelKey, valueKey } = useMemo(() => {
    let lKey = "";
    let vKey = "";

    if (!columns || columns.length < 2 || !rows || rows.length === 0) {
      return { labelKey: lKey, valueKey: vKey };
    }

    // Look at first row to determine types
    const sample = rows[0];
    
    // Find numeric columns
    const numericCols: string[] = [];
    const textCols: string[] = [];

    columns.forEach((col) => {
      const val = sample[col];
      if (typeof val === "number") {
        numericCols.push(col);
      } else if (val !== null && val !== undefined) {
        textCols.push(col);
      }
    });

    if (numericCols.length > 0) {
      vKey = numericCols[0]; // first numeric column is the value
      if (textCols.length > 0) {
        lKey = textCols[0]; // first text/label column is the label
      } else {
        // Fallback: pick any other column
        lKey = columns.find((c) => c !== vKey) || columns[0];
      }
    } else {
      // Fallback: just use first and second column
      lKey = columns[0];
      vKey = columns[1];
    }

    return { labelKey: lKey, valueKey: vKey };
  }, [columns, rows]);

  if (!labelKey || !valueKey || !rows || rows.length === 0) {
    return null;
  }

  // Format data for Recharts (ensure numerical values are parsed correctly)
  const chartData = rows.map((row) => ({
    ...row,
    [valueKey]: typeof row[valueKey] === "number" ? row[valueKey] : parseFloat(row[valueKey]) || 0,
  }));

  const formatColumnName = (name: string) => {
    return name
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <div className="glass-panel rounded-2xl p-6 flex flex-col space-y-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-foreground">Visual Analytics</h4>
          <p className="text-xs text-muted">
            Plotting <span className="font-medium">{formatColumnName(valueKey)}</span> by{" "}
            <span className="font-medium">{formatColumnName(labelKey)}</span>
          </p>
        </div>

        {/* Chart type controls */}
        <div className="flex space-x-1 bg-accent/60 p-1.5 rounded-xl border border-card-border">
          <button
            onClick={() => setChartType("bar")}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              chartType === "bar" ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-accent text-muted hover:text-foreground"
            }`}
            title="Bar Chart"
          >
            <BarChart3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => setChartType("line")}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              chartType === "line" ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-accent text-muted hover:text-foreground"
            }`}
            title="Line Chart"
          >
            <LineIcon className="w-4 h-4" />
          </button>
          <button
            onClick={() => setChartType("pie")}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
              chartType === "pie" ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-accent text-muted hover:text-foreground"
            }`}
            title="Pie Chart"
          >
            <PieIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="h-64 w-full min-h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === "bar" ? (
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
              <XAxis 
                dataKey={labelKey} 
                stroke="var(--muted)" 
                fontSize={10} 
                tickLine={false}
              />
              <YAxis stroke="var(--muted)" fontSize={10} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--card-border)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "var(--foreground)"
                }}
              />
              <Bar dataKey={valueKey} name={formatColumnName(valueKey)} fill="var(--primary)" radius={[4, 4, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          ) : chartType === "line" ? (
            <LineChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
              <XAxis dataKey={labelKey} stroke="var(--muted)" fontSize={10} tickLine={false} />
              <YAxis stroke="var(--muted)" fontSize={10} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--card-border)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "var(--foreground)"
                }}
              />
              <Line
                type="monotone"
                dataKey={valueKey}
                name={formatColumnName(valueKey)}
                stroke="var(--primary)"
                strokeWidth={2}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          ) : (
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={4}
                dataKey={valueKey}
                nameKey={labelKey}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--card-border)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "var(--foreground)"
                }}
              />
              <Legend verticalAlign="bottom" height={36} iconSize={10} iconType="circle" wrapperStyle={{ fontSize: "10px" }} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
