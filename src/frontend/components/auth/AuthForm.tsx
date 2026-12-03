import React, { useId, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAppStore } from "../../store/useAppStore";
import { AuthMode, describeAuthError, requestAuth } from "../../services/authSession";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 6;

type Field = "fullName" | "email" | "password";
type Errors = Partial<Record<Field, string>>;

function validate(mode: AuthMode, v: Record<Field, string>): Errors {
  const errors: Errors = {};
  if (mode === "signup" && !v.fullName.trim()) errors.fullName = "Enter your name.";
  if (!v.email.trim()) errors.email = "Enter your email address.";
  else if (!EMAIL_RE.test(v.email.trim())) errors.email = "That email address does not look right.";
  if (!v.password) errors.password = "Enter a password.";
  else if (mode === "signup" && v.password.length < MIN_PASSWORD_LENGTH)
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  return errors;
}

const INPUT =
  "mt-2 block w-full min-h-[48px] rounded-input border bg-paper px-3.5 text-base text-ink placeholder:text-ink-muted transition-colors duration-[150ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60";

const TextField: React.FC<{
  name: Field;
  label: string;
  type?: string;
  autoComplete: string;
  value: string;
  error?: string;
  hint?: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  inputRef?: React.Ref<HTMLInputElement>;
  trailing?: React.ReactNode;
  inputType?: string;
  id?: string;
}> = ({ name, label, autoComplete, value, error, hint, onChange, onBlur, inputRef, trailing, inputType = "text", id: idProp }) => {
  const autoId = useId();
  const id = idProp ?? autoId;
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          name={name}
          type={inputType}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          spellCheck={false}
          autoCapitalize={name === "fullName" ? "words" : "none"}
          className={`${INPUT} ${trailing ? "pr-12" : ""} ${error ? "border-loss" : "border-rule-strong focus-visible:border-accent"}`}
        />
        {trailing}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-loss">
          {error}
        </p>
      )}
    </div>
  );
};

/** Sign-up and log-in form. On success it stores the session and moves the visitor on: sign-up to the quiz, log-in to the app. */
export const AuthForm: React.FC<{ mode: AuthMode }> = ({ mode }) => {
  const navigate = useNavigate();
  const signIn = useAppStore((s) => s.signIn);
  const isSignup = mode === "signup";
  const [values, setValues] = useState<Record<Field, string>>({ fullName: "", email: "", password: "" });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const refs = { fullName: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null) };
  const passwordId = useId();

  const errors = validate(mode, values);
  const shown = (f: Field) => (touched[f] ? errors[f] : undefined);
  const set = (f: Field) => (v: string) => setValues((prev) => ({ ...prev, [f]: v }));
  const blur = (f: Field) => () => setTouched((prev) => ({ ...prev, [f]: true }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const first = (["fullName", "email", "password"] as Field[]).find((f) => errors[f]);
    if (first) {
      setTouched({ fullName: true, email: true, password: true });
      refs[first].current?.focus();
      return;
    }
    setBusy(true);
    setServerError(null);
    try {
      const { session, persona } = await requestAuth(mode, { email: values.email.trim(), password: values.password, fullName: values.fullName });
      // A returning user with a saved persona goes straight in, on any device; a new one takes the quiz
      signIn(session, persona);
      navigate(persona ? "/home" : "/onboarding", { replace: true });
    } catch (err: unknown) {
      setServerError(describeAuthError(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-6">
      {serverError && (
        <div role="alert" className="rounded-input border border-loss/40 bg-loss-dim px-4 py-3 text-sm text-loss">
          {serverError}
        </div>
      )}
      <fieldset disabled={busy} className="m-0 min-w-0 space-y-6 border-0 p-0">
        {isSignup && (
          <TextField name="fullName" label="Full name" autoComplete="name" value={values.fullName} error={shown("fullName")} onChange={set("fullName")} onBlur={blur("fullName")} inputRef={refs.fullName} />
        )}
        <TextField name="email" label="Email address" inputType="email" autoComplete="email" value={values.email} error={shown("email")} onChange={set("email")} onBlur={blur("email")} inputRef={refs.email} />
        <TextField
          id={passwordId}
          name="password"
          label="Password"
          inputType={showPassword ? "text" : "password"}
          autoComplete={isSignup ? "new-password" : "current-password"}
          value={values.password}
          error={shown("password")}
          hint={isSignup ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
          onChange={set("password")}
          onBlur={blur("password")}
          inputRef={refs.password}
          trailing={
            <button
              type="button"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-controls={passwordId}
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-1 top-[calc(50%+4px)] flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-input text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          }
        />
      </fieldset>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-input bg-accent px-5 text-base font-medium text-accent-ink transition-[transform,background-color] duration-[150ms] hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
      >
        {busy && <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />}
        {busy ? (isSignup ? "Creating account" : "Signing in") : isSignup ? "Create account" : "Log in"}
      </button>
      <p className="text-center text-base text-ink-2">
        {isSignup ? "Already have an account? " : "New to QuantNiti? "}
        <Link
          to={isSignup ? "/login" : "/signup"}
          className="rounded-input font-medium text-accent underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {isSignup ? "Log in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
};
