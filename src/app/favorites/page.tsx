"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { useWorkspace } from "@/components/workspace/workspace-provider";
import { DocumentList } from "@/components/documents/document-list";
import { EmptyState } from "@/components/ui/empty-state";

export default function FavoritesPage() {
  const { ready, documents } = useWorkspace();
  const favs = documents.filter((d) => !d.deletedAt && d.isFavorite);

  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10 text-sm text-text-muted">
        Loading favorites…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 sm:px-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
          Favorites
        </h1>
        <p className="mt-0.5 text-xs text-text-muted">
          Pinned documents for quick access
        </p>
      </div>

      {favs.length === 0 ? (
        <EmptyState
          icon={<Star className="h-5 w-5" />}
          title="No favorite documents yet"
          description="Click the star icon on any document to pin it here."
        />
      ) : (
        <DocumentList documents={favs} view="grid" />
      )}
    </div>
  );
}
