"use client";

import { buttonPrimary } from "@/components/ui/styles";

/** Opens the browser print dialog; hidden on the printed page itself. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`${buttonPrimary} print:hidden`}
    >
      <svg
        viewBox="0 0 16 16"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        aria-hidden="true"
      >
        <path
          d="M4.5 6V2.5h7V6M4.5 11.5h-2v-5h11v5h-2M4.5 9.5h7v4h-7z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Print for AGM
    </button>
  );
}
