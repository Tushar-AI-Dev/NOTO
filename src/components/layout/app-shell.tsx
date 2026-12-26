"use client";

import * as React from "react";
import { Menu, Moon, Sun, WifiOff, X } from "lucide-react";
import { Sidebar } from "./sidebar";
import { useTheme } from "./theme-provider";
import { useWorkspace } from "@/components/workspace/workspace-provider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { resolvedTheme, setTheme } = useTheme();
  const { online } = useWorkspace();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-border-subtle md:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col border-r border-border-subtle bg-surface">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-2.5 top-3 rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-primary"
            >
              <X className="h-4 w-4" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top utility bar on mobile + offline notice */}
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle bg-canvas/80 px-3 backdrop-blur-xs md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-md p-1.5 text-text-secondary hover:bg-surface-hover"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold tracking-tight text-text-primary">
            Noto
          </span>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
            className="rounded-md p-1.5 text-text-secondary hover:bg-surface-hover"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </header>

        {!online ? (
          <div className="flex items-center justify-center gap-2 border-b border-warning/20 bg-warning/10 px-4 py-1.5 text-xs font-medium text-warning">
            <WifiOff className="h-3.5 w-3.5" />
            <span>You are offline. Edits are saved locally and will sync when reconnected.</span>
          </div>
        ) : null}

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
