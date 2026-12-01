import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Lock, Mail, User, ArrowRight, ShieldCheck, X, Loader2 } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { apiUrl } from "../../config";

export interface AuthUser {
  id: string;
  email: string;
  full_name?: string;
}

export interface AuthLoginPayload {
  email: string;
  password: string;
}

export interface AuthRegisterPayload {
  email: string;
  password: string;
  full_name?: string;
}

export interface AuthSuccessPayload {
  access_token: string;
  token_type?: string;
  user: AuthUser;
}

export interface AuthErrorPayload {
  detail?: string;
}

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { setUser, setToken, setIsOnboarded } = useAppStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload: AuthLoginPayload | AuthRegisterPayload =
      mode === "login"
        ? { email, password }
        : { email, password, full_name: fullName.trim() || undefined };

    try {
      const response = await fetch(apiUrl(endpoint), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as Partial<AuthSuccessPayload> & AuthErrorPayload;

      if (!response.ok || !data.access_token || !data.user) {
        throw new Error(
          typeof data.detail === "string" && data.detail.length > 0
            ? data.detail
            : "Authentication failed"
        );
      }

      // Store JWT credentials and authenticated user in memory
      setToken(data.access_token);
      setUser(data.user);
      setIsOnboarded(true);
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : "An unexpected error occurred. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestEntry = () => {
    setIsOnboarded(true);
    onClose();
    onSuccess?.();
  };

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      style={{ backgroundColor: "var(--color-scrim)" }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-card bg-[var(--bg-card)] border border-rule-strong shadow-card overflow-hidden text-ink">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-rule">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
                {mode === "login" ? "Sign in to QuantNiti" : "Create your account"}
              </h3>
              <p className="font-body text-xs text-ink-muted">
                Access quantitative workspace and execution tools
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-input text-ink-muted hover:text-ink hover:bg-paper-2 active:bg-paper-3 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-input bg-loss-dim border border-loss/25 font-body text-xs text-loss">
              {errorMessage}
            </div>
          )}

          {mode === "register" && (
            <div>
              <label className="block font-body text-xs font-semibold text-ink-muted mb-1.5">
                Full name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="Rahul Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-input bg-paper-2 border border-rule font-body text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-body text-xs font-semibold text-ink-muted mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                placeholder="investor@quantniti.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-input bg-paper-2 border border-rule font-body text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block font-body text-xs font-semibold text-ink-muted mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-input bg-paper-2 border border-rule font-body text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 min-h-[42px] rounded-input bg-accent hover:bg-accent-hover active:scale-[0.985] text-accent-ink font-display font-semibold text-xs flex items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 motion-safe:animate-spin motion-reduce:animate-none" />
            ) : (
              <>
                <span>{mode === "login" ? "Sign in to workspace" : "Create account"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>

          {/* Mode switch */}
          <div className="pt-2 text-center font-body text-xs text-ink-muted">
            {mode === "login" ? (
              <span>
                Don’t have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setErrorMessage(null);
                  }}
                  className="font-display font-semibold text-accent hover:underline active:opacity-80 whitespace-nowrap rounded-input px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Create one
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMessage(null);
                  }}
                  className="font-display font-semibold text-accent hover:underline active:opacity-80 whitespace-nowrap rounded-input px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Sign in
                </button>
              </span>
            )}
          </div>

          {/* Guest preview option */}
          <div className="pt-3 border-t border-rule text-center">
            <button
              type="button"
              onClick={handleGuestEntry}
              className="font-body text-xs text-ink-muted hover:text-ink active:opacity-80 underline font-medium whitespace-nowrap rounded-input px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Explore as guest
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};
