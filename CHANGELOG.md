# Changelog

All notable changes to **Chat2Diff** are documented in this file.

## [2.0.0] - 2026-12-07

### Added
* **Wide 3-Column File Explorer (`Ctrl+K`):** Full-viewport file picker in `WideFileExplorerModal.tsx` with folder tree scopes (`All files`, `Git changed`, `Selected`), tri-state folder checkboxes, non-truncated file table with `Subfolders` toggle and sorting (`Path`, `Largest tokens`, `Selected first`), `Shift+Click` range selection, and live per-model context budget bars (`ChatGPT`, `Claude`, `Gemini`).
* **Smart File Panel Tabs & Flat Ranked Search:** Added `All`, `Selected`, and `Changed` segmented views inside `Step1SelectFiles.tsx`, instant flat ranked search results with full folder paths, and one-click `Select all N matches` / `Deselect N matches` batch actions.
* **Resizable Split Layout:** Added a draggable vertical split handle (`320px`–`760px`, persisted in `localStorage`, double-click to reset) between the file picker and task composer.
* **Open-Source Community Infrastructure:** Added `CODE_OF_CONDUCT.md`, GitHub Issue Forms (`bug_report.yml`, `feature_request.yml`, `config.yml`), and `PULL_REQUEST_TEMPLATE.md`.

### Changed
* **Redesigned Warm Workbench UI:** Overhauled `globals.css`, `TopBar.tsx`, `Step1SelectFiles.tsx`, `Step2DescribeTask.tsx`, `Step3ReviewApply.tsx`, `RepoPickerModal.tsx`, and `HistoryDrawer.tsx` with matte Warm Charcoal (dark) and Warm Paper (light) palettes, `IBM Plex Sans` + `JetBrains Mono` typography, `tabular-nums` alignment, custom matte checkboxes, and restrained semantic colors.
* **Integrated TopBar Navigation:** Moved `1. Prepare & Send` and `2. Review & Apply` mode tabs into `TopBar.tsx` with `Alt+1` / `Alt+2` keycaps to eliminate vertical clipping on laptop screens.
* **Cleaner Copy & Shared Utilities:** Extracted shared file-tree helpers (`fileTreeUtils.ts`) and `TriCheckbox.tsx`, renamed `1-Paste Magic` to `All-in-One File`, and replaced decorative pills and pulsing icon animations with steady status dots and Lucide icons.

### Fixed
* **Initial Tree Expansion Noise:** Prevented ignored top-level folders (such as `.archives`) from auto-expanding on initial load; defaults to expanding ancestor directories of active selections or up to three non-gitignored source folders.
* **Modal & Drawer Polish:** Added `Escape` key dismissal on `WideFileExplorerModal`, `RepoPickerModal`, and `HistoryDrawer`, improved WCAG contrast on primary apply actions (`--ok-solid`), and fixed singular/plural `file`/`files` labels in `Step3ReviewApply.tsx`.

## [1.3.1] - 2026-11-25

### Added
* **Opt-In `.gitignore` Support:** Added a **Show .gitignore** toggle (off by default) in the **Project Files** panel so AI agents can access gitignored files and folders (e.g. local docs, plans, or notes) with amber `ignored` badges, while keeping `node_modules`, `.git`, `.chat2diff`, build outputs, secrets (`.env`/keys), and binaries excluded.

## [1.3.0] - 2026-11-24

### Added
* **2-Mode Local Workbench (`npx chat2diff`):** Collapsible split-screen **Prepare & Send** view paired with **Review & Apply**.
* **Grounded Multi-Turn Follow-Up Sync:** **New Chat** vs **Same Chat (Follow-Up)** modes with persistent SHA-256 file hash tracking and automatic sync reports (`applied`, `partial`, `skipped`, `failed`, `undone`).
* **Zero-Bloat File Attachment & Native Clipboard:** Overwrites a single temporary cache file in `~/.chat2diff/cache/` and places the native file object on the OS clipboard (Windows, macOS, Linux) with both **1-Paste Magic** and **Separate File + Prompt** modes.
* **Hardened Multi-Format Patch Engine:** 4-backtick fenced Search/Replace parser and Unified Git Diff engine with multi-tier self-healing, explicit malformed-block reporting, smart path resolution, and automatic on-disk source attachment in **Copy Fix Prompt**.
* **IDE-Style Diff Reviewer:** Side-by-side and unified views with word-level highlighting, line wrapping, collapsible unchanged gaps, per-hunk apply, single-file apply, and 1-click Undo snapshots.
* **Local Security & CLI Polish:** `127.0.0.1` Host validation, constant-time per-session token auth, root-jail path guard, secret redaction, `--help`/`--version` CLI flags, Vitest suite, and cross-OS GitHub Actions CI.
