"use client";

import * as React from "react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { NotoFolder, WorkspaceType } from "@/lib/types";
import { useWorkspace } from "@/components/workspace/workspace-provider";

interface FolderModalProps {
  open: boolean;
  onClose: () => void;
  workspace?: WorkspaceType;
  parentId?: string | null;
  editingFolder?: NotoFolder | null;
}

export function FolderModal({
  open,
  onClose,
  workspace = "personal",
  parentId = null,
  editingFolder = null,
}: FolderModalProps) {
  const { createFolder, renameFolder, folders } = useWorkspace();
  const [name, setName] = React.useState("");
  const [selectedWorkspace, setSelectedWorkspace] =
    React.useState<WorkspaceType>(workspace);
  const [selectedParentId, setSelectedParentId] = React.useState<string | null>(
    parentId
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setName(editingFolder?.name ?? "");
      setSelectedWorkspace(editingFolder?.workspace ?? workspace);
      setSelectedParentId(editingFolder ? editingFolder.parentId : parentId);
      setError(null);
    }
  }, [open, editingFolder, workspace, parentId]);

  const availableParents = folders.filter(
    (f) => !f.deletedAt && f.workspace === selectedWorkspace && f.id !== editingFolder?.id
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a folder name.");
      return;
    }
    setSubmitting(true);
    try {
      if (editingFolder) {
        await renameFolder(editingFolder.id, trimmed);
      } else {
        await createFolder({
          name: trimmed,
          workspace: selectedWorkspace,
          parentId: selectedParentId,
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save folder.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingFolder ? "Rename folder" : "New folder"}
      description={
        editingFolder
          ? "Update this folder's name. If synced, it also updates in Google Drive."
          : "Organize documents into Personal or Professional folders, including nested subfolders."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="folder-name-input"
            className="mb-1.5 block text-xs font-medium text-text-secondary"
          >
            Folder name
          </label>
          <Input
            id="folder-name-input"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="e.g., Projects, Meeting Notes, Journal"
          />
        </div>

        {!editingFolder ? (
          <>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">
                Workspace
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["personal", "professional"] as const).map((ws) => (
                  <button
                    key={ws}
                    type="button"
                    onClick={() => {
                      setSelectedWorkspace(ws);
                      setSelectedParentId(null);
                    }}
                    className={`rounded-md border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                      selectedWorkspace === ws
                        ? "border-accent bg-accent-subtle text-text-primary"
                        : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover"
                    }`}
                  >
                    {ws}
                  </button>
                ))}
              </div>
            </div>

            {availableParents.length > 0 ? (
              <div>
                <label
                  htmlFor="folder-parent-select"
                  className="mb-1.5 block text-xs font-medium text-text-secondary"
                >
                  Parent folder (optional)
                </label>
                <select
                  id="folder-parent-select"
                  value={selectedParentId ?? ""}
                  onChange={(e) =>
                    setSelectedParentId(e.target.value || null)
                  }
                  className="h-9 w-full rounded-md border border-border-subtle bg-surface px-3 text-sm text-text-primary focus:border-border-strong focus:outline-none"
                >
                  <option value="">Workspace root</option>
                  {availableParents.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </>
        ) : null}

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {editingFolder ? "Save" : "Create folder"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
