"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Folder as FolderIcon, FolderPlus, Plus } from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { FolderModal } from "@/components/folders/folder-modal";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function ProfessionalWorkspacePage() {
  const router = useRouter();
  const { ready, documents, folders, createDocument } = useWorkspace();
  const [folderModalOpen, setFolderModalOpen] = React.useState(false);

  const docs = documents.filter(
    (d) => !d.deletedAt && d.workspace === "professional"
  );
  const rootFolders = folders.filter(
    (f) => !f.deletedAt && f.workspace === "professional" && !f.parentId
  );

  const handleNew = async () => {
    const doc = await createDocument({ workspace: "professional" });
    router.push(`/documents/${doc.id}`);
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading workspace…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            Professional
          </h1>
          <p className="mt-0.5 text-xs text-text-muted">
            Specs, meeting notes, reports, and work documentation
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => setFolderModalOpen(true)}>
            <FolderPlus className="h-4 w-4" />
            New folder
          </Button>
          <Button variant="primary" onClick={() => void handleNew()}>
            <Plus className="h-4 w-4" />
            New document
          </Button>
        </div>
      </div>

      {rootFolders.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Folders
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {rootFolders.map((folder) => (
              <Link
                key={folder.id}
                href={`/folders/${folder.id}`}
                className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm font-medium text-text-primary hover:border-border-strong"
              >
                <FolderIcon className="h-4 w-4 text-text-muted" />
                <span className="truncate">{folder.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Documents
        </h2>
        {docs.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="h-5 w-5" />}
            title="No professional documents yet"
            description="Draft proposals, team notes, and technical docs with clean Google Drive mirroring."
            action={
              <Button variant="primary" onClick={() => void handleNew()}>
                <Plus className="h-4 w-4" />
                Create document
              </Button>
            }
          />
        ) : (
          <DocumentList documents={docs} />
        )}
      </section>

      <FolderModal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        workspace="professional"
      />
    </div>
  );
}
