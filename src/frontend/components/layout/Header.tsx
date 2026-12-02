import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Sun, Moon, Bell, MoreVertical, Layers, Download, Maximize2, Cpu, LogIn, LogOut } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useAppStore } from "../../store/useAppStore";
import { useRegime } from "../../context/RegimeContext";
import { useMarketClock } from "../../hooks/useMarketClock";
import { AnimatePresence, motion } from "framer-motion";
import { promptPWAInstall } from "../../services/pwaService";

interface HeaderProps {
  onCompareClick?: () => void;
  onInstallClick?: () => void;
  onViewportToggle?: () => void;
}

export function Header({
  onCompareClick,
  onInstallClick,
  onViewportToggle,
}: HeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { openModal, user, isAuthenticated, logout } = useAppStore();
  const { regime } = useRegime();
  const marketClock = useMarketClock();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }
    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const regimeLabel = regime?.regime ?? "Regime unavailable";
  const normalizedRegime = regimeLabel.toLowerCase();

  const regimeToneClasses = !regime
    ? "bg-paper-2 border-rule text-ink-muted"
    : normalizedRegime.includes("sideways") || normalizedRegime.includes("consolidation")
    ? "bg-warning-subtle border-warning/25 text-warning"
    : normalizedRegime.includes("bear")
    ? "bg-loss-dim border-loss/25 text-loss"
    : "bg-profit-dim border-profit/25 text-profit";

  const clockToneClasses =
    marketClock.state === "LIVE"
      ? "bg-profit-dim border-profit/25 text-profit"
      : marketClock.state === "SNAPSHOT"
      ? "bg-accent-dim border-accent/25 text-accent"
      : marketClock.state === "RESYNCING"
      ? "bg-accent-dim border-accent/25 text-accent"
      : "bg-warning-subtle border-warning/25 text-warning";

  return (
    <header className="sticky top-0 z-40 w-full bg-paper border-b border-rule px-4 py-2.5 transition-colors duration-150">
      <div className="flex items-center justify-between gap-2 max-w-[var(--container)] mx-auto">
        {/* Brand Badge (Clickable -> Home) */}
        <Link
          to="/home"
          className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-input pr-1"
          aria-label="QuantNiti Home"
        >
          <div className="w-8 h-8 rounded-input bg-paper-2 border border-rule overflow-hidden flex items-center justify-center shrink-0 transition-colors group-hover:border-accent/40">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="QuantNiti Logo" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col">
            <span className="font-display font-semibold text-sm tracking-tight leading-none text-ink group-hover:text-accent transition-colors whitespace-nowrap">
              QuantNiti
            </span>
            <span className="font-display text-xs text-ink-muted font-medium mt-0.5 whitespace-nowrap">
              Intelligence
            </span>
          </div>
        </Link>

        {/* Center/Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Centralized 5-State IST Market Session Clock */}
          <div
            data-testid="market-session-badge"
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-input text-xs font-display font-medium border whitespace-nowrap transition-colors ${clockToneClasses}`}
            title={marketClock.statusText}
          >
            <span
              aria-hidden="true"
              className="w-1.5 h-1.5 rounded-full bg-current shrink-0"
            />
            <span className="truncate max-w-[84px] sm:max-w-[130px] num">{marketClock.label}</span>
          </div>

          {/* Market Regime Pill */}
          <div
            data-testid="regime-pill-badge"
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-input border text-xs font-display font-medium whitespace-nowrap ${regimeToneClasses}`}
            title={`Active Market Regime: ${regimeLabel}`}
          >
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
            <span className="truncate max-w-[110px]">{regimeLabel}</span>
          </div>

          {/* Notification Bell */}
          <button
            data-testid="notification-bell-btn"
            type="button"
            onClick={() => openModal("notifications")}
            className="relative p-2 rounded-input text-ink-muted hover:text-ink hover:bg-paper-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-150"
            aria-label="Notifications"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span
              data-testid="notification-unread-dot"
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-accent ring-2 ring-paper"
            />
          </button>

          {/* Theme Toggle */}
          <button
            data-testid="theme-toggle-btn"
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-input text-ink-muted hover:text-ink hover:bg-paper-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-150"
            aria-label="Toggle Theme"
            title={theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-warning" />}
          </button>

          {/* Overflow Menu Anchor */}
          <div className="relative" ref={menuRef}>
            <button
              data-testid="overflow-menu-btn"
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              className="p-2 rounded-input text-ink-muted hover:text-ink hover:bg-paper-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-150"
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              title="More Options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {/* Overflow Dropdown Menu */}
            <AnimatePresence>
              {isMenuOpen && (
                <motion.div
                  role="menu"
                  aria-orientation="vertical"
                  initial={{ opacity: 0, scale: 0.96, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 mt-2 w-56 rounded-card bg-[var(--bg-card)] border border-rule-strong py-1.5 z-50 text-xs font-medium"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      if (onCompareClick) onCompareClick();
                      else openModal("competitors");
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-ink hover:bg-paper-2 transition-colors whitespace-nowrap"
                  >
                    <Layers className="w-4 h-4 text-accent shrink-0" />
                    <span>Compare vs competitors</span>
                  </button>

                  <button
                    data-testid="pwa-install-btn"
                    id="pwaInstallBtn"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      if (onInstallClick) {
                        onInstallClick();
                      } else {
                        promptPWAInstall();
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-ink hover:bg-paper-2 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-accent shrink-0" />
                    <span>Install PWA</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      navigate("/architecture");
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-ink hover:bg-paper-2 transition-colors whitespace-nowrap"
                  >
                    <Cpu className="w-4 h-4 text-accent shrink-0" />
                    <span>Engine &amp; Architecture</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onViewportToggle?.();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-ink hover:bg-paper-2 transition-colors whitespace-nowrap"
                  >
                    <Maximize2 className="w-4 h-4 text-accent shrink-0" />
                    <span>Toggle viewport</span>
                  </button>

                  <button
                    data-testid="auth-menu-btn"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      if (isAuthenticated) {
                        logout();
                        navigate("/");
                      } else {
                        navigate("/login");
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-ink hover:bg-paper-2 transition-colors whitespace-nowrap border-t border-rule"
                  >
                    {isAuthenticated ? (
                      <LogOut className="w-4 h-4 text-accent shrink-0" />
                    ) : (
                      <LogIn className="w-4 h-4 text-accent shrink-0" />
                    )}
                    <span className="truncate">
                      {isAuthenticated ? `Sign out ${user?.email ?? ""}` : "Sign in or create account"}
                    </span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
}
