# Contributing to Chat2Diff

Thank you for helping improve **Chat2Diff**! Contributions, bug reports, patch-parser edge cases, and UX refinements are always welcome.

Please read our [Code of Conduct](./CODE_OF_CONDUCT.md) before participating.

---

## Development Setup

Requirements: **Node.js 20.11+**, **npm**, and **Git**.

```bash
git clone https://github.com/RootDeveloperDS/Chat2Diff.git
cd Chat2Diff
npm install
npm run dev
```

* Backend Hono API + WebSocket server runs on `http://127.0.0.1:4310`
* Vite React UI runs on `http://localhost:5173` (proxying `/api` and `/ws`)

To test the compiled CLI binary locally:

```bash
npm run build
node dist/cli.js --no-open
```

---

## Architecture Map

* `src/shared/` — Shared TypeScript types and constants (zero Node/DOM deps).
* `src/server/` — Local CLI (`cli.ts`) and Hono HTTP/WebSocket server (`app.ts`).
* `src/server/core/` — Core engines:
  * `repoScanner.ts` — Git/FS repo walker, `.gitignore` opt-in support, and uncommitted Git change detection.
  * `pathGuard.ts` & `secretGuard.ts` — Root-jail containment and API key detection/redaction.
  * `promptBuilder.ts` — Prompt formatting, grounded follow-up SHA-256 delta tracking, and file bundling.
  * `patchEngine.ts` — 4-backtick Search/Replace + Unified Git Diff parser, smart path resolver, and multi-tier self-healer.
  * `snapshotManager.ts` — Conflict checks, atomic pre-apply backups, and 1-click Undo.
  * `fileClipboard.ts` & `clipboardWatcher.ts` — Cross-platform native file copy (`Ctrl+V` paste) and clipboard patch radar.
  * `configStore.ts` — Persistent user defaults and recent workspace list in `~/.chat2diff/`.
* `src/client/` — React 19 + Tailwind v4 + Zustand local workbench UI:
  * `components/TopBar.tsx` — Project switcher, integrated mode tabs (`Alt+1` / `Alt+2`), watcher toggle, history, and theme switch.
  * `components/Step1SelectFiles.tsx` & `WideFileExplorerModal.tsx` — Resizable file panel, `All`/`Selected`/`Changed` tabs, flat ranked search, and 3-column wide explorer (`Ctrl+K`) with `Shift+Click` range selection.
  * `components/Step2DescribeTask.tsx` — Conversation mode (`New Chat` / `Same Chat`), task presets, format selector, and inline/file packaging.
  * `components/Step3ReviewApply.tsx` — Side-by-side & unified diff viewer with inline word diffing, per-hunk apply, and fix-prompt export.
  * `components/RepoPickerModal.tsx` & `HistoryDrawer.tsx` — Directory switcher and snapshot undo drawer.
* `tests/` — Vitest unit and Hono API integration test suite.

---

## Pull Request Checklist

1. **Keep it local-first and zero-dependency-bloat:** Never add outbound telemetry, scraping, or cloud API requirements.
2. **Preserve security invariants:** All filesystem access must route through `resolveSafeRepoPath`, and localhost/token auth must remain intact.
3. **Add tests for behavior changes:** Add or update Vitest tests in `tests/` for any bug fix, scanner change, or parser edge case.
4. **Verify the full quality gate before opening a PR:**

```bash
npm run check
npm pack --dry-run
```

5. If you changed UI components under `src/client/`, verify both dark and light modes in the browser and attach screenshots to your PR.
