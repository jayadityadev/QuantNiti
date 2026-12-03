import React, { useMemo, useState, useEffect } from "react";
import { Chart as ChartJS, ArcElement, Tooltip, Legend, TooltipItem } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { formatRupees } from "../../utils/formatters";
import { useTheme } from "../../context/ThemeContext";

ChartJS.register(ArcElement, Tooltip, Legend);

export interface AllocationItem {
  symbol: string;
  name?: string;
  sector?: string;
  weight: number; // e.g. 0.25 or 25
  allocated_amount?: number;
  target_amount?: number;
  shares?: number;
  shares_approx?: number;
  asset_class?: string | null;
}

export interface AllocationDonutProps {
  allocations: AllocationItem[];
  totalInvested?: number;
  className?: string;
}

function readCssToken(tokenName: string, fallback: string): string {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
  return value || fallback;
}

function getCobaltPalette(): { slices: string[]; borderColor: string } {
  return {
    slices: [
      readCssToken("--color-accent", "oklch(52% 0.19 258)"),
      readCssToken("--color-accent-2", "oklch(68% 0.14 254)"),
      readCssToken("--color-profit", "oklch(49% 0.145 156)"),
      readCssToken("--color-accent-deep", "oklch(44% 0.20 260)"),
      readCssToken("--color-warning", "oklch(58% 0.155 68)"),
      readCssToken("--color-ink-2", "oklch(36% 0.022 260)"),
      "oklch(58% 0.15 225)",
      "oklch(55% 0.14 285)",
      readCssToken("--color-muted", "oklch(49% 0.018 258)"),
    ],
    borderColor: readCssToken("--bg-card", "oklch(99.5% 0.003 250)"),
  };
}

export const AllocationDonut: React.FC<AllocationDonutProps> = ({
  allocations,
  totalInvested,
  className = "",
}) => {
  const { theme } = useTheme();
  const [palette, setPalette] = useState(() => getCobaltPalette());

  useEffect(() => {
    setPalette(getCobaltPalette());
  }, [theme]);

  const chartData = useMemo(() => {
    const { slices, borderColor } = palette;
    const labels = allocations.map((a) => a.symbol);
    const data = allocations.map((a) => {
      const w = a.weight > 1 ? a.weight : a.weight * 100;
      return Number(w.toFixed(1));
    });

    const backgroundColor = allocations.map((_, i) => slices[i % slices.length]);

    return {
      labels,
      datasets: [
        {
          data,
          backgroundColor,
          borderColor,
          borderWidth: 2,
          hoverOffset: 6,
        },
      ],
    };
  }, [allocations, palette]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            label: (context: TooltipItem<"doughnut">) => {
              const label = context.label || "";
              const val = context.parsed ?? 0;
              return ` ${label}: ${val}%`;
            },
          },
        },
      },
    }),
    []
  );

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <div className="w-48 h-48 sm:w-56 sm:h-56 relative">
        <Doughnut data={chartData} options={chartOptions} />
        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
          <span className="text-xs font-display font-medium text-ink-muted">
            Asset mix
          </span>
          {totalInvested ? (
            <span className="text-xs font-mono font-tabular font-bold text-ink">
              {formatRupees(totalInvested)}
            </span>
          ) : (
            <span className="text-xs font-display font-bold text-ink">
              <span className="font-mono font-tabular">{allocations.length}</span> Assets
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
