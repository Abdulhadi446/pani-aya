"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Info,
  Loader2,
  Share2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useDict } from "@/components/dictionary-provider";
import { buildComplaintShareText, whatsappUrl } from "@/lib/share";
import type { ComplaintResult, Lang } from "@/lib/types";

/**
 * Complaint drafting panel: resident chooses English or Urdu, adds optional
 * detail, gets an editable draft (Gemini with template fallback) and copies or
 * shares it. Nothing is ever submitted automatically.
 */
export function ComplaintDrafter({ slug, defaultLang }: { slug: string; defaultLang: Lang }) {
  const { dict } = useDict();
  const [complaintLang, setComplaintLang] = useState<Lang>(defaultLang);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ComplaintResult | null>(null);
  const [edited, setEdited] = useState(false);
  const [copied, setCopied] = useState(false);

  async function draftComplaint() {
    setLoading(true);
    setError(null);
    setCopied(false);
    setEdited(false);
    try {
      const res = await fetch("/api/ai/complaint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          language: complaintLang,
          note: note.trim() ? note.trim() : undefined,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { complaint?: ComplaintResult; error?: string }
        | null;
      if (!res.ok || !json?.complaint) {
        const code = json?.error ?? "";
        const table = dict.errors as Record<string, string>;
        if (code === "note_too_long") setError(dict.complaint.noteTooLong);
        else if (code === "rate_limited") setError(dict.errors.rate_limited);
        else if (code && table[code]) setError(table[code]);
        else setError(dict.complaint.failed);
        return;
      }
      setDraft(json.complaint);
    } catch {
      setError(dict.errors.network);
    } finally {
      setLoading(false);
    }
  }

  function updateSubject(value: string) {
    setDraft((d) => (d ? { ...d, subject: value } : d));
    setEdited(true);
    setCopied(false);
  }

  function updateBody(value: string) {
    setDraft((d) => (d ? { ...d, body: value } : d));
    setEdited(true);
    setCopied(false);
  }

  async function copyDraft() {
    if (!draft) return;
    const text = `${draft.subject}\n\n${draft.body}`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (!ok) throw new Error("copy failed");
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(dict.complaint.copyFailed);
    }
  }

  function shareDraft() {
    if (!draft) return;
    const url = `${window.location.origin}/areas/${slug}`;
    const text = buildComplaintShareText(complaintLang, draft.subject, draft.body, url);
    window.open(whatsappUrl(text), "_blank", "noopener,noreferrer");
  }

  return (
    <section
      aria-labelledby="complaint-heading"
      className="overflow-hidden rounded-3xl border border-line bg-card shadow-[0_1px_0_rgba(14,36,48,0.04)]"
    >
      <div className="border-b border-line bg-teal-soft/40 px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="complaint-heading" className="text-lg font-extrabold tracking-tight text-ink">
              {dict.complaint.heading}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">{dict.complaint.body}</p>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        {/* Language choice */}
        <div>
          <p className="text-sm font-bold text-ink">{dict.complaint.languageLabel}</p>
          <div role="group" aria-label={dict.complaint.languageLabel} className="mt-2 inline-flex rounded-full border border-line bg-paper/60 p-1">
            {(["en", "ur"] as const).map((code) => {
              const active = complaintLang === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setComplaintLang(code)}
                  className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition ${
                    active ? "bg-teal text-white shadow-sm" : "text-ink/75 hover:text-teal"
                  } ${code === "ur" ? "font-urdu text-base" : ""}`}
                >
                  {code === "en" ? dict.complaint.langEnglish : dict.complaint.langUrdu}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional detail */}
        <div>
          <label htmlFor="complaint-note" className="block text-sm font-bold text-ink">
            {dict.complaint.noteLabel}
          </label>
          <textarea
            id="complaint-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={280}
            rows={2}
            placeholder={dict.complaint.notePlaceholder}
            className="field mt-1.5 resize-y"
          />
          <div className="mt-1.5 flex items-start justify-between gap-3 text-xs text-muted">
            <p className="flex items-start gap-1.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {dict.complaint.notePrivacy}
            </p>
            <span className="shrink-0 font-semibold tabular-nums" dir="ltr">
              {note.length}/280
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={draftComplaint}
          disabled={loading}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal px-5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-dark disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {dict.complaint.drafting}
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" aria-hidden="true" />
              {dict.complaint.button}
            </>
          )}
        </button>

        <div aria-live="polite">
          {error ? (
            <p role="alert" className="mt-1 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm font-semibold text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          ) : null}
        </div>

        {draft ? (
          <div className="space-y-3 rounded-2xl border border-line bg-paper/50 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  draft.source === "gemini"
                    ? "border-teal/25 bg-teal-soft text-teal"
                    : "border-amber/30 bg-amber-soft text-amber-strong"
                }`}
              >
                {draft.source === "gemini" ? (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {draft.source === "gemini" ? dict.complaint.sourceGemini : dict.complaint.sourceFallback}
              </span>
              {edited ? (
                <span className="text-[11px] font-semibold text-muted">·</span>
              ) : null}
            </div>

            <div>
              <label htmlFor="complaint-subject" className="block text-xs font-bold uppercase tracking-wide text-muted">
                {dict.complaint.subjectLabel}
              </label>
              <input
                id="complaint-subject"
                type="text"
                value={draft.subject}
                onChange={(e) => updateSubject(e.target.value)}
                dir={complaintLang === "ur" ? "rtl" : "ltr"}
                className="field mt-1 font-semibold"
              />
            </div>

            <div>
              <label htmlFor="complaint-body" className="block text-xs font-bold uppercase tracking-wide text-muted">
                {dict.complaint.bodyLabel}
              </label>
              <textarea
                id="complaint-body"
                value={draft.body}
                onChange={(e) => updateBody(e.target.value)}
                rows={16}
                dir={complaintLang === "ur" ? "rtl" : "ltr"}
                lang={complaintLang}
                className={`field mt-1 resize-y leading-relaxed ${
                  complaintLang === "ur" ? "font-urdu text-[17px] leading-[2.05]" : "text-sm"
                }`}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyDraft}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-bold text-ink transition hover:border-teal hover:text-teal"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? dict.complaint.copied : dict.complaint.copy}
              </button>
              <button
                type="button"
                onClick={shareDraft}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-green/30 bg-green-soft px-4 text-sm font-bold text-green transition hover:border-green"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                {dict.complaint.shareWhatsApp}
              </button>
            </div>

            <p className="flex items-start gap-2 rounded-xl border border-amber/25 bg-amber-soft/50 px-3 py-2.5 text-xs leading-relaxed text-ink/80">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-strong" aria-hidden="true" />
              {dict.complaint.disclaimer}
            </p>
          </div>
        ) : (
          <p className="flex items-start gap-2 rounded-xl border border-line/80 bg-paper/40 px-3 py-2.5 text-xs leading-relaxed text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {dict.complaint.disclaimer}
          </p>
        )}
      </div>
    </section>
  );
}
