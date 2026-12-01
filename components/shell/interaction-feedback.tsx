"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Tap feedback for the estate UI:
 * - every link/button gets a short "press" pulse the moment it's touched, so
 *   even a quick tap visibly registers (CSS in globals.css: [data-tapped]);
 * - a thin lamp-amber bar runs along the top while a page change is loading.
 */
export function InteractionFeedback() {
  useTapPulse();
  return (
    <Suspense fallback={null}>
      <NavProgress />
    </Suspense>
  );
}

const TAPPABLE =
  'a[href], button:not(:disabled), summary, [role="button"], label:has(> input[type="radio"]), label:has(> input[type="checkbox"])';

function useTapPulse() {
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (e.button !== 0) return;
      const el = (e.target as Element | null)?.closest?.(TAPPABLE);
      if (!(el instanceof HTMLElement) || !el.closest(".estate-theme")) return;
      // Restart the animation even on rapid repeat taps.
      el.removeAttribute("data-tapped");
      void el.offsetWidth;
      el.setAttribute("data-tapped", "");
      const clear = () => el.removeAttribute("data-tapped");
      el.addEventListener("animationend", clear, { once: true });
      setTimeout(clear, 600);
    }
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);
}

type Phase = "idle" | "loading" | "finishing";

function NavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<Phase>("idle");
  const [width, setWidth] = useState(0);
  const timers = useRef<number[]>([]);
  const route = `${pathname}?${searchParams.toString()}`;
  const lastRoute = useRef(route);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // Start the bar when a same-site navigation begins.
  useEffect(() => {
    function start() {
      clearTimers();
      setPhase("loading");
      setWidth(0);
      // Next frame: jump to 25%, then creep toward 85% while we wait.
      timers.current.push(window.setTimeout(() => setWidth(25), 16));
      timers.current.push(window.setTimeout(() => setWidth(85), 250));
      // Never leave a stuck bar if the navigation is abandoned.
      timers.current.push(window.setTimeout(() => setPhase("idle"), 15000));
    }

    // Capture phase: next/link calls preventDefault() during the normal
    // (bubble) phase to do a client-side navigation, so check before that.
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      if (a.target && a.target !== "_self") return;
      if (a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const here = window.location;
      if (url.pathname === here.pathname && url.search === here.search) return; // same page / hash link
      start();
    }

    function onSubmit(e: SubmitEvent) {
      if (e.defaultPrevented) return;
      const form = e.target as HTMLFormElement;
      // Plain HTML forms that navigate (e.g. sign out). React server-action
      // forms don't have a path in their action attribute.
      const action = form.getAttribute("action");
      if (action && action.startsWith("/")) start();
    }

    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit);
    };
  }, []);

  // Finish when the new route has rendered.
  useEffect(() => {
    if (route === lastRoute.current) return;
    lastRoute.current = route;
    clearTimers();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to a route change the router reports
    setWidth(100);
    setPhase("finishing");
    timers.current.push(window.setTimeout(() => setPhase("idle"), 350));
  }, [route]);

  useEffect(() => clearTimers, []);

  if (phase === "idle") return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] pt-[env(safe-area-inset-top)] print:hidden"
    >
      <div
        className="h-full bg-lamp shadow-[0_0_10px_rgba(246,195,91,0.8)] motion-reduce:transition-none"
        style={{
          width: `${width}%`,
          opacity: phase === "finishing" ? 0 : 1,
          transition:
            phase === "finishing"
              ? "width 200ms ease-out, opacity 250ms ease 120ms"
              : width <= 25
                ? "width 200ms ease-out"
                : "width 8s cubic-bezier(0.1, 0.6, 0.2, 1)",
        }}
      />
    </div>
  );
}
