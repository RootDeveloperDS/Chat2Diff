<div align="center">

<img src="docs/assets/logo.svg" alt="Chat2Diff Logo" width="88" />

# Chat2Diff

**Use ChatGPT, Gemini, Claude, DeepSeek, or Grok on your own project folder — safely, visually, and without copy-paste chaos.**

*Pick the files you want help with, paste one clean bundle into any AI chat you already use, and preview every code change side-by-side with **1-click Undo**. Runs 100% locally on your computer.*

<p>
  <a href="https://github.com/RootDeveloperDS/Chat2Diff/stargazers"><img src="https://img.shields.io/github/stars/RootDeveloperDS/Chat2Diff?style=flat-square&color=e09f3e&label=Stars" alt="GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/chat2diff"><img src="https://img.shields.io/badge/npm-v2.0.0-cb3837.svg?style=flat-square" alt="npm v2.0.0" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-4cc38a.svg?style=flat-square" alt="License MIT" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node-%3E%3D20.11.0-339933.svg?style=flat-square" alt="Node 20.11+" /></a>
  <a href="#quick-start-in-30-seconds"><img src="https://img.shields.io/badge/Platforms-Windows_%7C_macOS_%7C_Linux-262421.svg?style=flat-square" alt="Windows, macOS, Linux" /></a>
  <a href="SECURITY.md"><img src="https://img.shields.io/badge/Privacy-100%25_Local-1f1b16.svg?style=flat-square" alt="100% Local" /></a>
</p>

