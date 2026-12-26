import { z } from "zod";

export const workspaceSchema = z.enum(["personal", "professional"]);

export const documentTitleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty")
  .max(200, "Title must be 200 characters or fewer");

export const folderNameSchema = z
  .string()
  .trim()
  .min(1, "Folder name is required")
  .max(100, "Folder name must be 100 characters or fewer");

export const tagSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[a-z0-9-_]+$/i, "Tags can only contain letters, numbers, hyphens, and underscores");

export const createDocRequestSchema = z.object({
  title: documentTitleSchema.default("Untitled document"),
  workspace: workspaceSchema.default("personal"),
  parentFolderId: z.string().nullable().optional(),
  folderPath: z.array(z.string().min(1).max(100)).optional(),
  content: z.record(z.unknown()).optional(),
  idempotencyKey: z
    .string()
    .min(8)
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/, "Invalid idempotency key")
    .optional(),
});

export const updateDocRequestSchema = z.object({
  title: documentTitleSchema.optional(),
  content: z.record(z.unknown()),
  baseModifiedTime: z.string().nullable().optional(),
  baseRevisionId: z.string().nullable().optional(),
  forceOverwrite: z.boolean().optional(),
});

export const ensureFolderRequestSchema = z.object({
  name: folderNameSchema.optional(),
  workspace: workspaceSchema,
  parentDriveFolderId: z.string().nullable().optional(),
  workspaceRootOnly: z.boolean().optional(),
});

export const driveFileActionSchema = z.object({
  action: z.enum(["rename", "move", "trash", "restore"]),
  name: z.string().trim().min(1).max(200).optional(),
  addParentId: z.string().optional(),
  removeParentId: z.string().optional(),
});
