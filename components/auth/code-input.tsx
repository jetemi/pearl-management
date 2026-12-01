"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Segmented one-time-code field. A single real <input> sits over the boxes
 * so paste, SMS/email autofill and screen readers all behave normally.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  length,
  disabled,
  invalid,
  errorKey,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  length: number;
  disabled?: boolean;
  invalid?: boolean;
  /** Bump to play the "wrong code" shake. */
  errorKey: number;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [focused, setFocused] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errorKey === 0 || !rowRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    rowRef.current.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-8px)" },
        { transform: "translateX(7px)" },
        { transform: "translateX(-5px)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 380, easing: "ease-out" }
    );
  }, [errorKey]);

  const keepCaretAtEnd = (el: HTMLInputElement) => {
    const end = el.value.length;
    if (el.selectionStart !== end || el.selectionEnd !== end) {
      el.setSelectionRange(end, end);
    }
  };

  const active = Math.min(value.length, length - 1);

  return (
    <div className="relative">
      <div
        ref={rowRef}
        aria-hidden="true"
        className="grid gap-2 sm:gap-2.5"
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      >
        {Array.from({ length }, (_, i) => {
          const char = value[i];
          const isActive = focused && !disabled && i === active;
          return (
            <div
              key={i}
              className={[
                "flex h-14 items-center justify-center rounded-xl border bg-white font-display text-[1.65rem] font-semibold tabular-nums text-[#13231c] transition-[border-color,box-shadow] duration-150 sm:h-16 dark:bg-[#10241c] dark:text-[#e8f0ec]",
                invalid
                  ? "border-red-500/80 dark:border-red-400/70"
                  : isActive
                    ? "border-emerald-600 shadow-[0_0_0_4px_rgba(5,150,105,0.14)] dark:border-emerald-400"
                    : char
                      ? "border-[#b9cbc2] dark:border-[#2d4a40]"
                      : "border-[#d6e1db] dark:border-[#22392f]",
                disabled ? "opacity-60" : "",
              ].join(" ")}
            >
              {char ??
                (isActive ? (
                  <span className="h-7 w-[2px] animate-pulse rounded-full bg-emerald-600 dark:bg-emerald-400" />
                ) : null)}
            </div>
          );
        })}
      </div>
      <input
        ref={inputRef}
        id="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        aria-label={`${length}-digit sign-in code`}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? "code-error" : undefined}
        value={value}
        disabled={disabled}
        autoFocus
        onFocus={(e) => {
          setFocused(true);
          keepCaretAtEnd(e.currentTarget);
        }}
        onBlur={() => setFocused(false)}
        onSelect={(e) => keepCaretAtEnd(e.currentTarget)}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, length);
          onChange(next);
          if (next.length === length) onComplete(next);
        }}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-not-allowed"
      />
    </div>
  );
}
