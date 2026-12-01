"use client";

import { useState } from "react";
import Link from "next/link";
import {
  createResidentRequest,
  type CreateRequestWhatsAppLink,
} from "@/lib/actions/requests";
import { buttonPrimary, buttonSecondary, field, fieldLabel } from "@/components/ui/styles";

export function NewRequestForm() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    id: string;
    whatsappLinks: CreateRequestWhatsAppLink[];
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await createResidentRequest(title, body);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setDone({ id: result.id, whatsappLinks: result.whatsappLinks });
      setTitle("");
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the request. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div role="status">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white">
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h3 className="text-lg font-semibold">Request sent</h3>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Facility management has been emailed.
          {done.whatsappLinks.length > 0 &&
            " For anything urgent, message them on WhatsApp too."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {done.whatsappLinks.map((link, i) => (
            <a
              key={`${link.label}-${i}`}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-[#06301a] transition-colors hover:bg-[#20bd5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
            >
              {link.label}
            </a>
          ))}
          <Link href={`/my/requests/${done.id}`} className={buttonSecondary}>
            View request
          </Link>
          <button type="button" onClick={() => setDone(null)} className={buttonSecondary}>
            Send another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="req-title" className={fieldLabel}>
          What&apos;s the problem?
        </label>
        <input
          id="req-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={200}
          placeholder="e.g. Kitchen tap is leaking"
          className={field}
          disabled={loading}
        />
      </div>
      <div>
        <label htmlFor="req-body" className={fieldLabel}>
          Details
        </label>
        <textarea
          id="req-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          rows={5}
          placeholder="Where is it, when did it start, and when are you home?"
          className={`${field} resize-y`}
          disabled={loading}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading} className={`${buttonPrimary} w-full sm:w-auto`}>
        {loading ? "Sending request…" : "Send request"}
      </button>
    </form>
  );
}
