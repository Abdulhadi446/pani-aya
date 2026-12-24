"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2, Lock, LogIn } from "lucide-react";
import { useDict } from "@/components/dictionary-provider";

export function AdminLoginForm() {
  const { dict } = useDict();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!password || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.replace("/admin");
        router.refresh();
        return;
      }
      if (res.status === 429) setError(dict.admin.loginRateLimited);
      else if (res.status === 401) setError(dict.admin.loginError);
      else if (res.status === 400) setError(dict.errors.invalid_input);
      else setError(dict.errors.server_error);
    } catch {
      setError(dict.errors.network);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-teal hover:underline"
      >
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
        {dict.admin.backingHome}
      </Link>

      <div className="mt-4 overflow-hidden rounded-3xl border border-line bg-card shadow-[0_18px_50px_-30px_rgba(14,36,48,0.45)]">
        <div className="h-1.5 w-full bg-teal" aria-hidden="true" />
        <div className="p-6 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-soft text-teal">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-teal">{dict.admin.adminBadge}</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {dict.admin.loginTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{dict.admin.loginSubtitle}</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-password" className="block text-sm font-bold text-ink">
                {dict.admin.passwordLabel}
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={dict.admin.passwordPlaceholder}
                className="field mt-1.5"
                autoFocus
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm font-semibold text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting || password.length === 0}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal px-5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {dict.admin.loggingIn}
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  {dict.admin.loginButton}
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-xs leading-relaxed text-muted">{dict.footer.disclaimer}</p>
        </div>
      </div>
    </div>
  );
}
