import Link from "next/link";
import { displayFont } from "@/lib/fonts";
import { EstateMark } from "@/components/shell/estate-mark";
import { ResidentNav, type ResidentNavKey } from "@/components/shell/resident-nav";
import { SignOutIcon } from "@/components/shell/icons";
import { InteractionFeedback } from "@/components/shell/interaction-feedback";

/**
 * Frame for the resident side of the app (/my, /household): night-green
 * header, and on phones a bottom tab bar so the PWA feels like an app.
 */
export function ResidentShell({
  estateName,
  flatNumber,
  showHousehold,
  showAdmin,
  children,
}: {
  estateName: string;
  flatNumber?: string | null;
  showHousehold: boolean;
  showAdmin: boolean;
  children: React.ReactNode;
}) {
  const items: ResidentNavKey[] = ["home", "requests"];
  if (showHousehold) items.push("household");
  if (showAdmin) items.push("admin");

  return (
    <div
      className={`${displayFont.variable} estate-theme min-h-dvh bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100`}
    >
      <header className="sticky top-0 z-30 bg-night pt-[env(safe-area-inset-top)] text-white print:hidden">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4">
          <Link
            href="/my"
            className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70"
          >
            <EstateMark className="h-8 w-8 shrink-0" />
            <span className="min-w-0">
              <span className="block truncate font-display text-[1.05rem] leading-tight font-semibold tracking-[-0.01em] text-[#f4faf7]">
                {estateName}
              </span>
              {flatNumber && (
                <span className="block truncate text-xs text-[#8fb3a4]">
                  {flatNumber}
                </span>
              )}
            </span>
          </Link>

          <ResidentNav items={items} variant="top" />

          <div className="ml-auto flex items-center gap-1 md:ml-2">
            {/* CBAP (detachable) — remove this one link to unlink the study app */}
            <Link
              href="/cbap"
              className="rounded-md px-2 py-1 text-xs text-[#8fb3a4] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70"
            >
              CBAP
            </Link>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                aria-label="Sign out"
                className="flex items-center gap-2 rounded-md p-2 text-sm text-[#cfe3d9] hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70 md:px-3"
              >
                <SignOutIcon className="h-5 w-5" />
                <span className="hidden md:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12">
        {children}
      </main>

      <ResidentNav items={items} variant="tabs" />
      <InteractionFeedback />
    </div>
  );
}
