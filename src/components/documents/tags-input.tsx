"use client";

import * as React from "react";
import { Plus, X } from "lucide-react";
import { normalizeTag } from "@/lib/utils";

interface TagsInputProps {
  tags: string[];
  onAdd: (tag: string) => void;
  onRemove: (tag: string) => void;
  compact?: boolean;
}

export function TagsInput({
  tags,
  onAdd,
  onRemove,
  compact = false,
}: TagsInputProps) {
  const [adding, setAdding] = React.useState(false);
  const [value, setValue] = React.useState("");

  const submit = () => {
    const clean = normalizeTag(value);
    if (clean) onAdd(clean);
    setValue("");
    setAdding(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary"
        >
          #{tag}
          <button
            type="button"
            onClick={() => onRemove(tag)}
            aria-label={`Remove tag ${tag}`}
            className="text-text-muted hover:text-text-primary"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}

      {adding ? (
        <input
          type="text"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={submit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") {
              setValue("");
              setAdding(false);
            }
          }}
          placeholder="tag-name"
          className="h-6 w-24 rounded border border-border-strong bg-surface px-2 text-[11px] text-text-primary focus:outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1 rounded border border-dashed border-border-strong px-2 py-0.5 text-[11px] text-text-muted transition-colors hover:border-text-secondary hover:text-text-primary"
        >
          <Plus className="h-3 w-3" />
          {!compact ? "Add tag" : "Tag"}
        </button>
      )}
    </div>
  );
}
