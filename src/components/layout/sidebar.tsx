"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  ChevronDown,
  ChevronRight,
  Clock,
  Files,
  Folder as FolderIcon,
  FolderPlus,
  Home,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import type { NotoFolder, WorkspaceType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { FolderModal } from "@/components/folders/folder-modal";

interface SidebarProps {
  onNavigate?: () => void;
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { folders, documents, session, createDocument, deleteFolder } =
    useWorkspace();

  const [folderModalOpen, setFolderModalOpen] = React.useState(false);
  const [folderModalWorkspace, setFolderModalWorkspace] =
    React.useState<WorkspaceType>("personal");
  const [folderModalParentId, setFolderModalParentId] = React.useState<
    string | null
  >(null);
  const [editingFolder, setEditingFolder] = React.useState<NotoFolder | null>(
    null
  );
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});

  const activeDocs = documents.filter((d) => !d.deletedAt);
  const trashedCount = documents.filter((d) => Boolean(d.deletedAt)).length;
  const favCount = activeDocs.filter((d) => d.isFavorite).length;

  const handleNewDoc = async () => {
    const ws: WorkspaceType = pathname.startsWith("/workspace/professional")
      ? "professional"
      : "personal";
    const doc = await createDocument({ workspace: ws });
    onNavigate?.();
    router.push(`/documents/${doc.id}`);
  };

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/search", label: "Search", icon: Search },
    { href: "/documents?sort=recent", label: "Recent", icon: Clock },
    {
      href: "/favorites",
      label: "Favorites",
      icon: Star,
      count: favCount > 0 ? favCount : undefined,
    },
    {
      href: "/documents",
      label: "All documents",
      icon: Files,
      count: activeDocs.length > 0 ? activeDocs.length : undefined,
    },
  ];

  const renderFolderTree = (
    parentId: string | null,
    depth = 0
  ): React.ReactNode => {
    const children = folders.filter(
      (f) => !f.deletedAt && f.parentId === parentId
    );
    if (children.length === 0) return null;

    return children.map((folder) => {
      const hasChildren = folders.some(
        (f) => !f.deletedAt && f.parentId === folder.id
      );
      const isOpen = Boolean(expanded[folder.id]);
      const isActive = pathname === `/folders/${folder.id}`;

      return (
        <div key={folder.id}>
          <div
            className={cn(
              "group flex items-center justify-between rounded-md py-1.5 pr-1.5 text-xs transition-colors",
              isActive
                ? "bg-surface-hover font-medium text-text-primary"
                : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
            )}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
          >
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <button
                type="button"
                aria-label={isOpen ? "Collapse folder" : "Expand folder"}
                onClick={() =>
                  setExpanded((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }))
                }
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-surface-subtle",
                  !hasChildren && "invisible"
                )}
              >
                {isOpen ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </button>
              <Link
                href={`/folders/${folder.id}`}
                onClick={onNavigate}
                className="flex min-w-0 flex-1 items-center gap-2 truncate"
              >
                <FolderIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />
                <span className="truncate">{folder.name}</span>
              </Link>
            </div>

            <DropdownMenu
              trigger={
                <button
                  type="button"
                  aria-label={`Actions for ${folder.name}`}
                  className="rounded p-0.5 text-text-muted opacity-0 transition-opacity hover:bg-surface-subtle hover:text-text-primary group-hover:opacity-100"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              }
              items={[
                {
                  label: "New subfolder",
                  icon: <FolderPlus className="h-3.5 w-3.5" />,
                  onClick: () => {
                    setEditingFolder(null);
                    setFolderModalWorkspace(folder.workspace);
                    setFolderModalParentId(folder.id);
                    setFolderModalOpen(true);
                    setExpanded((prev) => ({ ...prev, [folder.id]: true }));
                  },
                },
                {
                  label: "Rename",
                  icon: <Pencil className="h-3.5 w-3.5" />,
                  onClick: () => {
                    setEditingFolder(folder);
                    setFolderModalOpen(true);
                  },
                },
                {
                  label: "Delete folder",
                  icon: <Trash2 className="h-3.5 w-3.5" />,
                  danger: true,
                  dividerBefore: true,
                  onClick: () => void deleteFolder(folder.id),
                },
              ]}
            />
          </div>
          {hasChildren && isOpen ? renderFolderTree(folder.id, depth + 1) : null}
        </div>
      );
    });
  };

  return (
    <div className="flex h-full flex-col bg-surface-subtle/60">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between px-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-text-primary"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent text-xs font-bold text-canvas">
            N
          </span>
          <span>Noto</span>
        </Link>
        <button
          type="button"
          onClick={() => void handleNewDoc()}
          title="New document"
          aria-label="Create new document"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4 pt-1">
        <div className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : item.href === "/documents?sort=recent"
                  ? false
                  : pathname === item.href;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-surface-hover text-text-primary"
                    : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined ? (
                  <span className="text-[11px] text-text-muted">{item.count}</span>
                ) : null}
              </Link>
            );
          })}
        </div>

        {/* Workspaces */}
        <div>
          <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Workspaces
          </p>
          <div className="space-y-0.5">
            <Link
              href="/workspace/personal"
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                pathname === "/workspace/personal"
                  ? "bg-surface-hover text-text-primary"
                  : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
              )}
            >
              <User className="h-3.5 w-3.5 opacity-80" />
              <span>Personal</span>
            </Link>
            <Link
              href="/workspace/professional"
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                pathname === "/workspace/professional"
                  ? "bg-surface-hover text-text-primary"
                  : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
              )}
            >
              <Briefcase className="h-3.5 w-3.5 opacity-80" />
              <span>Professional</span>
            </Link>
          </div>
        </div>

        {/* Folders */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Folders
            </p>
            <button
              type="button"
              onClick={() => {
                setEditingFolder(null);
                setFolderModalWorkspace(
                  pathname.startsWith("/workspace/professional")
                    ? "professional"
                    : "personal"
                );
                setFolderModalParentId(null);
                setFolderModalOpen(true);
              }}
              aria-label="Create folder"
              className="rounded p-0.5 text-text-muted hover:bg-surface-hover hover:text-text-primary"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {folders.filter((f) => !f.deletedAt).length === 0 ? (
              <p className="px-2.5 py-1 text-[11px] text-text-muted">
                No folders yet
              </p>
            ) : (
              renderFolderTree(null, 0)
            )}
          </div>
        </div>

        {/* System */}
        <div className="space-y-0.5 pt-2">
          <Link
            href="/trash"
            onClick={onNavigate}
            className={cn(
              "flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              pathname === "/trash"
                ? "bg-surface-hover text-text-primary"
                : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
            )}
          >
            <span className="flex items-center gap-2.5">
              <Trash2 className="h-3.5 w-3.5 opacity-80" />
              <span>Trash</span>
            </span>
            {trashedCount > 0 ? (
              <span className="text-[11px] text-text-muted">{trashedCount}</span>
            ) : null}
          </Link>
          <Link
            href="/settings"
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              pathname === "/settings"
                ? "bg-surface-hover text-text-primary"
                : "text-text-secondary hover:bg-surface-hover/70 hover:text-text-primary"
            )}
          >
            <Settings className="h-3.5 w-3.5 opacity-80" />
            <span>Settings</span>
          </Link>
        </div>
      </nav>

      {/* Account footer */}
      <div className="border-t border-border-subtle p-3">
        <Link
          href={session.authenticated ? "/settings" : "/auth"}
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-surface-hover"
        >
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full",
              session.authenticated ? "bg-success" : "bg-text-muted/60"
            )}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-text-primary">
              {session.authenticated
                ? session.user?.name ?? "Google Connected"
                : "Connect Google Drive"}
            </p>
            <p className="truncate text-[10px] text-text-muted">
              {session.authenticated
                ? session.user?.email
                : "Local storage active"}
            </p>
          </div>
        </Link>
      </div>

      <FolderModal
        open={folderModalOpen}
        onClose={() => setFolderModalOpen(false)}
        workspace={folderModalWorkspace}
        parentId={folderModalParentId}
        editingFolder={editingFolder}
      />
    </div>
  );
}
