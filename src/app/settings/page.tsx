"use client";

import * as React from "react";
import Link from "next/link";
import {
  Cloud,
  Download,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { notoDB } from "@/lib/db/indexed-db";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const {
    settings,
    session,
    updateSettings,
    disconnectGoogle,
    pullFromGoogleDrive,
  } = useWorkspace();
  const [syncMessage, setSyncMessage] = React.useState<string | null>(null);
  const [pulling, setPulling] = React.useState(false);

  const handlePull = async () => {
    setPulling(true);
    setSyncMessage(null);
    const res = await pullFromGoogleDrive();
    setPulling(false);
    if (res.error) {
      setSyncMessage(`Error: ${res.error}`);
    } else {
      setSyncMessage(
        `Synced with Google Drive — imported ${res.imported}, updated ${res.updated}.`
      );
    }
  };

  const handleExport = async () => {
    const backup = await notoDB.exportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `noto-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-8 sm:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
          Settings
        </h1>
        <p className="mt-0.5 text-xs text-text-muted">
          Appearance, editor preferences, Google Drive sync, and backups
        </p>
      </div>

      {/* Google Drive Account */}
      <section className="space-y-4 rounded-lg border border-border-subtle bg-surface p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cloud className="mt-0.5 h-5 w-5 text-text-secondary" />
            <div>
              <h2 className="text-sm font-semibold text-text-primary">
                Google Drive
              </h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                {session.authenticated
                  ? `Connected as ${session.user?.name} (${session.user?.email})`
                  : session.configured
                    ? "Connect your Google account to sync native Google Docs."
                    : "OAuth credentials are not configured on the server yet. See README.md and .env.example."}
              </p>
            </div>
          </div>

          {session.authenticated ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void disconnectGoogle()}
            >
              <LogOut className="h-3.5 w-3.5" />
              Disconnect
            </Button>
          ) : (
            <Link href="/auth">
              <Button variant="primary" size="sm">
                Connect
              </Button>
            </Link>
          )}
        </div>

        {session.authenticated ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <div className="text-xs text-text-secondary">
              Pull existing Noto-managed documents from your Google Drive.
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={pulling}
              onClick={() => void handlePull()}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${pulling ? "animate-spin" : ""}`}
              />
              {pulling ? "Syncing…" : "Sync from Drive"}
            </Button>
          </div>
        ) : null}

        {syncMessage ? (
          <p className="text-xs text-text-secondary">{syncMessage}</p>
        ) : null}
      </section>

      {/* Appearance */}
      <section className="space-y-4 rounded-lg border border-border-subtle bg-surface p-5">
        <h2 className="text-sm font-semibold text-text-primary">Appearance</h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-text-primary">Theme</p>
            <p className="text-xs text-text-muted">
              Choose light, dark, or match your system preference
            </p>
          </div>
          <div className="flex gap-1 rounded-md border border-border-subtle bg-canvas p-1">
            {(
              [
                { value: "light", label: "Light", icon: Sun },
                { value: "dark", label: "Dark", icon: Moon },
                { value: "system", label: "System", icon: Monitor },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void updateSettings({ theme: opt.value })}
                  className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    settings.theme === opt.value
                      ? "bg-surface text-text-primary shadow-xs"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Editor */}
      <section className="space-y-4 rounded-lg border border-border-subtle bg-surface p-5">
        <h2 className="text-sm font-semibold text-text-primary">Editor</h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-text-primary">Typography</p>
            <p className="text-xs text-text-muted">
              Choose the default writing font
            </p>
          </div>
          <div className="flex gap-1 rounded-md border border-border-subtle bg-canvas p-1">
            {(["sans", "serif"] as const).map((font) => (
              <button
                key={font}
                type="button"
                onClick={() => void updateSettings({ editorFont: font })}
                className={`rounded px-3 py-1 text-xs font-medium capitalize ${
                  settings.editorFont === font
                    ? "bg-surface text-text-primary shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {font}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div>
            <p className="text-xs font-medium text-text-primary">
              Writing width
            </p>
            <p className="text-xs text-text-muted">
              Comfortable reading width or wider layout for tables
            </p>
          </div>
          <div className="flex gap-1 rounded-md border border-border-subtle bg-canvas p-1">
            {(["comfortable", "wide"] as const).map((width) => (
              <button
                key={width}
                type="button"
                onClick={() => void updateSettings({ editorWidth: width })}
                className={`rounded px-3 py-1 text-xs font-medium capitalize ${
                  settings.editorWidth === width
                    ? "bg-surface text-text-primary shadow-xs"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {width}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <div>
            <p className="text-xs font-medium text-text-primary">
              Auto-sync with Google Drive
            </p>
            <p className="text-xs text-text-muted">
              Automatically push debounced changes when signed in
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.autoSyncEnabled}
            onChange={(e) =>
              void updateSettings({ autoSyncEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-accent"
          />
        </div>
      </section>

      {/* Local Backup */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border-subtle bg-surface p-5">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">
            Local backup
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            Export all documents, folders, and settings from IndexedDB as JSON
          </p>
        </div>
        <Button variant="secondary" onClick={() => void handleExport()}>
          <Download className="h-4 w-4" />
          Export JSON
        </Button>
      </section>
    </div>
  );
}