[**What Is It?**](#what-is-chat2diff) · [**How It Works**](#how-it-works-3-simple-steps) · [**Quick Start**](#quick-start-in-30-seconds) · [**Screenshots**](#inside-the-workbench-real-screenshots) · [**FAQ**](#quick-faq-for-first-time-users) · [**Security**](#local-security-architecture) · [**Give a Star ⭐**](https://github.com/RootDeveloperDS/Chat2Diff)

<br />

<img src="docs/screenshots/prepare-dark.png" alt="Chat2Diff Local Workbench" width="900" />

</div>

---

## What Is Chat2Diff?

If you have ever built a website, script, or app using **ChatGPT, Gemini, or Claude in your browser**, you know how quickly manual copy-pasting turns messy:

* You open 8 files one by one just to paste code into your chat window.
* The AI replies with partial snippets like `// ... existing code ...`, leaving you guessing where to paste them.
* One wrong paste breaks something that worked two minutes ago—and you can't remember what you changed.
* Downloading project snapshots leaves `context (1).txt`, `context (2).txt`, `context (19).txt` scattered across your `Downloads` folder.
* Paid AI coding editors charge extra API fees or monthly subscriptions, even when you *already* pay for (or use free) ChatGPT, Gemini, or Claude.

**Chat2Diff solves all of that with one local command.** It gives you a clean visual workspace in your browser where you pick your files, copy a ready-to-use prompt or single file attachment, paste the AI's reply back, review every line before anything changes, and undo any mistake in one click.

> **No API keys · No cloud uploads · No browser scraping · Works with any programming language or folder**

### Before vs. After Chat2Diff

| Without Chat2Diff | With Chat2Diff |
| :--- | :--- |
| Hunting through folders and copy-pasting files one at a time | Select entire folders, filter instantly, or open the **Wide 3-Column Explorer (`Ctrl+K`)** to pick files in seconds |
| Cluttering your `Downloads` folder with dozens of exported `.txt` files | Overwrites 1 single cache file and copies it straight to your clipboard — press `Ctrl+V` in chat to attach |
| Accidentally leaking `.env` secrets or API keys into a chat window | Automatically hides `.env` / private key files and masks common API tokens before copying |
| Guessing where an AI's snippet belongs and breaking working code | Shows exact **red (removed)** vs **green (added)** changes side-by-side before touching disk |
| By message 3, the AI forgets which files you actually applied or reverted | **Same Chat (Follow-Up)** keeps the AI in sync with what changed—without re-uploading unchanged files |
| Stuck with a broken app after applying a bad suggestion | Every apply saves a local backup so **1-click Undo** restores your files byte-for-byte |

---

## How It Works (3 Simple Steps)

You don't need to know Git or complex developer tooling to use Chat2Diff:

### Step 1 — Choose the files you want help with
Open any project folder on your computer. Check a few files, pick a whole folder, or filter to files you recently edited. On large projects (hundreds of files), press **`Ctrl+K`** (or click **Expand**) to browse in a roomy 3-column explorer with zero cramped scrolling.

### Step 2 — Paste into any AI chat you already use
Pick what you're trying to do (**Fix a Bug**, **Add a Feature**, **Improve Code**, or **Review Only**), write what you want in plain English, and optionally paste any error message.
* **Small tasks:** Click **Copy Prompt & Code (Text)** and paste directly into ChatGPT, Gemini, Claude, DeepSeek, or Grok.
* **Larger tasks:** Click **Copy All-in-One File (`Ctrl+V`)**, press `Ctrl+V` in your AI chat to attach the single clean file, and type `go`.

### Step 3 — Review & Apply safely (with 1-click Undo)
Copy the AI's response back from your chat—Chat2Diff watches your clipboard automatically (or press **`Ctrl+V`** anywhere in the Chat2Diff window). Inspect every proposed line in **Side-by-Side** or **Unified** view, apply only the changes you want, and revert any batch anytime from **Undo History**.

---

## Quick Start in 30 Seconds

**Only requirement:** [Node.js](https://nodejs.org/) **20.11 or newer** installed on Windows, macOS, or Linux.

Open your terminal inside any project folder and run:

```bash
npx chat2diff
```

Want to point to a specific folder, or install it globally so `chat2diff` works anywhere?

```bash
# Target a specific folder directly
npx chat2diff ./path/to/your-project

# Or install globally once
npm install -g chat2diff
chat2diff
```

Chat2Diff starts a private local server on your machine (`127.0.0.1`) and opens the workbench automatically in your browser.

---

## Quick FAQ for First-Time Users

* **Do I need an OpenAI, Anthropic, or Google API key?**  
  **No.** Chat2Diff works with the normal web or desktop AI chatbots you already use (free or paid).
* **Is my code sent to any Chat2Diff server?**  
  **No.** Chat2Diff has zero cloud servers, accounts, or analytics. Everything stays on your machine (`127.0.0.1`) until *you* choose to paste into your AI chat.
* **What if I don't use Git?**  
  Chat2Diff works on **any** folder (even a plain folder of HTML/CSS files). When your folder *is* a Git repository, you also get a handy **Changed** filter to grab uncommitted edits in one click.
* **What if an AI reply won't apply cleanly?**  
  Chat2Diff's patch engine automatically heals common formatting drift. If a block still doesn't match, click **Copy Fix Prompt**—it automatically attaches the exact current file from disk so the AI can fix it in one reply.

---

## Inside the Workbench (Real Screenshots)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/prepare-dark.png" alt="Prepare and Send Dark Mode" width="440" /><br />
      <b>1. Prepare &amp; Send (Dark)</b><br />
      <sub>Pick files on the left, describe your goal on the right, and copy in one click</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/wide-explorer-dark.png" alt="Wide 3-Column File Explorer" width="440" /><br />
      <b>Wide File Explorer (<code>Ctrl+K</code>)</b><br />
      <sub>Browse folders, <code>Shift+Click</code> ranges, and watch ChatGPT / Claude / Gemini token budgets</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/review-diff-dark.png" alt="Review and Apply Diff Viewer" width="440" /><br />
      <b>2. Review &amp; Apply</b><br />
      <sub>Inspect every change word-by-word, apply individual hunks or whole files, or undo anytime</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/prepare-light.png" alt="Warm Paper Light Mode" width="440" /><br />
      <b>Warm Light Theme</b><br />
      <sub>Switch comfortably between dark and light themes from the top bar</sub>
    </td>
  </tr>
</table>

---

## Architecture at a Glance

```mermaid
flowchart LR
    Repo["Your Local Folder\n(Git or non-Git)"] <-->|"Root-Jail Guard\n& Backup Snapshots"| Server["Chat2Diff Local Server\n(127.0.0.1 · Hono + WebSocket)"]
    Server <-->|"Session Token Auth"| UI["Browser Workbench\nPrepare & Send | Review & Apply"]
    Server <-->|"Native File Paste\n& Clipboard Detection"| Clip["OS Clipboard\n(Windows · macOS · Linux)"]
    Clip <-->|"You Paste Manually\nZero APIs or Scraping"| AI["Any AI Chatbot\nChatGPT · Gemini · Claude · DeepSeek · Grok"]
```

---

## Feature Deep-Dive (For Power Users)

* **Built for Large Repositories:** Resizable split panel (`320px`–`760px`), `All` / `Selected` / `Changed` tabs, flat ranked search with one-click **`Select all N matches`**, opt-in **Show `.gitignore`** toggle (while keeping `node_modules`, `.git`, build folders, binaries, >`250 KB` files, and secrets hidden), and the `Ctrl+K` **Wide 3-Column Explorer** with folder scoping, sorting, and `Shift+Click` range selection.
* **Zero-Bloat Attachment & Multi-Turn Sync:** Choose **All-in-One File** (1 `Ctrl+V` + send `"go"`) or **Separate File + Prompt**, backed by a single overwritten cache file in `~/.chat2diff/cache/` (with **Copy Path** and **Save `.txt`** fallbacks). On Turn 2+, **Same Chat (Follow-Up)** tracks SHA-256 file hashes in `~/.chat2diff/sent-hashes.json` and attaches only what changed (**Auto Delta**, **Text Only**, or **All Selected**).
* **Self-Healing Patch Engine & Diff Reviewer:** Instructs models to wrap edits in 4-backtick fences (`Search & Replace` or `Unified Git Diff`), resolves path prefixes, preserves `CRLF`/`LF` line endings, warns on sensitive files (`.env`, `.github/workflows`, `package.json`, `Dockerfile`, credentials), supports per-hunk apply/skip, and checks disk SHA-256 hashes before writing.

---

## Local Security Architecture

* **Localhost-Only Server:** Binds strictly to `127.0.0.1`, validates the `Host` header (`localhost` / `127.0.0.1`) against DNS rebinding, and enforces a random 192-bit per-launch `X-Chat2Diff-Token` verified with `crypto.timingSafeEqual`.
* **Root-Jail Path Guard:** `resolveSafeRepoPath` blocks empty paths, absolute paths, `..` traversal, `.git/` and `.chat2diff/` internal directories, and symlinks escaping the active repository root.
* **Secret Protection:** Automatically skips `.env*` (except `.env.example`, `.env.sample`, `.env.template`), `.pem`, `.key`, `id_rsa`, `id_ed25519`, and service-account files; detects and masks OpenAI, Google, GitHub, AWS, Groq, Slack, and PEM keys before copying.
* **Atomic 1-Click Undo:** Every apply saves pre-apply byte backups inside `.git/chat2diff/snapshots/` (or `.chat2diff/snapshots/`).

See [`SECURITY.md`](SECURITY.md) for the complete security breakdown and vulnerability reporting guidelines.

---

## Technical Reference

<details>
<summary><b>CLI Flags &amp; Keyboard Shortcuts</b></summary>

```text
Usage: npx chat2diff [directory] [options]

Arguments:
  directory          Target project folder (default: current working directory)

Options:
  -p, --port <num>   Localhost port to bind (default: 4310, auto-increments if busy)
  --no-open          Start server without auto-opening your browser
  --no-watch         Start with automatic clipboard listener paused
  -v, --version      Print Chat2Diff version
  -h, --help         Show help message
```

| Shortcut | Action |
| :--- | :--- |
| `Alt + 1` | Switch to **1. Prepare & Send** |
| `Alt + 2` | Switch to **2. Review & Apply** |
| `Ctrl + K` / `Cmd + K` | Toggle **Wide 3-Column File Explorer** (in Prepare mode) |
| `Ctrl + V` / `Cmd + V` | **Paste-Anywhere** outside inputs to parse an AI patch immediately |
| `Shift + Click` | Range-select or range-deselect files inside the Wide File Explorer |
| `Esc` | Clear active filter or close open modals/drawers |

</details>

<details>
<summary><b>Tech Stack, Local HTTP API &amp; Repository Layout</b></summary>

* **Frontend:** React 19, TypeScript, Tailwind CSS v4, Zustand 5, Lucide Icons, `diff`
* **Backend & CLI:** Node.js 20.11+, Hono (`@hono/node-server`), WebSocket (`ws`), `zod`, `ignore`, `clipboardy`, `open`, `tsup`
* **Tests:** Vitest unit and Hono integration suite (`tests/*.test.ts`)

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/v1/workspace` | Active project info, Git branch, watcher status, recent repos |
| `GET /api/v1/filesystem/list` | Browse local directories for the project switcher modal |
| `POST /api/v1/workspace/open` | Switch active repository root |
| `GET /api/v1/files/tree` | Scan project tree (optional `?includeGitignored=true`) |
| `POST /api/v1/pack` | Build inline prompt or overwrite single cache file + copy to clipboard |
| `POST /api/v1/patch/parse` | Parse & preview Search/Replace or Unified Git Diff patches |
| `POST /api/v1/patch/apply` | Verify disk SHA-256, create snapshot backup, and write selected changes |
| `GET /api/v1/history` & `POST .../undo` | List snapshots and restore pre-apply bytes in one click |
| `POST /api/v1/watcher/toggle` | Toggle automatic clipboard patch detection |

```text
Chat2Diff/
├── src/
│   ├── shared/                 # Platform-neutral types, limits, and presets
│   ├── server/
│   │   ├── app.ts              # Hono API, auth middleware, static SPA server
│   │   ├── cli.ts              # CLI entrypoint, port finder, WS bridge
│   │   └── core/               # repoScanner, pathGuard, secretGuard, promptBuilder,
│   │                           # patchEngine, snapshotManager, fileClipboard, clipboardWatcher
│   └── client/
│       ├── App.tsx             # Resizable workbench shell, shortcuts, toasts
│       ├── store/              # Zustand workbench state & localStorage persistence
│       ├── lib/                # API client, WS listener, fileTreeUtils
│       └── components/         # TopBar, Step1SelectFiles, WideFileExplorerModal,
│                               # Step2DescribeTask, Step3ReviewApply, RepoPickerModal, HistoryDrawer
├── tests/                      # Vitest test suite (guards, scanner, patch engine, API + undo)
└── docs/                       # Brand mark & screenshots
```

</details>

<details>
<summary><b>Run From Source &amp; Quality Gate</b></summary>

```bash
git clone https://github.com/RootDeveloperDS/Chat2Diff.git
cd Chat2Diff
npm install

# Run Vite client + Hono server concurrently (UI: http://localhost:5173)
npm run dev

# Full quality gate: TypeScript + Vitest + Vite & tsup build
npm run check

# Preview exact files bundled for npm
npm pack --dry-run
```

</details>

---

## Contributing & Community

Contributions, bug reports, parser edge cases, and documentation improvements are always welcome!
* Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for architecture notes and the pull request checklist.
* Follow our [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
* Open a [Bug Report](https://github.com/RootDeveloperDS/Chat2Diff/issues/new?template=bug_report.yml) or [Feature Request](https://github.com/RootDeveloperDS/Chat2Diff/issues/new?template=feature_request.yml).
* Report security issues privately via [`SECURITY.md`](SECURITY.md).

## License

Released under the **MIT License** — see [`LICENSE`](LICENSE) (`Copyright (c) 2026 Devansh Sharma (RootDeveloperDS)`).

---

<div align="center">

### Like What Chat2Diff Does?

If Chat2Diff saves you from copy-paste headaches, messy Downloads folders, or broken AI edits, **consider dropping a ⭐ on GitHub** — it helps more developers and beginners find local-first tools.

**Built & maintained by [Devansh Sharma (@RootDeveloperDS)](https://github.com/RootDeveloperDS)**  
[npm Package](https://www.npmjs.com/package/chat2diff) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security Policy](SECURITY.md)

</div>
