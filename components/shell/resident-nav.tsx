"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavLamp } from "@/components/shell/estate-mark";
import {
  AdminIcon,
  HomeIcon,
  HouseholdIcon,
  RequestsIcon,
} from "@/components/shell/icons";

export type ResidentNavKey = "home" | "requests" | "household" | "admin";

const NAV: Record<
  ResidentNavKey,
  { href: string; label: string; Icon: (p: { className?: string }) => React.ReactNode }
> = {
  home: { href: "/my", label: "Home", Icon: HomeIcon },
  requests: { href: "/my/requests", label: "Requests", Icon: RequestsIcon },
  household: { href: "/household", label: "Household", Icon: HouseholdIcon },
  admin: { href: "/admin", label: "Admin", Icon: AdminIcon },
};

function isActive(key: ResidentNavKey, pathname: string) {
  const { href } = NAV[key];
  if (key === "home") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ResidentNav({
  items,
  variant,
}: {
  items: ResidentNavKey[];
  variant: "top" | "tabs";
}) {
  const pathname = usePathname();

  if (variant === "top") {
    return (
      <nav aria-label="Main" className="ml-auto hidden items-center gap-1 md:flex">
        {items.map((key) => {
          const { href, label } = NAV[key];
          const active = isActive(key, pathname);
          return (
            <Link
              key={key}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70 ${
                active ? "bg-white/10 text-white" : "text-[#cfe3d9] hover:text-white"
              }`}
            >
              <NavLamp on={active} />
              {label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden dark:border-zinc-800 dark:bg-zinc-900/95"
    >
      <ul className="flex">
        {items.map((key) => {
          const { href, label, Icon } = NAV[key];
          const active = isActive(key, pathname);
          return (
            <li key={key} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 ${
                  active
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 h-[3px] w-8 rounded-b-full transition-colors ${
                    active ? "bg-emerald-600 dark:bg-emerald-400" : "bg-transparent"
                  }`}
                />
                <Icon className="h-6 w-6" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
