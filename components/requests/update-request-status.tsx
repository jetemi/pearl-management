"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  updateResidentRequestStatus,
  type ResidentRequestStatus,
} from "@/lib/actions/requests";
import { REQUEST_STATUS_LABEL } from "@/components/requests/request-status-badge";
import { buttonPrimary } from "@/components/ui/styles";

const OPTIONS: { value: ResidentRequestStatus; label: string; hint: string }[] = [
  { value: "open", label: "Open", hint: "Not started yet" },
  { value: "in_progress", label: "In progress", hint: "Someone is on it" },
  { value: "closed", label: "Closed", hint: "Fixed or resolved" },
];

export function UpdateRequestStatus({
  requestId,
  current,
}: {
  requestId: string;
  current: ResidentRequestStatus;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(current);
  const [selected, setSelected] = useState(current);
  const [loading, setLoading] = useState(false);

  const unchanged = selected === status;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next = selected;
    if (next === status) return;
    setLoading(true);
    try {
      const result = await updateResidentRequestStatus(requestId, next);
      if (!result.success) {
        toast.error(result.error);
        router.refresh();
        return;
      }
      setStatus(next);
      toast.success(`Marked as ${REQUEST_STATUS_LABEL[next].toLowerCase()}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't update the status. Check your connection and try again."
      );
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset disabled={loading}>
        <legend className="sr-only">Request status</legend>
        <div className="grid gap-2">
          {OPTIONS.map((o) => {
            const isSelected = selected === o.value;
            const isCurrent = status === o.value;
            return (
              <label
                key={o.value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-white has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-70 dark:has-[:focus-visible]:ring-emerald-400 dark:has-[:focus-visible]:ring-offset-zinc-900 ${
                  isSelected
                    ? "border-emerald-600 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-400/10"
                    : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                }`}
              >
                <input
                  type="radio"
                  name={`status-${requestId}`}
                  value={o.value}
                  checked={isSelected}
                  onChange={() => setSelected(o.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                    isSelected
                      ? "border-emerald-600 dark:border-emerald-400"
                      : "border-zinc-300 dark:border-zinc-600"
                  }`}
                >
                  {isSelected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {o.label}
                  </span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">{o.hint}</span>
                </span>
                {isCurrent && (
                  <span className="shrink-0 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Current
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <button type="submit" disabled={loading || unchanged} className={`${buttonPrimary} w-full`}>
        {loading
          ? "Saving…"
          : unchanged
            ? "Choose a new status"
            : `Mark as ${REQUEST_STATUS_LABEL[selected].toLowerCase()}`}
      </button>
    </form>
  );
}
