"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import { sendNoticeToResidents } from "@/lib/actions/email";
import { buttonPrimary, field, fieldLabel, panel } from "@/components/ui/styles";
import { plural } from "@/lib/plural";

interface Notice {
  id: string;
  title: string;
  body: string;
  created_at: string;
  created_at_formatted: string;
}

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-900";

const smallButton = `inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${focusRing}`;

const smallSecondary = `${smallButton} border border-zinc-300 bg-white text-zinc-800 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800`;

const smallGhost = `${smallButton} text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white`;

const smallDanger = `${smallButton} text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-400/10`;

const buttonGhost = `rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white ${focusRing}`;

export function NoticesView({ notices }: { notices: Notice[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start">
      <section
        className={`${panel} p-5 md:p-6 lg:sticky lg:top-6`}
        aria-labelledby="new-notice-heading"
      >
        <h2 id="new-notice-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          New notice
        </h2>
        <p className="mt-1 mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          Residents see it on their home page as soon as you post it.
        </p>
        <NoticeComposer onCreated={() => router.refresh()} />
      </section>

      <section aria-labelledby="posted-notices-heading">
        <h2
          id="posted-notices-heading"
          className="mb-3 flex items-baseline gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Posted notices
          {notices.length > 0 && (
            <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
              {plural(notices.length, "notice")}
            </span>
          )}
        </h2>

        {notices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
            <p className="font-medium text-zinc-900 dark:text-zinc-100">No notices yet</p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Notices you post will appear here, newest first.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {notices.map((notice) => (
              <li key={notice.id}>
                {editingId === notice.id ? (
                  <EditNoticeForm
                    notice={notice}
                    onSaved={() => {
                      setEditingId(null);
                      router.refresh();
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <article
                    className={`${panel} p-5`}
                    aria-labelledby={`notice-${notice.id}-title`}
                  >
                    <h3
                      id={`notice-${notice.id}-title`}
                      className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      {notice.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      Posted <time dateTime={notice.created_at}>{notice.created_at_formatted}</time>
                    </p>
                    <p className="mt-3 max-w-[70ch] text-[0.95rem] leading-relaxed whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                      {notice.body}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <EmailNoticeButton noticeId={notice.id} noticeTitle={notice.title} />
                      <button
                        type="button"
                        onClick={() => setEditingId(notice.id)}
                        className={smallGhost}
                      >
                        Edit
                        <span className="sr-only"> {notice.title}</span>
                      </button>
                      <DeleteNoticeButton
                        noticeId={notice.id}
                        noticeTitle={notice.title}
                        onDeleted={() => router.refresh()}
                      />
                    </div>
                  </article>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EmailNoticeButton({
  noticeId,
  noticeTitle,
}: {
  noticeId: string;
  noticeTitle: string;
}) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const result = await sendNoticeToResidents(noticeId);
      if (result.success) {
        toast.success("Notice emailed to all residents");
      } else {
        toast.error(
          typeof result.error === "string"
            ? result.error
            : "Couldn't send the emails. Check your connection and try again."
        );
      }
    } catch {
      toast.error("Couldn't send the emails. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button type="button" onClick={handleClick} disabled={loading} className={smallSecondary}>
      <svg
        viewBox="0 0 16 16"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        aria-hidden="true"
      >
        <rect x="2" y="3.5" width="12" height="9" rx="1.5" />
        <path d="m2.5 4.5 5.5 4 5.5-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {loading ? "Sending…" : "Email to residents"}
      <span className="sr-only">: {noticeTitle}</span>
    </button>
  );
}

function NoticeComposer({ onCreated }: { onCreated: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from("notices").insert({
        title: title.trim(),
        body: body.trim(),
        posted_by: user?.id ?? null,
      });
      if (error) throw error;
      toast.success("Notice posted");
      setTitle("");
      setBody("");
      onCreated();
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't post the notice. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="new-notice-title" className={fieldLabel}>
          Title
        </label>
        <input
          id="new-notice-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={field}
          placeholder="For example, water supply off on Saturday"
          disabled={loading}
          required
        />
      </div>
      <div>
        <label htmlFor="new-notice-body" className={fieldLabel}>
          Message
        </label>
        <textarea
          id="new-notice-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={`${field} min-h-44 resize-y leading-relaxed`}
          placeholder="What residents need to know, when it happens and who to contact."
          rows={8}
          disabled={loading}
          required
        />
      </div>
      <button type="submit" disabled={loading} className={`${buttonPrimary} w-full sm:w-auto`}>
        {loading ? "Posting…" : "Post notice"}
      </button>
    </form>
  );
}

function EditNoticeForm({
  notice,
  onSaved,
  onCancel,
}: {
  notice: Notice;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(notice.title);
  const [body, setBody] = useState(notice.body);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("notices")
        .update({ title: title.trim(), body: body.trim() })
        .eq("id", notice.id);
      if (error) throw error;
      toast.success("Notice updated");
      onSaved();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't save your changes. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const titleId = `edit-notice-${notice.id}-title`;
  const bodyId = `edit-notice-${notice.id}-body`;

  return (
    <div className={`${panel} p-5 ring-2 ring-emerald-600/30 dark:ring-emerald-400/30`}>
      <form onSubmit={handleSubmit} className="space-y-4" aria-label={`Edit ${notice.title}`}>
        <div>
          <label htmlFor={titleId} className={fieldLabel}>
            Title
          </label>
          <input
            id={titleId}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${field} font-semibold`}
            disabled={loading}
            required
          />
        </div>
        <div>
          <label htmlFor={bodyId} className={fieldLabel}>
            Message
          </label>
          <textarea
            id={bodyId}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`${field} min-h-40 resize-y leading-relaxed`}
            rows={7}
            disabled={loading}
            required
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={loading} className={buttonPrimary}>
            {loading ? "Saving…" : "Save changes"}
          </button>
          <button type="button" onClick={onCancel} className={buttonGhost}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

function DeleteNoticeButton({
  noticeId,
  noticeTitle,
  onDeleted,
}: {
  noticeId: string;
  noticeTitle: string;
  onDeleted: () => void;
}) {
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (!confirm(`Delete "${noticeTitle}"? Residents will no longer see it.`)) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("notices").delete().eq("id", noticeId);
      if (error) throw error;
      toast.success("Notice deleted");
      onDeleted();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't delete the notice. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <button type="button" onClick={handleDelete} disabled={loading} className={`${smallDanger} ml-auto`}>
      {loading ? "Deleting…" : "Delete"}
      <span className="sr-only"> {noticeTitle}</span>
    </button>
  );
}
