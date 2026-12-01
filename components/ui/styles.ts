/**
 * Shared class strings for the estate UI. Plain strings (not components) so
 * they work on <Link>, <a>, <button> and inside client or server components.
 */
const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-50 dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-950";

export const buttonPrimary = `inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 ${focus}`;

export const buttonSecondary = `inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 ${focus}`;

export const textLink = `rounded-sm font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400 ${focus}`;

export const field =
  "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-base text-zinc-900 placeholder:text-zinc-400 transition-[border-color,box-shadow] focus:border-emerald-600 focus:shadow-[0_0_0_4px_rgba(5,150,105,0.14)] focus:outline-none disabled:opacity-60 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-400";

export const fieldLabel =
  "mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300";

export const panel =
  "rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900";
