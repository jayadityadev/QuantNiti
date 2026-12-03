import React, { useMemo, useEffect, useRef, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type TooltipItem,
  type ChartOptions,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { TrendingUp } from "lucide-react";
import { GlassCard } from "../ui/GlassCard";
import { CompoundingTrajectoryData } from "./demoPortfolioData";
import { formatRupees } from "../../utils/formatters";
import { useTheme } from "../../context/ThemeContext";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface CompoundingTrajectoryChartProps {
  trajectory: CompoundingTrajectoryData;
  isDemo?: boolean;
  className?: string;
}

function readCssToken(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const val = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return val || fallback;
}

function resolveTrajectoryPalette(isDark: boolean) {
  const accent = readCssToken(
    "--color-accent",
    isDark ? "oklch(66% 0.165 256)" : "oklch(52% 0.19 258)"
  );
  const profit = readCssToken(
    "--color-profit",
    isDark ? "oklch(70% 0.145 156)" : "oklch(49% 0.145 156)"
  );
  const loss = readCssToken(
    "--color-loss",
    isDark ? "oklch(68% 0.175 22)" : "oklch(53% 0.195 22)"
  );
  const warning = readCssToken(
    "--color-warning",
    isDark ? "oklch(76% 0.145 72)" : "oklch(58% 0.155 68)"
  );
  const muted = readCssToken(
    "--color-muted",
    isDark ? "oklch(68% 0.015 254)" : "oklch(49% 0.018 258)"
  );
  const ink = readCssToken(
    "--color-ink",
    isDark ? "oklch(94.5% 0.008 250)" : "oklch(21% 0.028 262)"
  );
  const ink2 = readCssToken(
    "--color-ink-2",
    isDark ? "oklch(82% 0.012 252)" : "oklch(36% 0.022 260)"
  );
  const cardBg = readCssToken(
    "--bg-card",
    isDark ? "oklch(18.5% 0.016 256)" : "oklch(99.5% 0.003 250)"
  );
  const rule = readCssToken(
    "--color-rule",
    isDark ? "oklch(29% 0.016 256)" : "oklch(89.5% 0.009 252)"
  );

  return {
    accent,
    accentFill: isDark ? "oklch(66% 0.165 256 / 0.14)" : "oklch(52% 0.19 258 / 0.12)",
    profit,
    profitFill: isDark ? "oklch(70% 0.145 156 / 0.10)" : "oklch(49% 0.145 156 / 0.08)",
    loss,
    lossFill: isDark ? "oklch(68% 0.175 22 / 0.08)" : "oklch(53% 0.195 22 / 0.06)",
    warning,
    muted,
    ink,
    ink2,
    cardBg,
    rule,
    gridLine: isDark ? "oklch(29% 0.016 256 / 0.45)" : "oklch(89.5% 0.009 252 / 0.7)",
  };
}

export const CompoundingTrajectoryChart: React.FC<CompoundingTrajectoryChartProps> = ({
  trajectory,
  isDemo = false,
  className = "",
}) => {
  const chartRef = useRef<ChartJS<"line"> | null>(null);
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [palette, setPalette] = useState(() => resolveTrajectoryPalette(isDark));

  useEffect(() => {
    setPalette(resolveTrajectoryPalette(isDark));
  }, [isDark]);

  useEffect(() => {
    return () => {
      if (chartRef.current) {
        try {
          chartRef.current.destroy?.();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const labels = useMemo(() => {
    return trajectory.yearly_trajectories.map((pt) => `Yr ${pt.year}`);
  }, [trajectory]);

  const chartData = useMemo(() => {
    const q90 = trajectory.yearly_trajectories.map((pt) => pt.gbm_optimistic_90th);
    const q50 = trajectory.yearly_trajectories.map((pt) => pt.gbm_base_50th);
    const q10 = trajectory.yearly_trajectories.map((pt) => pt.gbm_pessimistic_10th);
    const fd = trajectory.yearly_trajectories.map((pt) => pt.bank_fd_value);

    return {
      labels,
      datasets: [
        {
          label: "GBM 90th Percentile (Optimistic)",
          data: q90,
          borderColor: palette.profit,
          backgroundColor: palette.profitFill,
          fill: "+1",
          borderWidth: 2,
          pointRadius: 2,
          tension: 0.3,
        },
        {
          label: "GBM 50th Median (Base Case)",
          data: q50,
          borderColor: palette.accent,
          backgroundColor: palette.accentFill,
          borderWidth: 3,
          pointRadius: 3,
          tension: 0.3,
        },
        {
          label: "GBM 10th Percentile (Pessimistic)",
          data: q10,
          borderColor: palette.loss,
          backgroundColor: palette.lossFill,
          borderWidth: 1.5,
          pointRadius: 2,
          borderDash: [3, 3],
          tension: 0.3,
        },
        {
          label: "7% Bank FD Hurdle",
          data: fd,
          borderColor: palette.warning,
          backgroundColor: "transparent",
          borderWidth: 2,
          pointRadius: 2,
          borderDash: [5, 5],
          tension: 0.1,
        },
      ],
    };
  }, [labels, trajectory, palette]);

  const options: ChartOptions<"line"> = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          display: true,
          position: "top",
          labels: {
            boxWidth: 10,
            boxHeight: 10,
            color: palette.muted,
            font: {
              size: 10,
              family: "IBM Plex Sans, system-ui, sans-serif",
              weight: 500,
            },
          },
        },
        tooltip: {
          backgroundColor: palette.cardBg,
          titleColor: palette.ink,
          bodyColor: palette.ink2,
          borderColor: palette.rule,
          borderWidth: 1,
          padding: 10,
          titleFont: { size: 11, weight: "bold" },
          bodyFont: { size: 10 },
          callbacks: {
            label: (context: TooltipItem<"line">) => {
              const val = context.parsed.y ?? 0;
              return ` ${context.dataset.label}: ₹${val.toLocaleString("en-IN")}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            color: palette.gridLine,
          },
          ticks: {
            color: palette.muted,
            font: { size: 10 },
          },
        },
        y: {
          grid: {
            color: palette.gridLine,
          },
          ticks: {
            color: palette.muted,
            font: { size: 10 },
            callback: (tickValue: string | number) => {
              const val = typeof tickValue === "number" ? tickValue : Number(tickValue);
              if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
              if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
              if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
              return `₹${val}`;
            },
          },
        },
      },
    };
  }, [palette]);

  const tenYearMedian =
    trajectory.yearly_trajectories[trajectory.yearly_trajectories.length - 1]
      ?.gbm_base_50th ?? 0;
  const tenYearFd =
    trajectory.yearly_trajectories[trajectory.yearly_trajectories.length - 1]
      ?.bank_fd_value ?? 0;
  const alphaVal = tenYearMedian - tenYearFd;

  return (
    <GlassCard className={`p-5 flex flex-col justify-between gap-4 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-display font-semibold text-ink">
              10-year compounding wealth trajectory
            </h3>
            {isDemo && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-warning-subtle text-warning whitespace-nowrap">
                Demo preview
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            Geometric Brownian Motion (GBM) simulation vs 7% Bank FD Hurdle
          </p>
        </div>

        <div className="text-right shrink-0">
          <span className="text-xs text-ink-muted block">10Y Alpha vs FD</span>
          <span
            className={`text-sm font-semibold font-mono num ${
              alphaVal >= 0 ? "text-profit" : "text-loss"
            }`}
          >
            {alphaVal >= 0 ? "+" : "-"}
            {formatRupees(Math.abs(alphaVal))}
          </span>
        </div>
      </div>

      {/* Chart container */}
      <div className="h-64 sm:h-72 w-full pt-1">
        <Line ref={chartRef} data={chartData} options={options} />
      </div>

      {/* Milestone / Legend Footer (borderless surface wells inside GlassCard) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-3 border-t border-rule text-xs">
        <div className="p-2.5 rounded-input bg-paper-2">
          <span className="text-[11px] text-ink-muted block">10Y Base Case (Q50)</span>
          <span className="font-semibold text-accent font-mono num">
            ₹{tenYearMedian.toLocaleString("en-IN")}
          </span>
        </div>
        <div className="p-2.5 rounded-input bg-paper-2">
          <span className="text-[11px] text-ink-muted block">10Y 7% Bank FD</span>
          <span className="font-semibold text-warning font-mono num">
            ₹{tenYearFd.toLocaleString("en-IN")}
          </span>
        </div>
        <div className="col-span-2 sm:col-span-1 p-2.5 rounded-input bg-paper-2">
          <span className="text-[11px] text-ink-muted block">Monte Carlo Cones</span>
          <span className="font-semibold text-profit text-[11px]">
            Q10 Pessimistic to Q90 Optimistic
          </span>
        </div>
      </div>
    </GlassCard>
  );
};
