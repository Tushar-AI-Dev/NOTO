"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import type { ConflictInfo } from "@/lib/types";
import { formatFullDate, getExcerpt } from "@/lib/utils";

interface ConflictDialogProps {
  conflict: ConflictInfo | null;
  localTitle: string;
  localPlainText: string;
  onKeepLocal: () => void;
  onAcceptRemote: () => void;
  onClose: () => void;
}

export function ConflictDialog({
  conflict,
  localTitle,
  localPlainText,
  onKeepLocal,
  onAcceptRemote,
  onClose,
}: ConflictDialogProps) {
  if (!conflict) return null;

  return (
    <Modal
      open={Boolean(conflict)}
      onClose={onClose}
      title="Sync conflict detected"
      description="This document was updated in Google Docs after your last sync. Choose which version to keep so no work is silently overwritten."
      className="max-w-xl"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-border-subtle bg-canvas p-3">
          <p className="text-xs font-semibold text-text-primary">Your local copy</p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            Updated {formatFullDate(conflict.localUpdatedAt)}
          </p>
          <p className="mt-2 truncate text-xs font-medium text-text-primary">
            {localTitle}
          </p>
          <p className="mt-1 line-clamp-4 text-xs text-text-secondary">
            {getExcerpt(localPlainText, 240)}
          </p>
        </div>

        <div className="rounded-md border border-border-subtle bg-canvas p-3">
          <p className="text-xs font-semibold text-text-primary">Google Docs copy</p>
          <p className="mt-0.5 text-[11px] text-text-muted">
            Modified {formatFullDate(conflict.remoteModifiedTime)}
          </p>
          <p className="mt-2 truncate text-xs font-medium text-text-primary">
            {conflict.remoteTitle}
          </p>
          <p className="mt-1 line-clamp-4 text-xs text-text-secondary">
            {getExcerpt(conflict.remotePlainText, 240)}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Decide later
        </Button>
        <Button variant="secondary" onClick={onAcceptRemote}>
          Use Google Docs version
        </Button>
        <Button variant="primary" onClick={onKeepLocal}>
          Overwrite with local copy
        </Button>
      </div>
    </Modal>
  );
}
