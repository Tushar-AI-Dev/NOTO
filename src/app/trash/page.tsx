"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export default function TrashPage() {
  const { ready, documents, deleteDocumentPermanently } = useWorkspace();
  const trashed = documents.filter((d) => Boolean(d.deletedAt));

  const emptyTrash = async () => {
    const confirmed = window.confirm(
      `Permanently delete all ${trashed.length} document(s) in Trash? This cannot be undone.`
    );
    if (!confirmed) return;
    for (const doc of trashed) {
      await deleteDocumentPermanently(doc.id);
    }
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading trash…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            Trash
          </h1>
          <p className="mt-0.5 text-xs text-text-muted">
            Restore deleted documents or remove them permanently
          </p>
        </div>

        {trashed.length > 0 ? (
          <Button variant="danger" onClick={() => void emptyTrash()}>
            <Trash2 className="h-4 w-4" />
            Empty trash
          </Button>
        ) : null}
      </div>

      {trashed.length === 0 ? (
        <EmptyState
          icon={<Trash2 className="h-5 w-5" />}
          title="Trash is empty"
          description="Deleted documents will appear here until you restore or permanently delete them."
        />
      ) : (
        <DocumentList documents={trashed} trashMode />
      )}
    </div>
  );
}
