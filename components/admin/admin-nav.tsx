"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ResidentRole } from "@/lib/auth-roles";
import { isCommittee } from "@/lib/auth-roles";
import { EstateMark } from "@/components/shell/estate-mark";
import { LinkLamp } from "@/components/shell/link-lamp";
import { CloseIcon, MenuIcon, SignOutIcon } from "@/components/shell/icons";

type NavLink = { href: string; label: string };
type NavGroup = { label?: string; links: NavLink[] };

const committeeNav: NavGroup[] = [
  {
    links: [
      { href: "/admin", label: "Overview" },
      { href: "/admin/requests", label: "Requests" },
    ],
  },
  {
    label: "Money",
    links: [
      { href: "/admin/diesel", label: "Diesel fund" },
      { href: "/admin/service-charge", label: "Service charge" },
      { href: "/admin/reports", label: "Reports" },
    ],
  },
  {
    label: "Estate",
    links: [
      { href: "/admin/units", label: "Units" },
      { href: "/admin/residents", label: "Residents" },
      { href: "/admin/facility", label: "Facility" },
      { href: "/admin/notices", label: "Notices" },
    ],
  },
  {
    label: "Your home",
    links: [
      { href: "/my", label: "My page" },
      { href: "/household", label: "Household" },
    ],
  },
];

const facilityManagerNav: NavGroup[] = [
  { links: [{ href: "/admin/requests", label: "Requests" }] },
  { label: "Your home", links: [{ href: "/my", label: "My page" }] },
];

const ROLE_LABEL: Record<ResidentRole, string> = {
  chairman: "Chairman",
  secretary: "Secretary",
  treasurer: "Treasurer",
  facility_manager: "Facility manager",
  resident: "Resident",
};

function isActive(href: string, pathname: string) {
  if (href === "/admin" || href === "/my") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav({
  estateName,
  role,
}: {
  estateName: string;
  role: ResidentRole;
}) {
  const groups = isCommittee(role) ? committeeNav : facilityManagerNav;
  const pathname = usePathname();
  // The phone menu is open only for the page it was opened on, so it
  // closes by itself after navigating.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const brand = (
    <Link
      href={groups[0].links[0].href}
      className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70"
    >
      <EstateMark className="h-8 w-8 shrink-0" />
      <span className="min-w-0">
        <span className="block truncate font-display text-[1.05rem] leading-tight font-semibold tracking-[-0.01em] text-[#f4faf7]">
          {estateName}
        </span>
        <span className="block text-xs text-[#8fb3a4]">{ROLE_LABEL[role]}</span>
      </span>
    </Link>
  );

  return (
    <div className="sticky top-0 z-30 bg-night text-[#cfe3d9] print:hidden md:h-dvh md:w-64 md:shrink-0">
      {/* Phone bar */}
      <div className="flex h-14 items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)] md:hidden">
        {brand}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="rounded-md p-2 text-[#cfe3d9] hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70"
          aria-expanded={open}
          aria-controls="admin-menu"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      <aside
        id="admin-menu"
        className={`${
          open ? "flex" : "hidden"
        } max-h-[calc(100dvh-3.5rem)] flex-col overflow-y-auto border-t border-white/10 px-3 pt-3 pb-5 md:flex md:h-full md:max-h-none md:border-t-0 md:px-4 md:pt-6`}
      >
        <div className="mb-7 hidden px-2 md:block">{brand}</div>

        <nav aria-label="Admin" className="flex flex-col gap-5">
          {groups.map((group, gi) => (
            <div key={group.label ?? gi}>
              {group.label && (
                <p className="mb-1 px-3 text-xs font-medium text-[#6f978a]">
                  {group.label}
                </p>
              )}
              <ul className="flex flex-col gap-0.5">
                {group.links.map((link) => {
                  const active = isActive(link.href, pathname);
                  return (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.95rem] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70 md:py-2 ${
                          active
                            ? "bg-white/10 font-medium text-white"
                            : "hover:bg-white/5 hover:text-white active:bg-white/15"
                        }`}
                      >
                        <LinkLamp active={active} />
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <form action="/auth/signout" method="post" className="mt-6 md:mt-auto md:pt-6">
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[0.95rem] text-[#8fb3a4] transition-colors hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lamp/70 md:py-2"
          >
            <SignOutIcon className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </aside>
    </div>
  );
}
