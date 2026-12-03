import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Compass,
  Briefcase,
  PieChart,
  Sparkles,
  GraduationCap,
  Bell,
  Sun,
  Moon,
  Shield,
  Activity,
  Cpu,
} from "lucide-react";
import { useAppStore, NavTab } from "../../store/useAppStore";
import { useTheme } from "../../context/ThemeContext";
import { useRegime } from "../../context/RegimeContext";
import { useMarketClock } from "../../hooks/useMarketClock";

interface DesktopSidebarProps {
  currentPath?: string;
}

interface NavItem {
  id: NavTab;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

const DESKTOP_NAV_ITEMS: NavItem[] = [
  {
    id: "home",
    label: "Market Overview",
    path: "/home",
    icon: Compass,
    description: "Macro indicators and regime",
  },
  {
    id: "explore",
    label: "Asset Universe",
    path: "/explore",
    icon: PieChart,
    description: "Factor screens and 360 profiles",
  },
  {
    id: "grow",
    label: "Grow Wizard",
    path: "/grow",
    icon: Sparkles,
    description: "HRP-driven target allocations",
  },
  {
    id: "portfolio",
    label: "Live Holdings",
    path: "/portfolio",
    icon: Briefcase,
    description: "Tracking and rebalancing",
  },
  {
    id: "learn",
    label: "Learning Lab",
    path: "/learn",
    icon: GraduationCap,
    description: "Strategy shootout and literacy",
  },
  {
    id: "architecture",
    label: "Engine & Architecture",
    path: "/architecture",
    icon: Cpu,
    description: "ML pipeline & validation",
  },
];

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  currentPath = "",
}) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { openModal, activeTab, setActiveTab, riskPersona } = useAppStore();
  const { regime } = useRegime();

  const regimeName = regime?.regime ?? "Regime unavailable";
  const marketClock = useMarketClock();

  return (
    <aside
      aria-label="Desktop Navigation"
      className="hidden md:flex flex-col w-64 lg:w-72 shrink-0 h-screen sticky top-0 bg-paper-2 border-r border-rule select-none transition-colors duration-150"
    >
      {/* Brand Header */}
      <div className="h-16 shrink-0 flex items-center justify-between px-5 border-b border-rule">
        <Link
          to="/home"
          onClick={() => setActiveTab("home")}
          className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-input pr-1"
          aria-label="Terminal Home"
        >
          <div className="w-9 h-9 rounded-input bg-graphite border border-rule-strong p-1 flex items-center justify-center shrink-0">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="Logo" className="w-full h-full rounded-[6px] object-cover" />
          </div>
          <div className="flex flex-col">
            <span className="font-display font-semibold text-base tracking-tight leading-none text-ink group-hover:text-accent transition-colors whitespace-nowrap">
              QuantNiti
            </span>
            <span className="font-display text-xs font-medium text-accent mt-0.5 whitespace-nowrap">
              Portfolio intelligence
            </span>
          </div>
        </Link>
      </div>

      {/* Main Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-6">
        <nav aria-label="Primary" className="space-y-1">
          <div className="px-3 pb-1.5 font-display text-xs font-medium text-ink-muted">
            Intelligence suite
          </div>
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              currentPath.includes(item.id) ||
              activeTab === item.id;

            return (
              <Link
                key={item.id}
                to={item.path}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-input text-xs font-medium transition-colors duration-150 group relative focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${
                  isActive
                    ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink font-semibold"
                    : "text-ink-2 hover:text-ink hover:bg-paper-3 border border-transparent"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? "bg-paper/15 text-paper dark:bg-accent-ink/15 dark:text-accent-ink"
                      : "bg-paper-3 text-ink-muted group-hover:text-accent group-hover:bg-accent-dim"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="font-display truncate leading-tight whitespace-nowrap">{item.label}</span>
                  <span
                    className={`text-[11px] truncate transition-colors ${
                      isActive
                        ? "text-paper/80 dark:text-accent-ink/85"
                        : "text-ink-muted group-hover:text-ink-2"
                    }`}
                  >
                    {item.description}
                  </span>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Live Market & Persona Context Well */}
        <div className="p-3.5 rounded-card bg-[var(--bg-card)] border border-rule space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-display font-medium text-ink-muted flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-accent" />
              Market regime
            </span>
            {marketClock.state === "LIVE" ? (
              <span className="px-2 py-0.5 rounded-[6px] bg-profit-dim border border-profit/25 text-profit font-display font-medium text-xs">
                Live
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-[6px] bg-paper-3 text-ink-muted font-display font-medium text-xs">
                {marketClock.label}
              </span>
            )}
          </div>
          <div className="font-display font-semibold text-xs text-ink">
            {regimeName}
          </div>

          <div className="pt-2 border-t border-rule flex items-center justify-between text-xs">
            <span className="font-display font-medium text-ink-muted flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-ink-muted" />
              Risk persona
            </span>
            <span className="font-display font-semibold text-accent text-xs">
              {riskPersona || "Balanced"}
            </span>
          </div>
        </div>

        {/* Quick AI & Alerts Launchers */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => openModal("nitibot")}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-input text-xs font-display font-semibold text-ink bg-accent-dim hover:bg-accent/15 border border-accent/25 transition-colors text-left whitespace-nowrap focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            <div className="w-6 h-6 rounded-[6px] bg-accent text-accent-ink flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <span className="flex-1 truncate">Ask NitiBot</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("notifications")}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-input text-xs font-display font-medium text-ink bg-[var(--bg-card)] hover:bg-paper-3 border border-rule transition-colors text-left whitespace-nowrap focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            <Bell className="w-4 h-4 text-accent shrink-0" />
            <span className="flex-1">Notification center</span>
          </button>
        </div>
      </div>

      {/* Sidebar Footer: Theme Toggle & Info */}
      <div className="p-3.5 border-t border-rule flex items-center justify-between">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          className="flex items-center gap-2 px-3 py-1.5 rounded-input text-xs font-display font-medium text-ink-2 hover:text-ink hover:bg-paper-3 border border-rule transition-colors whitespace-nowrap focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          {theme === "dark" ? (
            <>
              <Sun className="w-3.5 h-3.5 text-warning" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-ink-2" />
              <span>Dark Mode</span>
            </>
          )}
        </button>

        <span className="text-xs text-ink-muted font-mono num">
          v0.2.0
        </span>
      </div>
    </aside>
  );
};
