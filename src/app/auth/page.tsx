"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { Button } from "@/components/ui/button";

function AuthContent() {
  const searchParams = useSearchParams();
  const error = searchParams.get("error");
  const { session } = useWorkspace();

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-xl border border-border-subtle bg-surface p-7">
        <div className="mb-5 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-sm font-bold text-canvas">
            N
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-text-primary">
              Connect Google Drive
            </h1>
            <p className="text-xs text-text-muted">
              Store your Noto documents as native Google Docs
            </p>
          </div>
        </div>

        {error ? (
          <div className="mb-4 flex items-start gap-2 rounded-md border border-danger/20 bg-danger/10 p-3 text-xs text-danger">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">Authentication attempt failed: {error}</p>
              {error === "invalid_oauth_state" ? (
                <p className="mt-1 opacity-90">
                  The OAuth state cookie was missing or did not match. This can
                  happen if sign-in started in one browser and redirected back to
                  another, or if the link expired.
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {session.authenticated ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-md border border-success/20 bg-success/10 p-3 text-xs text-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">
                  {error
                    ? `Existing session active: ${session.user?.name}`
                    : `Connected as ${session.user?.name}`}
                </p>
                <p className="opacity-80">{session.user?.email}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Link href="/" className="block">
                <Button variant="primary" className="w-full">
                  Open workspace
                </Button>
              </Link>
              {error && session.configured ? (
                <a href="/api/auth/google" className="block">
                  <Button variant="secondary" className="w-full">
                    Try signing in again
                  </Button>
                </a>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {!session.configured ? (
              <div className="rounded-md border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-warning">
                <p className="font-semibold">Server OAuth not configured</p>
                <p className="mt-1">
                  To enable real Google Sign-In and Drive sync, copy{" "}
                  <code className="font-mono">.env.example</code> to{" "}
                  <code className="font-mono">.env.local</code> and add your{" "}
                  <code className="font-mono">GOOGLE_CLIENT_ID</code>,{" "}
                  <code className="font-mono">GOOGLE_CLIENT_SECRET</code>, and{" "}
                  <code className="font-mono">SESSION_SECRET</code>.
                </p>
              </div>
            ) : null}

            <div className="space-y-2.5 text-xs text-text-secondary">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                <span>
                  Requests only minimal{" "}
                  <code className="font-mono text-[11px]">drive.file</code>{" "}
                  permission — Noto can only access files it creates or manages.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
                <span>
                  OAuth tokens are encrypted server-side in HTTP-only cookies and
                  never exposed to browser JavaScript.
                </span>
              </div>
            </div>

            {session.configured ? (
              <a href="/api/auth/google" className="block">
                <Button variant="primary" size="lg" className="w-full">
                  Sign in with Google
                </Button>
              </a>
            ) : (
              <Button variant="primary" size="lg" className="w-full" disabled>
                Sign in with Google
              </Button>
            )}

            <div className="text-center">
              <Link
                href="/"
                className="text-xs text-text-muted hover:text-text-primary hover:underline"
              >
                Continue with local IndexedDB workspace
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-md px-6 py-20 text-center text-sm text-text-muted">
          Loading…
        </div>
      }
    >
      <AuthContent />
    </React.Suspense>
  );
}
