"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  FilePlus2,
  Folder as FolderIcon,
  FolderPlus,
  Plus,
  Search,
  Star,
  User,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FolderModal } from "@/components/folders/folder-modal";
import type { WorkspaceType } from "@/lib/types";

export function DashboardView() {
  const router = useRouter();
  const { ready, documents, folders, session, createDocument } = useWorkspace();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [folderModalOpen, setFolderModalOpen] = React.useState(false);

  const activeDocs = React.useMemo(
    () => documents.filter((d) => !d.deletedAt),
    [documents]
  );

  const recentDocs = React.useMemo(
    () =>
      [...activeDocs]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
        .slice(0, 6),
    [activeDocs]
  );

  const favoriteDocs = React.useMemo(
    () => activeDocs.filter((d) => d.isFavorite).slice(0, 4),
    [activeDocs]
  );

  const personalCount = activeDocs.filter((d) => d.workspace === "personal").length;
  const professionalCount = activeDocs.filter(
    (d) => d.workspace === "professional"
  ).length;

  const activeFolders = folders.filter((f) => !f.deletedAt).slice(0, 6);

  const handleCreate = async (workspace: WorkspaceType) => {
    const doc = await createDocument({ workspace });
    router.push(`/documents/${doc.id}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  };

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading your workspace…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-6 py-8 sm:px-8 sm:py-10">
      {/* Welcome & quick actions */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl">
            {greeting()}
            {session.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {session.authenticated
              ? "Connected to Google Drive. Your documents sync automatically."
              : "Write distraction-free locally or connect Google Drive in Settings."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            onClick={() => setFolderModalOpen(true)}
          >
            <FolderPlus className="h-4 w-4" />
            New folder
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => void handleCreate("personal")}
          >
            <Plus className="h-4 w-4" />
            New document
          </Button>
        </div>
      </section>

      {/* Search bar */}
      <form onSubmit={handleSearchSubmit} className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search documents, content, or #tags…"
          aria-label="Search documents"
          className="h-10 w-full rounded-lg border border-border-subtle bg-surface pl-10 pr-4 text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-border-strong focus:outline-none"
        />
      </form>

      {/* Workspaces */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/workspace/personal"
          className="group flex items-center justify-between rounded-lg border border-border-subtle bg-surface p-4 transition-colors hover:border-border-strong"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle bg-surface-subtle text-text-secondary">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Personal</h2>
              <p className="text-xs text-text-muted">
                {personalCount} {personalCount === 1 ? "document" : "documents"}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              void handleCreate("personal");
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
        </Link>

        <Link
          href="/workspace/professional"
          className="group flex items-center justify-between rounded-lg border border-border-subtle bg-surface p-4 transition-colors hover:border-border-strong"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle bg-surface-subtle text-text-secondary">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-text-primary">
                Professional
              </h2>
              <p className="text-xs text-text-muted">
                {professionalCount}{" "}
                {professionalCount === 1 ? "document" : "documents"}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              void handleCreate("professional");
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
        </Link>
      </section>

      {/* Favorites */}
      {favoriteDocs.length > 0 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-text-primary">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
              Favorites
            </h2>
            <Link
              href="/favorites"
              className="text-xs text-text-muted hover:text-text-primary"
            >
              View all
            </Link>
          </div>
          <DocumentList documents={favoriteDocs} view="grid" />
        </section>
      ) : null}

      {/* Recent documents */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-primary">
            Recently edited
          </h2>
          {activeDocs.length > 0 ? (
            <Link
              href="/documents"
              className="text-xs text-text-muted hover:text-text-primary"
            >
              All documents
            </Link>
          ) : null}
        </div>

        {recentDocs.length === 0 ? (
          <EmptyState
            icon={<FilePlus2 className="h-5 w-5" />}
            title="Your workspace is ready"
            description="Create your first document to start writing. Everything saves immediately to IndexedDB and syncs cleanly when Google Drive is connected."
            action={
              <Button
                variant="primary"
                onClick={() => void handleCreate("personal")}
              >
                <Plus className="h-4 w-4" />
                Create your first document
              </Button>
            }
          />
        ) : (
          <DocumentList documents={recentDocs} view="list" />
        )}
      </section>

      {/* Quick folder access */}
      {activeFolders.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-text-primary">Folders</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {activeFolders.map((folder) => (
              <Link
                key={folder.id}
                href={`/folders/${folder.id}`}
                className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm font-medium text-text-primary transition-colors hover:border-border-strong"
              >
                <FolderIcon className="h-4 w-4 shrink-0 text-text-muted" />
                <span className="truncate">{folder.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <FolderModal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
      />
    </div>
  );
}
