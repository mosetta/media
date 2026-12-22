# @mosetta/media-library

Official Mosetta Media Library palette providing the `/workbench/media` Workbench section.

## Features

- Virtualized, cursor-paginated project media grid built on `@mosetta/media-picker`.
- Fuzzy search, media type, publication status, and unused-only filtering.
- Upload modal with drag-and-drop, clipboard paste (`Cmd+V` / `Ctrl+V`), aspect-ratio cropping, SHA-256 duplicate detection, WebP thumbnail generation, and optional AI image description.
- Detail modal with metadata editing, copyable URL, active usage links back to pages/prefabs, and reference-protected deletion.
- Strict preview/SSR contract (`useIsPreviewMode()`, zero network fetches during preview).

## Development

```bash
pnpm install
pnpm run check
pnpm run build
```
