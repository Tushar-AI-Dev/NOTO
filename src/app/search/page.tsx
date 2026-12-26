"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Search as SearchIcon } from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { EmptyState } from "@/components/ui/empty-state";
import type { WorkspaceType } from "@/lib/types";

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const { ready, documents } = useWorkspace();
  const [query, setQuery] = React.useState(initialQuery);
  const [workspaceFilter, setWorkspaceFilter] = React.useState<
    "all" | WorkspaceType
  >("all");
  const [tagFilter, setTagFilter] = React.useState<string>("");

  React.useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const activeDocs = React.useMemo(
    () => documents.filter((d) => !d.deletedAt),
    [documents]
  );

  const allTags = React.useMemo(() => {
    const set = new Set<string>();
    for (const d of activeDocs) {
      for (const t of d.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [activeDocs]);

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return activeDocs.filter((doc) => {
      if (workspaceFilter !== "all" && doc.workspace !== workspaceFilter) {
        return false;
      }
      if (tagFilter && !doc.tags.includes(tagFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.plainText.toLowerCase().includes(q) ||
        doc.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeDocs, query, workspaceFilter, tagFilter]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading search…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 sm:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
          Search
        </h1>
        <p className="mt-0.5 text-xs text-text-muted">
          Search across titles, document content, and tags
        </p>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type to search…"
            className="h-11 w-full rounded-lg border border-border-subtle bg-surface pl-10 pr-4 text-sm text-text-primary placeholder:text-text-muted focus:border-border-strong focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "personal", "professional"] as const).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => setWorkspaceFilter(ws)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                workspaceFilter === ws
                  ? "border-accent bg-accent-subtle text-text-primary"
                  : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-hover"
              }`}
            >
              {ws}
            </button>
          ))}

          {allTags.length > 0 ? (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="Filter by tag"
              className="h-7 rounded-md border border-border-subtle bg-surface px-2 text-xs text-text-secondary focus:outline-none"
            >
              <option value="">All tags</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={<SearchIcon className="h-5 w-5" />}
          title="No matching documents"
          description="Try a different keyword, clear your filters, or search by tag."
        />
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-text-muted">
            {results.length} {results.length === 1 ? "result" : "results"}
          </p>
          <DocumentList documents={results} />
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
          Loading search…
        </div>
      }
    >
      <SearchContent />
    </React.Suspense>
  );
}
