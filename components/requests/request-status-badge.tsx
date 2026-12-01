import type { ResidentRequestStatus } from "@/lib/actions/requests";

const styles: Record<ResidentRequestStatus, { pill: string; dot: string }> = {
  open: {
    pill: "bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/20",
    dot: "bg-amber-500",
  },
  in_progress: {
    pill: "bg-sky-50 text-sky-900 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-200 dark:ring-sky-400/20",
    dot: "bg-sky-500",
  },
  closed: {
    pill: "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    dot: "bg-zinc-400",
  },
};

export const REQUEST_STATUS_LABEL: Record<ResidentRequestStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  closed: "Closed",
};

export function RequestStatusBadge({ status }: { status: ResidentRequestStatus }) {
  const s = styles[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.pill}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {REQUEST_STATUS_LABEL[status]}
    </span>
  );
}

/** Open → In progress → Closed, with the current step lit. */
export function RequestProgress({ status }: { status: ResidentRequestStatus }) {
  const steps: ResidentRequestStatus[] = ["open", "in_progress", "closed"];
  const current = steps.indexOf(status);
  const copy: Record<ResidentRequestStatus, string> = {
    open: "Sent to facility management",
    in_progress: "Being worked on",
    closed: "Done",
  };
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Request progress">
      {steps.map((step, i) => {
        const reached = i <= current;
        return (
          <li key={step} aria-current={i === current ? "step" : undefined}>
            <span
              aria-hidden="true"
              className={`block h-1.5 rounded-full ${
                reached ? "bg-emerald-600 dark:bg-emerald-400" : "bg-zinc-200 dark:bg-zinc-800"
              }`}
            />
            <span
              className={`mt-2 block text-sm font-medium ${
                reached ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-400 dark:text-zinc-500"
              }`}
            >
              {REQUEST_STATUS_LABEL[step]}
            </span>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">{copy[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}
