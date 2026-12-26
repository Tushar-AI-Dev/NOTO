"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import {
  ArrowLeft,
  CloudUpload,
  ExternalLink,
  FolderInput,
  Star,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { createNotoExtensions } from "@/lib/editor/tiptap-extensions";
import { EditorToolbar } from "./editor-toolbar";
import { ConflictDialog } from "./conflict-dialog";
import { SyncStatusPill } from "@/components/ui/sync-status-pill";
import { TagsInput } from "@/components/documents/tags-input";
import { MoveDocumentModal } from "@/components/documents/move-document-modal";
import { Button } from "@/components/ui/button";
import { cn, formatRelativeTime } from "@/lib/utils";

interface NotoEditorProps {
  documentId: string;
}

export function NotoEditor({ documentId }: NotoEditorProps) {
  const router = useRouter();
  const {
    ready,
    documents,
    folders,
    settings,
    session,
    activeConflict,
    dismissConflict,
    updateDocumentLocal,
    markDocumentOpened,
    toggleFavorite,
    addTag,
    removeTag,
    trashDocument,
    syncDocumentNow,
    acceptRemoteConflict,
  } = useWorkspace();

  const doc = documents.find((d) => d.id === documentId);
  const docRef = React.useRef(doc);
  React.useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  const [title, setTitle] = React.useState("");
  const [movingOpen, setMovingOpen] = React.useState(false);
  const [localSavedAt, setLocalSavedAt] = React.useState<string | null>(null);
  const [conflictOpen, setConflictOpen] = React.useState(true);
  const syncTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedDocIdRef = React.useRef<string | null>(null);

  const scheduleSync = React.useCallback(
    (id: string) => {
      if (!session.authenticated || !settings.autoSyncEnabled) return;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        void syncDocumentNow(id);
      }, settings.autoSyncDelayMs);
    },
    [session.authenticated, settings.autoSyncDelayMs, settings.autoSyncEnabled, syncDocumentNow]
  );

  // Always invoke the latest scheduleSync from Tiptap's onUpdate callback so
  // session hydration after mount never gets stuck on a stale closure.
  const scheduleSyncRef = React.useRef(scheduleSync);
  React.useEffect(() => {
    scheduleSyncRef.current = scheduleSync;
  }, [scheduleSync]);

  React.useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
        if (docRef.current && session.authenticated && settings.autoSyncEnabled) {
          void syncDocumentNow(docRef.current.id);
        }
      }
    };
  }, [session.authenticated, settings.autoSyncEnabled, syncDocumentNow]);

  const editor = useEditor({
    extensions: createNotoExtensions("Start writing your document…"),
    immediatelyRender: false,
    content: doc?.content ?? { type: "doc", content: [{ type: "paragraph" }] },
    onUpdate: ({ editor: ed }) => {
      const current = docRef.current;
      if (!current) return;
      const json = ed.getJSON();
      void updateDocumentLocal(current.id, { content: json }).then(() => {
        setLocalSavedAt(new Date().toISOString());
        scheduleSyncRef.current(current.id);
      });
    },
  });

  // Hydrate title and editor content when switching documents or after remote conflict accept
  React.useEffect(() => {
    if (!doc || !editor) return;
    if (hydratedDocIdRef.current !== doc.id) {
      hydratedDocIdRef.current = doc.id;
      setTitle(doc.title);
      editor.commands.setContent(doc.content, false);
      setLocalSavedAt(doc.updatedAt);
      void markDocumentOpened(doc.id);
    }
  }, [doc, editor, markDocumentOpened]);

  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!doc) return;
    void updateDocumentLocal(doc.id, { title: nextTitle || "Untitled document" }).then(
      () => {
        setLocalSavedAt(new Date().toISOString());
        scheduleSync(doc.id);
      }
    );
  };

  const handleAcceptRemote = async () => {
    if (!doc || !editor || !activeConflict) return;
    await acceptRemoteConflict(doc.id);
    setTitle(activeConflict.remoteTitle);
    editor.commands.setContent(activeConflict.remoteContent, false);
  };

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-text-muted">
        Loading document…
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-lg font-semibold text-text-primary">Document not found</h1>
        <p className="mt-1 text-sm text-text-secondary">
          It may have been permanently deleted or moved.
        </p>
        <div className="mt-6">
          <Link href="/">
            <Button variant="primary">Back to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const folderName = doc.folderId
    ? folders.find((f) => f.id === doc.folderId)?.name
    : null;

  const words = editor
    ? editor.storage.characterCount.words()
    : doc.wordCount;
  const characters = editor ? editor.storage.characterCount.characters() : 0;

  return (
    <div className="flex h-full flex-col bg-canvas">
      {/* Top document header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-canvas px-4">
        <div className="flex min-w-0 items-center gap-2 text-xs text-text-secondary">
          <Link
            href={`/workspace/${doc.workspace}`}
            className="inline-flex items-center gap-1 rounded px-1.5 py-1 hover:bg-surface-hover hover:text-text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="capitalize">{doc.workspace}</span>
          </Link>
          {folderName ? (
            <>
              <span className="text-text-muted">/</span>
              <Link
                href={`/folders/${doc.folderId}`}
                className="truncate rounded px-1.5 py-1 hover:bg-surface-hover hover:text-text-primary"
              >
                {folderName}
              </Link>
            </>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <SyncStatusPill
            status={doc.syncStatus}
            error={doc.syncError}
            onRetry={() => void syncDocumentNow(doc.id)}
            onResolveConflict={() => {
              if (activeConflict?.documentId === doc.id) {
                setConflictOpen(true);
              } else {
                void syncDocumentNow(doc.id);
              }
            }}
          />

          {session.authenticated ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void syncDocumentNow(doc.id)}
              title="Sync to Google Docs now"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sync</span>
            </Button>
          ) : null}

          {doc.driveWebViewLink ? (
            <a
              href={doc.driveWebViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2.5 text-xs font-medium text-text-primary hover:bg-surface-hover"
              title="Open native Google Doc"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Google Docs</span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={() => void toggleFavorite(doc.id)}
            aria-label={doc.isFavorite ? "Remove from favorites" : "Add to favorites"}
            className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-primary"
          >
            <Star
              className={`h-4 w-4 ${
                doc.isFavorite ? "fill-amber-400 text-amber-500" : ""
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setMovingOpen(true)}
            aria-label="Move document"
            title="Move to folder"
            className="rounded-md p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-primary"
          >
            <FolderInput className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              void trashDocument(doc.id).then(() => router.push("/"));
            }}
            aria-label="Move to trash"
            title="Move to trash"
            className="rounded-md p-1.5 text-text-muted hover:bg-danger/10 hover:text-danger"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Rich-text formatting toolbar */}
      <EditorToolbar editor={editor} />

      {/* Writing canvas */}
      <div className="flex-1 overflow-y-auto px-5 py-8 sm:px-8 sm:py-12">
        <div
          className={cn(
            "mx-auto w-full",
            settings.editorWidth === "wide" ? "max-w-4xl" : "max-w-[740px]"
          )}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Untitled document"
            aria-label="Document title"
            className={cn(
              "mb-3 w-full bg-transparent text-3xl font-bold tracking-tight text-text-primary placeholder:text-text-muted focus:outline-none sm:text-4xl",
              settings.editorFont === "serif" && "font-serif"
            )}
          />

          <div className="mb-8 flex flex-wrap items-center gap-3 border-b border-border-subtle pb-4">
            <TagsInput
              tags={doc.tags}
              onAdd={(tag) => void addTag(doc.id, tag)}
              onRemove={(tag) => void removeTag(doc.id, tag)}
              compact
            />
          </div>

          <div
            className={cn(
              "noto-editor",
              settings.editorFont === "serif" && "font-serif"
            )}
          >
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>

      {/* Footer status bar */}
      <footer className="flex h-8 shrink-0 items-center justify-between border-t border-border-subtle bg-canvas px-4 text-[11px] text-text-muted">
        <div className="flex items-center gap-3">
          <span>
            {words} {words === 1 ? "word" : "words"}
          </span>
          <span>{characters} chars</span>
        </div>
        <div className="flex items-center gap-3">
          {localSavedAt ? (
            <span>Saved locally {formatRelativeTime(localSavedAt)}</span>
          ) : null}
          {doc.lastSyncedAt ? (
            <span className="hidden sm:inline">
              · Drive synced {formatRelativeTime(doc.lastSyncedAt)}
            </span>
          ) : null}
        </div>
      </footer>

      <MoveDocumentModal
        doc={movingOpen ? doc : null}
        onClose={() => setMovingOpen(false)}
      />

      <ConflictDialog
        conflict={
          conflictOpen && activeConflict?.documentId === doc.id
            ? activeConflict
            : null
        }
        localTitle={title}
        localPlainText={doc.plainText}
        onKeepLocal={() => {
          setConflictOpen(false);
          void syncDocumentNow(doc.id, true);
        }}
        onAcceptRemote={() => {
          setConflictOpen(false);
          void handleAcceptRemote();
        }}
        onClose={() => {
          setConflictOpen(false);
          dismissConflict();
        }}
      />
    </div>
  );
}
