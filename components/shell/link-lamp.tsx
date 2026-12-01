"use client";

import { useLinkStatus } from "next/link";
import { NavLamp } from "@/components/shell/estate-mark";

/**
 * Nav-item lamp that lights the moment its link is tapped (while the page
 * loads), not only once the new page has arrived. Must sit inside a <Link>.
 */
export function LinkLamp({ active }: { active: boolean }) {
  const { pending } = useLinkStatus();
  return <NavLamp on={active || pending} pending={pending && !active} />;
}

/** Bottom-tab contents: icon, label and top indicator, lit while pending too. */
export function TabContents({
  active,
  label,
  icon,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
}) {
  const { pending } = useLinkStatus();
  const on = active || pending;
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute top-0 h-[3px] w-8 rounded-b-full transition-colors ${
          on ? "bg-emerald-600 dark:bg-emerald-400" : "bg-transparent"
        } ${pending && !active ? "animate-pulse motion-reduce:animate-none" : ""}`}
      />
      <span
        className={`flex flex-col items-center gap-1 transition-colors ${
          on
            ? "text-emerald-700 dark:text-emerald-400"
            : "text-zinc-500 group-hover:text-zinc-800 dark:text-zinc-400 dark:group-hover:text-zinc-200"
        }`}
      >
        {icon}
        {label}
      </span>
    </>
  );
}
