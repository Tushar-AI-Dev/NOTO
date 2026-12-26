"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Files, LayoutGrid, List, Plus } from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function AllDocumentsPage() {
  const router = useRouter();
  const { ready, documents, createDocument } = useWorkspace();
  const [view, setView] = React.useState<"list" | "grid">("list");

  const activeDocs = React.useMemo(
    () =>
      documents
        .filter((d) => !d.deletedAt)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
    [documents]
  );

  const handleNew = async () => {
    const doc = await createDocument();
    router.push(`/documents/${doc.id}`);
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading documents…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            All documents
          </h1>
          <p className="mt-0.5 text-xs text-text-muted">
            {activeDocs.length}{" "}
            {activeDocs.length === 1 ? "document" : "documents"} across all workspaces
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border-subtle bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setView("list")}
              aria-label="List view"
              className={`rounded p-1.5 ${
                view === "list"
                  ? "bg-accent-subtle text-text-primary"
                  : "text-text-muted hover:text-text-primary"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              className={`rounded p-1.5 ${
                view === "grid"
                  ? "bg-accent-subtle text-text-primary"
                  : "text-text-muted hover:text-text-primary"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
          <Button variant="primary" onClick={() => void handleNew()}>
            <Plus className="h-4 w-4" />
            New document
          </Button>
        </div>
      </div>

      {activeDocs.length === 0 ? (
        <EmptyState
          icon={<Files className="h-5 w-5" />}
          title="No documents yet"
          description="Start your first note, draft, or specification."
          action={
            <Button variant="primary" onClick={() => void handleNew()}>
              <Plus className="h-4 w-4" />
              Create document
            </Button>
          }
        />
      ) : (
        <DocumentList documents={activeDocs} view={view} />
      )}
    </div>
  );
}
