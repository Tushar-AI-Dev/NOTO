# Noto

**Noto** is a minimalist personal and professional document workspace built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Tiptap**, **IndexedDB**, and real **Google Drive / Google Docs API** integration.

## Features

- **Distraction-free dashboard & workspaces:** Home, Recent, Favorites, All Documents, Personal, Professional, nested Folders, Trash, Search, and Settings.
- **Rich-text editor (Tiptap):** H1–H3 headings, paragraphs, bold, italic, underline, strikethrough, highlight, text alignment, bullet lists, numbered lists, checklists, blockquotes, code blocks, tables, images, hyperlinks, undo/redo, keyboard shortcuts, word/character count, and serif/sans typography toggle.
- **Local-first persistence (IndexedDB):** Every edit is persisted immediately to IndexedDB with full offline editing, crash recovery, and JSON backup export.
- **Document management:** Create, edit, rename, duplicate, move between folders/workspaces, favorite/unfavorite, tag, soft delete (Trash), restore, and permanently delete.
- **Nested folders:** Create, rename, delete, and organize folders and subfolders with Drive hierarchy mirroring.
- **Real Google OAuth 2.0, Drive & Docs integration:**
  - Server-side OAuth 2.0 with CSRF `state` protection and automatic refresh-token renewal.
  - Encrypted AES-256-GCM HTTP-only session cookies — tokens and secrets never reach client JavaScript.
  - Minimal `drive.file` scope (Noto accesses only files and folders it creates or manages).
  - Creates and updates native Google Docs via the Google Docs API (`batchUpdate`).
  - Converts Tiptap JSON ⇄ Google Docs structure cleanly.
  - Conflict detection compares remote `modifiedTime` before writes so newer remote edits are never silently overwritten.
  - Idempotency keys (`appProperties.notoIdempotencyKey`) prevent duplicate Google Docs creation on retries.
- **Light & dark mode** with neutral surfaces, thin borders, and responsive desktop/tablet/mobile layouts.

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure Google OAuth (optional for local-only mode, required for Drive sync):**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Fill in:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback`
   - `SESSION_SECRET` (generate with `openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_URL=http://localhost:3000`

   In [Google Cloud Console](https://console.cloud.google.com/):
   1. Enable **Google Drive API** and **Google Docs API**.
   2. Configure the OAuth consent screen with scopes `openid`, `email`, `profile`, and `https://www.googleapis.com/auth/drive.file`.
   3. Create an OAuth 2.0 Web Application Client ID with authorized redirect URI `http://localhost:3000/api/auth/callback`.

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Type-check and build:**
   ```bash
   npm run typecheck
   npm run build
   ```

## Routes

| Route | Description |
| --- | --- |
| `/` | Dashboard with greeting, quick create, search, workspaces, favorites, recent docs, and folders |
| `/workspace/personal` | Personal workspace |
| `/workspace/professional` | Professional workspace |
| `/documents` | All documents (list & grid views) |
| `/documents/[id]` | Tiptap rich-text document editor |
| `/folders/[id]` | Folder contents with breadcrumbs and subfolders |
| `/favorites` | Favorite documents |
| `/search` | Search across titles, content, and tags with filters |
| `/trash` | Deleted documents with restore and permanent delete |
| `/settings` | Google Drive connection, theme, typography, width, auto-sync, JSON backup |
| `/auth` | Google OAuth sign-in screen |

## Known Limitations & Honest Notes

- **Live Google OAuth verification** requires your own `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `SESSION_SECRET` in `.env.local`. Without those variables, Noto transparently runs in local-only IndexedDB mode and clearly displays that server OAuth is not configured on `/auth` and `/settings`.
- **Tables & checklists in Google Docs:** Checklists serialize with `☑` / `☐` prefixes and tables serialize cleanly as readable rows so round-tripping remains reliable without fragile Docs index offsets. Native Docs table cell round-tripping can be extended further in a future iteration.
- **Session cookie size:** Because OAuth tokens are stored in encrypted HTTP-only cookies, this works well for single-user self-hosted deployments. For large multi-tenant production deployments, consider moving encrypted refresh tokens to a server-side database (e.g., Postgres/Redis).
