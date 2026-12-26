"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronRight,
  Folder as FolderIcon,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { FolderModal } from "@/components/folders/folder-modal";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { NotoFolder } from "@/lib/types";

export default function FolderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, folders, documents, createDocument, deleteFolder } =
    useWorkspace();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<NotoFolder | null>(null);

  const folder = folders.find((f) => f.id === params.id && !f.deletedAt);

  const breadcrumbs = React.useMemo(() => {
    const chain: NotoFolder[] = [];
    let current = folder;
    while (current) {
      chain.unshift(current);
      current = current.parentId
        ? folders.find((f) => f.id === current?.parentId)
        : undefined;
    }
    return chain;
  }, [folder, folders]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading folder…
      </div>
    );
  }

  if (!folder) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-lg font-semibold text-text-primary">
          Folder not found
        </h1>
        <div className="mt-4">
          <Link href="/">
            <Button variant="primary">Back to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const subfolders = folders.filter(
    (f) => !f.deletedAt && f.parentId === folder.id
  );
  const folderDocs = documents.filter(
    (d) => !d.deletedAt && d.folderId === folder.id
  );

  const handleNewDoc = async () => {
    const doc = await createDocument({
      workspace: folder.workspace,
      folderId: folder.id,
    });
    router.push(`/documents/${doc.id}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 sm:px-8">
      {/* Breadcrumbs */}
      <nav className="flex flex-wrap items-center gap-1 text-xs text-text-muted">
        <Link
          href={`/workspace/${folder.workspace}`}
          className="capitalize hover:text-text-primary"
        >
          {folder.workspace}
        </Link>
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.id}>
            <ChevronRight className="h-3.5 w-3.5" />
            {idx === breadcrumbs.length - 1 ? (
              <span className="font-medium text-text-primary">{crumb.name}</span>
            ) : (
              <Link
                href={`/folders/${crumb.id}`}
                className="hover:text-text-primary"
              >
                {crumb.name}
              </Link>
            )}
          </React.Fragment>
        ))}
      </nav>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FolderIcon className="h-6 w-6 text-text-secondary" />
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            {folder.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(folder);
              setModalOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Rename
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              void deleteFolder(folder.id).then(() =>
                router.push(`/workspace/${folder.workspace}`)
              );
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
          >
            <FolderPlus className="h-4 w-4" />
            Subfolder
          </Button>
          <Button variant="primary" onClick={() => void handleNewDoc()}>
            <Plus className="h-4 w-4" />
            New document
          </Button>
        </div>
      </div>

      {/* Subfolders */}
      {subfolders.length > 0 ? (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Subfolders
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {subfolders.map((sub) => (
              <Link
                key={sub.id}
                href={`/folders/${sub.id}`}
                className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm font-medium text-text-primary hover:border-border-strong"
              >
                <FolderIcon className="h-4 w-4 text-text-muted" />
                <span className="truncate">{sub.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Documents */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          Documents
        </h2>
        {folderDocs.length === 0 ? (
          <EmptyState
            icon={<FolderIcon className="h-5 w-5" />}
            title="This folder is empty"
            description="Create a new document or move an existing one into this folder."
            action={
              <Button variant="primary" onClick={() => void handleNewDoc()}>
                <Plus className="h-4 w-4" />
                New document
              </Button>
            }
          />
        ) : (
          <DocumentList documents={folderDocs} />
        )}
      </section>

      <FolderModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        workspace={folder.workspace}
        parentId={folder.id}
        editingFolder={editing}
      />
    </div>
  );
}
