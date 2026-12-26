"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  HardDrive,
  Loader2,
  RefreshCw,
} from "lucide-react";
import type { SyncStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SyncStatusPillProps {
  status: SyncStatus;
  error?: string | null;
  onRetry?: () => void;
  onResolveConflict?: () => void;
  compact?: boolean;
}

export function SyncStatusPill({
  status,
  error,
  onRetry,
  onResolveConflict,
  compact = false,
}: SyncStatusPillProps) {
  const config: Record<
    SyncStatus,
    { label: string; icon: React.ReactNode; className: string }
  > = {
    local: {
      label: "Local only",
      icon: <HardDrive className="h-3.5 w-3.5" />,
      className: "text-text-muted",
    },
    saving: {
      label: "Saving…",
      icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
      className: "text-text-secondary",
    },
    saved: {
      label: "Synced",
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      className: "text-success",
    },
    offline: {
      label: "Offline",
      icon: <CloudOff className="h-3.5 w-3.5" />,
      className: "text-warning",
    },
    error: {
      label: "Sync failed",
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
      className: "text-danger",
    },
    conflict: {
      label: "Conflict",
      icon: <AlertTriangle className="h-3.5 w-3.5" />,
      className: "text-warning",
    },
  };

  const current = config[status];

  return (
    <span
      title={error ?? current.label}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        current.className
      )}
    >
      {current.icon}
      {!compact ? <span>{current.label}</span> : null}
      {status === "error" && onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="ml-1 inline-flex items-center gap-1 underline underline-offset-2 hover:opacity-80"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      ) : null}
      {status === "conflict" && onResolveConflict ? (
        <button
          type="button"
          onClick={onResolveConflict}
          className="ml-1 underline underline-offset-2 hover:opacity-80"
        >
          Resolve
        </button>
      ) : null}
    </span>
  );
}
