import { Clock, FolderGit2, FolderOpen, Moon, Sun, Zap } from 'lucide-react';
import { APP_VERSION } from '../../shared/constants.js';
import type { WizardStep } from '../../shared/types.js';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';

const VIEWS: Array<{ id: WizardStep; title: string; shortcut: string }> = [
  { id: 'prepare', title: 'Prepare & Send', shortcut: 'Alt+1' },
  { id: 'review', title: 'Review & Apply', shortcut: 'Alt+2' },
];

export function TopBar() {
  const {
    activeStep,
    setStep,
    selectedPaths,
    activeParse,
    appliedFilePaths,
    hasUnreadPatch,
    repoName,
    isGitRepo,
    gitBranch,
    clipboardWatchEnabled,
    clipboardAvailable,
    autoJumpToReview,
    darkMode,
    snapshots,
    setRepoPickerOpen,
    setHistoryDrawerOpen,
    toggleWatcher,
    toggleAutoJumpToReview,
    toggleDarkMode,
  } = useWorkbenchStore();

  const activeUndoCount = snapshots.filter((s) => !s.reverted).length;
  const pendingReviewCount = activeParse
    ? activeParse.files.filter((f) => f.status === 'ready' && !appliedFilePaths.has(f.filePath))
        .length
    : 0;

  return (
    <header className="border-b border-[var(--border-default)] bg-[var(--bg-deep)] px-4 min-h-14 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
      {/* Left: Brand Mark + Project Selector */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <svg
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px] text-[var(--text-primary)] shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="7.5" height="16" rx="1.5" />
            <rect x="13.5" y="4" width="7.5" height="16" rx="1.5" />
            <path d="M16 9.5h2.5M16 14.5h2.5" stroke="var(--accent)" />
          </svg>
          <span className="text-[15px] font-medium tracking-[-0.01em] text-[var(--text-primary)]">
            Chat2Diff
          </span>
          <span className="hidden sm:inline text-xs font-mono text-[var(--text-muted)] tabular-nums">
            v{APP_VERSION}
          </span>
        </div>

        <span className="text-[var(--border-strong)] select-none">/</span>

        <button
          type="button"
          onClick={() => setRepoPickerOpen(true)}
          className="h-8 flex items-center gap-2 px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)] transition-colors text-[13px] font-medium truncate max-w-[240px] sm:max-w-[300px] cursor-pointer"
          title="Switch project folder"
        >
          {isGitRepo ? (
            <FolderGit2 className="h-4 w-4 text-[var(--text-secondary)] shrink-0" strokeWidth={1.5} />
          ) : (
            <FolderOpen className="h-4 w-4 text-[var(--text-secondary)] shrink-0" strokeWidth={1.5} />
          )}
          <span className="truncate text-[var(--text-primary)]">{repoName}</span>
          {gitBranch && (
            <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-deep)] border border-[var(--border-default)] text-[var(--text-secondary)] font-mono shrink-0">
              {gitBranch}
            </span>
          )}
        </button>
      </div>

      {/* Center: Integrated Mode Switcher */}
      <nav
        aria-label="Workbench mode"
        className="order-3 lg:order-2 w-full lg:w-auto flex justify-center"
      >
        <div className="inline-flex items-center p-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-canvas)] w-full sm:w-auto">
          {VIEWS.map((view, idx) => {
            const active = activeStep === view.id;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setStep(view.id)}
                title={`${view.title} (${view.shortcut})`}
                className={`flex-1 sm:flex-initial h-7 px-3 rounded-[6px] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  {idx + 1}.
                </span>
                <span>{view.title}</span>

                {view.id === 'prepare' && selectedPaths.size > 0 && (
                  <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                    {selectedPaths.size}
                  </span>
                )}

                {view.id === 'review' && pendingReviewCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-[var(--ok)] font-medium">
                    {pendingReviewCount}
                  </span>
                )}

                {view.id === 'review' && hasUnreadPatch && (
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--ok)] shrink-0"
                    title="New reply detected"
                  />
                )}

                <kbd className="kbd-key hidden xl:inline-flex">{view.shortcut}</kbd>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Right: Watcher, Auto-Review, Undo History, Theme */}
      <div className="order-2 lg:order-3 flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void toggleWatcher()}
          disabled={!clipboardAvailable}
          className={`hidden sm:inline-flex h-8 items-center gap-2 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
            clipboardWatchEnabled && clipboardAvailable
              ? 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
              : 'border-[var(--border-default)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)]'
          }`}
          title={
            clipboardAvailable
              ? 'Toggle automatic detection when you copy an AI reply'
              : 'Clipboard auto-watch unavailable; paste AI replies in Review & Apply'
          }
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              !clipboardAvailable
                ? 'bg-[var(--text-muted)]'
                : clipboardWatchEnabled
                  ? 'bg-[var(--ok)]'
                  : 'bg-[var(--text-muted)]'
            }`}
          />
          <span>
            {!clipboardAvailable
              ? 'Manual paste'
              : clipboardWatchEnabled
                ? 'Listening'
                : 'Paused'}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleAutoJumpToReview}
          aria-pressed={autoJumpToReview}
          className={`hidden md:inline-flex h-8 items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
            autoJumpToReview
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
              : 'border-[var(--border-default)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)]'
          }`}
          title="Automatically switch to Review & Apply when an AI patch is copied to your clipboard"
        >
          <Zap
            className={`h-3.5 w-3.5 ${
              autoJumpToReview ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
            strokeWidth={1.5}
          />
          <span>{autoJumpToReview ? 'Auto-review on' : 'Auto-review off'}</span>
        </button>

        <button
          type="button"
          onClick={() => setHistoryDrawerOpen(true)}
          className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] transition-colors cursor-pointer"
          title="Open applied changes and undo snapshots"
        >
          <Clock className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
          <span className="hidden sm:inline">Undo History</span>
          {activeUndoCount > 0 && (
            <span className="font-mono text-xs tabular-nums px-1.5 py-0.5 rounded bg-[var(--bg-deep)] border border-[var(--border-default)] text-[var(--text-secondary)]">
              {activeUndoCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={toggleDarkMode}
          aria-label="Toggle color theme"
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          {darkMode ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>
    </header>
  );
}
