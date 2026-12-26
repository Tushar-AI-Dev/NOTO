"use client";

import * as React from "react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  FileText,
  FolderInput,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Star,
  Trash2,
} from "lucide-react";
import type { NotoDocument } from "@/lib/types";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { formatRelativeTime, getExcerpt } from "@/lib/utils";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { SyncStatusPill } from "@/components/ui/sync-status-pill";
import { MoveDocumentModal } from "./move-document-modal";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface DocumentListProps {
  documents: NotoDocument[];
  view?: "list" | "grid";
  trashMode?: boolean;
}

export function DocumentList({
  documents,
  view = "list",
  trashMode = false,
}: DocumentListProps) {
  const {
    folders,
    toggleFavorite,
    duplicateDocument,
    renameDocument,
    trashDocument,
    restoreDocument,
    deleteDocumentPermanently,
  } = useWorkspace();

  const [movingDoc, setMovingDoc] = React.useState<NotoDocument | null>(null);
  const [renamingDoc, setRenamingDoc] = React.useState<NotoDocument | null>(null);
  const [renameValue, setRenameValue] = React.useState("");

  const folderMap = React.useMemo(
    () => new Map(folders.map((f) => [f.id, f.name])),
    [folders]
  );

  const openRename = (doc: NotoDocument) => {
    setRenamingDoc(doc);
    setRenameValue(doc.title);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (renamingDoc && renameValue.trim()) {
      await renameDocument(renamingDoc.id, renameValue.trim());
    }
    setRenamingDoc(null);
  };

  return (
    <>
      {view === "grid" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {documents.map((doc) => {
            const folderName = doc.folderId ? folderMap.get(doc.folderId) : null;
            return (
              <div
                key={doc.id}
                className="group flex flex-col justify-between rounded-lg border border-border-subtle bg-surface p-4 transition-colors hover:border-border-strong"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/documents/${doc.id}`}
                      className="line-clamp-1 text-sm font-semibold text-text-primary hover:underline"
                    >
                      {doc.title || "Untitled document"}
                    </Link>
                    <div className="flex shrink-0 items-center gap-1">
                      {!trashMode ? (
                        <button
                          type="button"
                          onClick={() => void toggleFavorite(doc.id)}
                          aria-label={
                            doc.isFavorite
                              ? "Remove from favorites"
                              : "Add to favorites"
                          }
                          className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              doc.isFavorite
                                ? "fill-amber-400 text-amber-500"
                                : ""
                            }`}
                          />
                        </button>
                      ) : null}
                      <DropdownMenu
                        trigger={
                          <button
                            type="button"
                            aria-label="Document actions"
                            className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        }
                        items={
                          trashMode
                            ? [
                                {
                                  label: "Restore",
                                  icon: <RotateCcw className="h-3.5 w-3.5" />,
                                  onClick: () => void restoreDocument(doc.id),
                                },
                                {
                                  label: "Delete permanently",
                                  icon: <Trash2 className="h-3.5 w-3.5" />,
                                  danger: true,
                                  dividerBefore: true,
                                  onClick: () =>
                                    void deleteDocumentPermanently(doc.id),
                                },
                              ]
                            : [
                                {
                                  label: "Rename",
                                  icon: <Pencil className="h-3.5 w-3.5" />,
                                  onClick: () => openRename(doc),
                                },
                                {
                                  label: "Duplicate",
                                  icon: <Copy className="h-3.5 w-3.5" />,
                                  onClick: () => void duplicateDocument(doc.id),
                                },
                                {
                                  label: "Move to folder",
                                  icon: <FolderInput className="h-3.5 w-3.5" />,
                                  onClick: () => setMovingDoc(doc),
                                },
                                ...(doc.driveWebViewLink
                                  ? [
                                      {
                                        label: "Open in Google Docs",
                                        icon: (
                                          <ExternalLink className="h-3.5 w-3.5" />
                                        ),
                                        onClick: () =>
                                          window.open(
                                            doc.driveWebViewLink!,
                                            "_blank",
                                            "noopener,noreferrer"
                                          ),
                                      },
                                    ]
                                  : []),
                                {
                                  label: "Move to trash",
                                  icon: <Trash2 className="h-3.5 w-3.5" />,
                                  danger: true,
                                  dividerBefore: true,
                                  onClick: () => void trashDocument(doc.id),
                                },
                              ]
                        }
                      />
                    </div>
                  </div>

                  <Link href={`/documents/${doc.id}`} className="mt-2 block">
                    <p className="line-clamp-2 text-xs leading-relaxed text-text-secondary">
                      {getExcerpt(doc.plainText, 120)}
                    </p>
                  </Link>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-[11px] text-text-muted">
                  <div className="flex min-w-0 items-center gap-2 truncate">
                    <span className="capitalize">{doc.workspace}</span>
                    {folderName ? (
                      <>
                        <span>/</span>
                        <span className="truncate">{folderName}</span>
                      </>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <SyncStatusPill status={doc.syncStatus} error={doc.syncError} compact />
                    <span>{formatRelativeTime(doc.updatedAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface">
          {documents.map((doc) => {
            const folderName = doc.folderId ? folderMap.get(doc.folderId) : null;
            return (
              <div
                key={doc.id}
                className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-hover/60"
              >
                <Link
                  href={`/documents/${doc.id}`}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <FileText className="h-4 w-4 shrink-0 text-text-muted" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-text-primary">
                        {doc.title || "Untitled document"}
                      </span>
                      {doc.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="hidden rounded border border-border-subtle bg-surface-subtle px-1.5 py-0.5 text-[10px] text-text-secondary sm:inline-block"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-text-muted">
                      <span className="capitalize">{doc.workspace}</span>
                      {folderName ? (
                        <>
                          <span>·</span>
                          <span className="truncate">{folderName}</span>
                        </>
                      ) : null}
                      <span className="hidden sm:inline">·</span>
                      <span className="hidden sm:inline">
                        {doc.wordCount} {doc.wordCount === 1 ? "word" : "words"}
                      </span>
                    </div>
                  </div>
                </Link>

                <div className="flex shrink-0 items-center gap-3">
                  <div className="hidden md:block">
                    <SyncStatusPill status={doc.syncStatus} error={doc.syncError} />
                  </div>
                  <span className="hidden text-xs text-text-muted sm:inline">
                    {formatRelativeTime(doc.updatedAt)}
                  </span>

                  {!trashMode ? (
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(doc.id)}
                      aria-label={
                        doc.isFavorite
                          ? "Remove from favorites"
                          : "Add to favorites"
                      }
                      className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          doc.isFavorite ? "fill-amber-400 text-amber-500" : ""
                        }`}
                      />
                    </button>
                  ) : null}

                  <DropdownMenu
                    trigger={
                      <button
                        type="button"
                        aria-label="Document actions"
                        className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    }
                    items={
                      trashMode
                        ? [
                            {
                              label: "Restore",
                              icon: <RotateCcw className="h-3.5 w-3.5" />,
                              onClick: () => void restoreDocument(doc.id),
                            },
                            {
                              label: "Delete permanently",
                              icon: <Trash2 className="h-3.5 w-3.5" />,
                              danger: true,
                              dividerBefore: true,
                              onClick: () =>
                                void deleteDocumentPermanently(doc.id),
                            },
                          ]
                        : [
                            {
                              label: "Rename",
                              icon: <Pencil className="h-3.5 w-3.5" />,
                              onClick: () => openRename(doc),
                            },
                            {
                              label: "Duplicate",
                              icon: <Copy className="h-3.5 w-3.5" />,
                              onClick: () => void duplicateDocument(doc.id),
                            },
                            {
                              label: "Move to folder",
                              icon: <FolderInput className="h-3.5 w-3.5" />,
                              onClick: () => setMovingDoc(doc),
                            },
                            ...(doc.driveWebViewLink
                              ? [
                                  {
                                    label: "Open in Google Docs",
                                    icon: <ExternalLink className="h-3.5 w-3.5" />,
                                    onClick: () =>
                                      window.open(
                                        doc.driveWebViewLink!,
                                        "_blank",
                                        "noopener,noreferrer"
                                      ),
                                  },
                                ]
                              : []),
                            {
                              label: "Move to trash",
                              icon: <Trash2 className="h-3.5 w-3.5" />,
                              danger: true,
                              dividerBefore: true,
                              onClick: () => void trashDocument(doc.id),
                            },
                          ]
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <MoveDocumentModal doc={movingDoc} onClose={() => setMovingDoc(null)} />

      <Modal
        open={Boolean(renamingDoc)}
        onClose={() => setRenamingDoc(null)}
        title="Rename document"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <Input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            placeholder="Document title"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setRenamingDoc(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
