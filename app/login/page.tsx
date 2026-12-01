"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useSearchParams } from "next/navigation";
import { safeNextPath } from "@/lib/safe-next";
import { EstateFacade } from "@/components/auth/estate-facade";
import { CodeInput } from "@/components/auth/code-input";

// Must match Supabase → Authentication → Providers → Email → "Email OTP length".
const CODE_LENGTH = 6;
// Supabase rate-limits sign-in emails to one per 60s per address.
const RESEND_COOLDOWN_SECONDS = 60;

type Step = "email" | "code" | "home";

function friendlyVerifyError(message: string): string {
  if (/expired|invalid/i.test(message)) {
    return "That code is wrong or has expired. Check the newest email, or send a new code.";
  }
  return message;
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<Step>("email");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  const linkFailed = searchParams.get("error") === "auth";

  const estateName =
    process.env.NEXT_PUBLIC_ESTATE_NAME ?? "Estate Management";

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function sendCode() {
    const supabase = createClient();
    // The link in the email still works as a fallback (e.g. desktop browser).
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", next);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callback.toString() },
    });
    if (error) throw error;
    setCooldown(RESEND_COOLDOWN_SECONDS);
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      await sendCode();
      setCode("");
      setNotice(null);
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the code. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (loading || cooldown > 0) return;
    setLoading(true);
    setError(null);
    try {
      await sendCode();
      setCode("");
      setNotice("New code sent. Older codes no longer work.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't resend the code. Try again.");
    } finally {
      setLoading(false);
      requestAnimationFrame(() => codeRef.current?.focus());
    }
  }

  async function verify(token: string) {
    if (loading || token.length !== CODE_LENGTH) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token,
      type: "email",
    });
    if (error) {
      setError(friendlyVerifyError(error.message));
      setErrorKey((k) => k + 1);
      setCode("");
      setLoading(false);
      requestAnimationFrame(() => codeRef.current?.focus());
      return;
    }
    setStep("home");
    // Let the lights come on, then do a full navigation so the server
    // sees the new session cookies.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // On phones the keyboard may have scrolled the building out of view.
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    setTimeout(() => window.location.assign(next), reduced ? 0 : 1400);
  }

  function changeEmail() {
    setStep("email");
    setCode("");
    setError(null);
    setNotice(null);
  }

  const progress = step === "code" ? code.length / CODE_LENGTH : 0;

  const fieldClass =
    "h-13 w-full rounded-xl border border-[#d6e1db] bg-white px-4 text-base text-[#13231c] placeholder:text-[#8a9a92] transition-[border-color,box-shadow] duration-150 focus:border-emerald-600 focus:shadow-[0_0_0_4px_rgba(5,150,105,0.14)] focus:outline-none disabled:opacity-60 dark:border-[#22392f] dark:bg-[#10241c] dark:text-[#e8f0ec] dark:placeholder:text-[#5f7a6f] dark:focus:border-emerald-400";
  const primaryClass =
    "inline-flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-base font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-pearl disabled:opacity-60 dark:focus-visible:ring-offset-[#0b1a14]";
  const textButtonClass =
    "rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:opacity-50";

  return (
    <main className="min-h-dvh bg-pearl lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] dark:bg-[#0b1a14]">
      {/* The estate at dusk */}
      <section className="relative flex h-[52dvh] min-h-[380px] flex-col overflow-hidden bg-night text-white lg:h-auto lg:min-h-dvh">
        <div className="px-6 pt-[max(env(safe-area-inset-top),1.75rem)] sm:px-10 lg:px-14 lg:pt-14">
          <h1 className="max-w-[12ch] font-display text-[2.6rem] leading-[0.95] font-semibold tracking-[-0.03em] text-balance text-[#f4faf7] sm:text-5xl lg:text-7xl">
            {estateName}
          </h1>
          <p className="mt-3 text-[0.95rem] text-[#a9cbbd] lg:mt-4 lg:text-lg">
            Residents&apos; portal
          </p>
        </div>
        {/* Leaves room for the sheet that overlaps on mobile */}
        <div className="relative mt-4 mb-7 min-h-0 flex-1 lg:mx-14 lg:mt-10 lg:mb-0">
          <EstateFacade progress={progress} home={step === "home"} />
        </div>
      </section>

      {/* Sign-in sheet */}
      <section className="relative -mt-7 rounded-t-[28px] bg-pearl px-6 pt-9 pb-[max(env(safe-area-inset-bottom),2.5rem)] sm:px-10 lg:mt-0 lg:flex lg:items-center lg:rounded-none lg:px-16 dark:bg-[#0b1a14]">
        <div className="mx-auto w-full max-w-[22rem] lg:mx-0">
          {step === "email" && (
            <>
              <h2 className="font-display text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-[#13231c] dark:text-[#eef5f1]">
                Sign in
              </h2>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-[#566a61] dark:text-[#93ab9f]">
                We&apos;ll email you a {CODE_LENGTH}-digit code. No password to remember.
              </p>

              {linkFailed && !error && (
                <p className="mt-5 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
                  That sign-in link has expired or was already used. Send yourself a code instead.
                </p>
              )}

              <form onSubmit={handleEmailSubmit} className="mt-7 space-y-4">
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-medium text-[#2b3d35] dark:text-[#c3d6cc]"
                  >
                    Email address
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "email-error" : undefined}
                    className={fieldClass}
                    disabled={loading}
                  />
                  {error && (
                    <p id="email-error" role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">
                      {error}
                    </p>
                  )}
                </div>
                <button type="submit" disabled={loading} className={primaryClass}>
                  {loading && <Spinner />}
                  {loading ? "Sending code…" : "Email me a code"}
                </button>
              </form>

              <p className="mt-8 text-sm leading-relaxed text-[#6b7d75] dark:text-[#7f988c]">
                Use the email the estate committee has on record for your flat.
              </p>
            </>
          )}

          {step === "code" && (
            <>
              <h2 className="font-display text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-[#13231c] dark:text-[#eef5f1]">
                Check your email
              </h2>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-[#566a61] dark:text-[#93ab9f]">
                Enter the {CODE_LENGTH}-digit code we sent to
                <span className="block font-medium [overflow-wrap:anywhere] text-[#13231c] dark:text-[#eef5f1]">
                  {email.trim()}
                </span>
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verify(code);
                }}
                className="mt-7 space-y-4"
              >
                <CodeInput
                  value={code}
                  onChange={(v) => {
                    setCode(v);
                    if (error) setError(null);
                  }}
                  onComplete={verify}
                  length={CODE_LENGTH}
                  disabled={loading}
                  invalid={!!error}
                  errorKey={errorKey}
                  inputRef={codeRef}
                />
                <div aria-live="polite" className="min-h-5 text-sm">
                  {error ? (
                    <p id="code-error" role="alert" className="text-red-700 dark:text-red-300">
                      {error}
                    </p>
                  ) : notice ? (
                    <p className="text-emerald-800 dark:text-emerald-300">{notice}</p>
                  ) : (
                    <p className="text-[#6b7d75] dark:text-[#7f988c]">
                      Not there? Check spam or promotions.
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading || code.length !== CODE_LENGTH}
                  className={primaryClass}
                >
                  {loading && <Spinner />}
                  {loading ? "Checking code…" : "Sign in"}
                </button>
              </form>

              <div className="mt-6 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={changeEmail}
                  disabled={loading}
                  className={`${textButtonClass} text-[#566a61] hover:text-[#13231c] dark:text-[#93ab9f] dark:hover:text-white`}
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={loading || cooldown > 0}
                  className={`${textButtonClass} text-emerald-700 tabular-nums hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300`}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                </button>
              </div>
            </>
          )}

          {step === "home" && (
            <div role="status" aria-live="polite">
              <h2 className="font-display text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-[#13231c] dark:text-[#eef5f1]">
                Welcome home
              </h2>
              <p className="mt-2 flex items-center gap-2 text-[0.95rem] text-[#566a61] dark:text-[#93ab9f]">
                <Spinner className="text-emerald-600" />
                Signing you in…
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 animate-spin motion-reduce:animate-none ${className}`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-dvh bg-night" />}>
      <LoginForm />
    </Suspense>
  );
}
