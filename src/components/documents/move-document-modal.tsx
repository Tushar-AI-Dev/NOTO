"use client";

import * as React from "react";
import { Folder as FolderIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import type { NotoDocument, WorkspaceType } from "@/lib/types";
import { useWorkspace } from "@/components/workspace/workspace-provider";

interface MoveDocumentModalProps {
  doc: NotoDocument | null;
  onClose: () => void;
}

export function MoveDocumentModal({ doc, onClose }: MoveDocumentModalProps) {
  const { folders, moveDocument } = useWorkspace();
  const [workspace, setWorkspace] = React.useState<WorkspaceType>("personal");
  const [folderId, setFolderId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (doc) {
      setWorkspace(doc.workspace);
      setFolderId(doc.folderId);
    }
  }, [doc]);

  if (!doc) return null;

  const wsFolders = folders.filter(
    (f) => !f.deletedAt && f.workspace === workspace
  );

  const handleMove = async () => {
    setSaving(true);
    try {
      await moveDocument(doc.id, folderId, workspace);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(doc)}
      onClose={onClose}
      title="Move document"
      description={`Choose a destination workspace and folder for "${doc.title}".`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(["personal", "professional"] as const).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => {
                setWorkspace(ws);
                setFolderId(null);
              }}
              className={`rounded-md border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                workspace === ws
                  ? "border-accent bg-accent-subtle text-text-primary"
                  : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover"
              }`}
            >
              {ws}
            </button>
          ))}
        </div>

        <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-border-subtle bg-canvas p-1.5">
          <button
            type="button"
            onClick={() => setFolderId(null)}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
              folderId === null
                ? "bg-accent-subtle font-medium text-text-primary"
                : "text-text-secondary hover:bg-surface-hover"
            }`}
          >
            <FolderIcon className="h-3.5 w-3.5 opacity-60" />
            <span>Workspace root ({workspace})</span>
          </button>
          {wsFolders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFolderId(f.id)}
              className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                folderId === f.id
                  ? "bg-accent-subtle font-medium text-text-primary"
                  : "text-text-secondary hover:bg-surface-hover"
              }`}
            >
              <FolderIcon className="h-3.5 w-3.5 opacity-75" />
              <span>{f.name}</span>
            </button>
          ))}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleMove} disabled={saving}>
            Move here
          </Button>
        </div>
      </div>
    </Modal>
  );
}
