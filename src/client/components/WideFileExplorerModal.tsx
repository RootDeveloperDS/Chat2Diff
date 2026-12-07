import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FileCode2,
  Folder,
  FolderOpen,
  GitBranch,
  Search,
  X,
} from 'lucide-react';
import { MODEL_LIMITS, evaluateModelFit } from '../../shared/constants.js';
import type { FileTreeNode, ModelFitLevel } from '../../shared/types.js';
import {
  buildSelectedFolderGroups,
  buildTokenMap,
  flattenFileNodes,
  getLeafPaths,
  matchesSearchQuery,
  scoreSearchMatch,
  type FlatFileItem,
} from '../lib/fileTreeUtils.js';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';
import { TriCheckbox } from './TriCheckbox.js';

type ExplorerScope =
  | { kind: 'all' }
  | { kind: 'changed' }
  | { kind: 'selected' }
  | { kind: 'folder'; folderPath: string };

type SortMode = 'name' | 'tokens_desc' | 'selected_first';

function fitColor(level: ModelFitLevel): string {
  if (level === 'great') return 'var(--ok)';
  if (level === 'tight') return 'var(--warn)';
  return 'var(--err)';
}

function fitLabel(level: ModelFitLevel): string {
  if (level === 'great') return 'Fits';
  if (level === 'tight') return 'Tight';
  return 'Over';
}

export function WideFileExplorerModal() {
  const {
    wideExplorerOpen,
    setWideExplorerOpen,
    repoName,
    gitBranch,
    fileTree,
    totalFiles,
    changedPaths,
    selectedPaths,
    includeGitignored,
    gitignoredCount,
    toggleIncludeGitignored,
    toggleNodeSelection,
    addPathsToSelection,
    removePathsFromSelection,
    clearSelection,
  } = useWorkbenchStore();

  const [scope, setScope] = useState<ExplorerScope>({ kind: 'all' });
  const [includeSubfolders, setIncludeSubfolders] = useState(true);
  const [localQuery, setLocalQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('name');
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const lastClickedIndexRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!wideExplorerOpen) return;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setWideExplorerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [wideExplorerOpen, setWideExplorerOpen]);

  useEffect(() => {
    lastClickedIndexRef.current = null;
  }, [scope, localQuery, includeSubfolders, sortMode]);

  const allFlatFiles = useMemo(() => flattenFileNodes(fileTree), [fileTree]);
  const tokenMap = useMemo(() => buildTokenMap(fileTree), [fileTree]);
  const changedSet = useMemo(() => new Set(changedPaths), [changedPaths]);

  const selectedTokens = useMemo(() => {
    let total = 0;
    for (const p of selectedPaths) total += tokenMap.get(p) ?? 0;
    return total;
  }, [selectedPaths, tokenMap]);

  const modelFit = useMemo(() => evaluateModelFit(selectedTokens), [selectedTokens]);
  const selectedGroups = useMemo(
    () => buildSelectedFolderGroups(selectedPaths, tokenMap),
    [selectedPaths, tokenMap]
  );

  const scopedFiles = useMemo(() => {
    let base: FlatFileItem[];
    if (scope.kind === 'all') {
      base = allFlatFiles;
    } else if (scope.kind === 'changed') {
      base = allFlatFiles.filter((f) => changedSet.has(f.path));
    } else if (scope.kind === 'selected') {
      base = allFlatFiles.filter((f) => selectedPaths.has(f.path));
    } else {
      const prefix = `${scope.folderPath}/`;
      base = allFlatFiles.filter((f) =>
        includeSubfolders ? f.path.startsWith(prefix) : f.folder === scope.folderPath
      );
    }

    const filtered = localQuery.trim()
      ? base.filter((f) => matchesSearchQuery(f, localQuery))
      : base;

    const sorted = [...filtered];
    if (localQuery.trim()) {
      sorted.sort((a, b) => {
        const scoreDiff = scoreSearchMatch(a, localQuery) - scoreSearchMatch(b, localQuery);
        if (scoreDiff !== 0) return scoreDiff;
        return a.path.localeCompare(b.path);
      });
    } else if (sortMode === 'tokens_desc') {
      sorted.sort((a, b) => b.estimatedTokens - a.estimatedTokens || a.path.localeCompare(b.path));
    } else if (sortMode === 'selected_first') {
      sorted.sort((a, b) => {
        const aSel = selectedPaths.has(a.path) ? 0 : 1;
        const bSel = selectedPaths.has(b.path) ? 0 : 1;
        if (aSel !== bSel) return aSel - bSel;
        return a.path.localeCompare(b.path);
      });
    } else {
      sorted.sort((a, b) => a.path.localeCompare(b.path));
    }

    return sorted;
  }, [allFlatFiles, scope, changedSet, selectedPaths, includeSubfolders, localQuery, sortMode]);

  if (!wideExplorerOpen) return null;

  const visiblePaths = scopedFiles.map((f) => f.path);
  const visibleSelectedCount = visiblePaths.filter((p) => selectedPaths.has(p)).length;
  const allVisibleSelected = visiblePaths.length > 0 && visibleSelectedCount === visiblePaths.length;

  const toggleDirExpand = (dirPath: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const handleRowClick = (idx: number, filePath: string, shiftKey: boolean) => {
    const isCurrentlySelected = selectedPaths.has(filePath);
    if (shiftKey && lastClickedIndexRef.current !== null) {
      const start = Math.min(lastClickedIndexRef.current, idx);
      const end = Math.max(lastClickedIndexRef.current, idx);
      const rangePaths = scopedFiles.slice(start, end + 1).map((f) => f.path);
      if (isCurrentlySelected) {
        removePathsFromSelection(rangePaths);
      } else {
        addPathsToSelection(rangePaths);
      }
    } else if (isCurrentlySelected) {
      removePathsFromSelection([filePath]);
    } else {
      addPathsToSelection([filePath]);
    }
    lastClickedIndexRef.current = idx;
  };

  const renderFolderTree = (nodes: FileTreeNode[], depth: number) => {
    return nodes
      .filter((n) => n.type === 'directory')
      .map((dir) => {
        const hasSubDirs = (dir.children ?? []).some((c) => c.type === 'directory');
        const isExpanded = expandedDirs.has(dir.path);
        const isActive = scope.kind === 'folder' && scope.folderPath === dir.path;
        const leaves = getLeafPaths(dir);
        const selCount = leaves.filter((p) => selectedPaths.has(p)).length;
        const checkState: 'checked' | 'unchecked' | 'indeterminate' =
          selCount === 0 ? 'unchecked' : selCount === leaves.length ? 'checked' : 'indeterminate';

        return (
          <div key={dir.path}>
            <div
              className={`flex items-center gap-1.5 h-8 pr-2 rounded-[6px] text-[13px] transition-colors cursor-pointer ${
                isActive
                  ? 'wb-active-step text-[var(--text-primary)] font-medium border border-[var(--border-default)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
              style={{ paddingLeft: `${depth * 12 + 6}px` }}
              onClick={() => setScope({ kind: 'folder', folderPath: dir.path })}
            >
              {hasSubDirs ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleDirExpand(dir.path);
                  }}
                  aria-label={isExpanded ? 'Collapse folder' : 'Expand folder'}
                  className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                >
                  {isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                </button>
              ) : (
                <span className="w-[18px] shrink-0" />
              )}

              <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center">
                <TriCheckbox
                  state={checkState}
                  onChange={() => toggleNodeSelection(dir)}
                  ariaLabel={`Select folder ${dir.name}`}
                />
              </span>

              {isActive ? (
                <FolderOpen className="h-4 w-4 text-[var(--accent)] shrink-0" strokeWidth={1.5} />
              ) : (
                <Folder
                  className={`h-4 w-4 shrink-0 ${
                    dir.gitignored ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]'
                  }`}
                  strokeWidth={1.5}
                />
              )}

              <span className="truncate flex-1">{dir.name}</span>

              <span
                className={`text-xs font-mono tabular-nums shrink-0 ${
                  selCount > 0 ? 'text-[var(--accent-text)] font-medium' : 'text-[var(--text-muted)]'
                }`}
              >
                {selCount > 0 ? `${selCount}/${dir.fileCount}` : dir.fileCount}
              </span>
            </div>

            {hasSubDirs && isExpanded && dir.children && (
              <div>{renderFolderTree(dir.children, depth + 1)}</div>
            )}
          </div>
        );
      });
  };

  const scopeLabel =
    scope.kind === 'all'
      ? 'All repository files'
      : scope.kind === 'changed'
        ? 'Uncommitted Git changes'
        : scope.kind === 'selected'
          ? 'Currently selected files'
          : scope.folderPath;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.72)' }}
      onClick={() => setWideExplorerOpen(false)}
    >
      <div
        className="w-full max-w-[1380px] h-[88vh] rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] flex flex-col overflow-hidden wb-enter"
        style={{ boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-default)] bg-[var(--bg-deep)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
              File Explorer
            </h2>
            <span className="text-xs font-mono text-[var(--text-muted)] truncate">
              {repoName}
              {gitBranch ? ` / ${gitBranch}` : ''}
            </span>
            <span className="hidden sm:inline text-[var(--border-strong)]">·</span>
            <span className="hidden sm:inline text-xs font-mono tabular-nums text-[var(--text-secondary)]">
              {selectedPaths.size} of {totalFiles} selected (~{selectedTokens.toLocaleString()} tok)
            </span>
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
            <div className="relative w-full sm:w-72">
              <Search
                className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.5}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={localQuery}
                onChange={(e) => setLocalQuery(e.target.value)}
                placeholder="Search paths or filenames"
                className="wb-input w-full h-9 pl-9 pr-8 text-[13px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              {localQuery && (
                <button
                  type="button"
                  onClick={() => setLocalQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void toggleIncludeGitignored()}
              aria-pressed={includeGitignored}
              className={`h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer shrink-0 ${
                includeGitignored
                  ? 'border-[var(--warn-border)] bg-[var(--warn-soft)] text-[var(--warn)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              title="Show files ignored by .gitignore"
            >
              {includeGitignored ? (
                <Eye className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <EyeOff className="h-4 w-4" strokeWidth={1.5} />
              )}
              <span className="hidden md:inline">Show .gitignore</span>
              {includeGitignored && gitignoredCount > 0 && (
                <span className="font-mono tabular-nums">({gitignoredCount})</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setWideExplorerOpen(false)}
              className="h-9 px-4 rounded-lg text-[13px] font-medium wb-btn-primary cursor-pointer shrink-0"
            >
              Done ({selectedPaths.size})
            </button>
          </div>
        </div>

        {/* 3-Column Explorer Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-default)]">
          {/* Column 1: Scopes & Folders */}
          <aside className="lg:col-span-3 bg-[var(--bg-deep)] flex flex-col min-h-0">
            <div className="p-3 space-y-1 border-b border-[var(--border-default)] shrink-0">
              <button
                type="button"
                onClick={() => setScope({ kind: 'all' })}
                className={`w-full h-8 px-2.5 rounded-[6px] text-[13px] flex items-center justify-between transition-colors cursor-pointer ${
                  scope.kind === 'all'
                    ? 'wb-active-step text-[var(--text-primary)] font-medium border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] border border-transparent'
                }`}
              >
                <span>All files</span>
                <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {totalFiles}
                </span>
              </button>

              {changedPaths.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScope({ kind: 'changed' })}
                  className={`w-full h-8 px-2.5 rounded-[6px] text-[13px] flex items-center justify-between transition-colors cursor-pointer ${
                    scope.kind === 'changed'
                      ? 'wb-active-step text-[var(--text-primary)] font-medium border border-[var(--border-default)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] border border-transparent'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} />
                    <span>Git changed</span>
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--accent-text)]">
                    {changedPaths.length}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setScope({ kind: 'selected' })}
                className={`w-full h-8 px-2.5 rounded-[6px] text-[13px] flex items-center justify-between transition-colors cursor-pointer ${
                  scope.kind === 'selected'
                    ? 'wb-active-step text-[var(--text-primary)] font-medium border border-[var(--border-default)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] border border-transparent'
                }`}
              >
                <span>Selected</span>
                <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
                  {selectedPaths.size}
                </span>
              </button>
            </div>

            <div className="px-3 pt-3 pb-1.5 text-xs font-medium text-[var(--text-muted)] shrink-0">
              Folders
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-3 space-y-0.5">
              {renderFolderTree(fileTree, 0)}
            </div>
          </aside>

          {/* Column 2: Spacious File List */}
          <section className="lg:col-span-6 flex flex-col min-h-0 bg-[var(--bg-surface)]">
            <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[13px] font-medium font-mono truncate text-[var(--text-primary)]">
                  {scopeLabel}
                </span>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                  ({scopedFiles.length})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {scope.kind === 'folder' && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeSubfolders}
                      onChange={(e) => setIncludeSubfolders(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-[var(--accent)] cursor-pointer"
                    />
                    <span>Subfolders</span>
                  </label>
                )}

                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sort files"
                  className="h-7 px-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)] cursor-pointer"
                >
                  <option value="name">Sort: Path</option>
                  <option value="tokens_desc">Sort: Largest tokens</option>
                  <option value="selected_first">Sort: Selected first</option>
                </select>

                <button
                  type="button"
                  disabled={visiblePaths.length === 0}
                  onClick={() =>
                    allVisibleSelected
                      ? removePathsFromSelection(visiblePaths)
                      : addPathsToSelection(visiblePaths)
                  }
                  className="h-7 px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  {allVisibleSelected
                    ? `Deselect visible (${visiblePaths.length})`
                    : `Select visible (${visiblePaths.length})`}
                </button>
              </div>
            </div>

            <div className="px-4 py-1.5 border-b border-[var(--border-default)] bg-[var(--bg-deep)]/60 grid grid-cols-12 text-xs text-[var(--text-muted)] shrink-0">
              <div className="col-span-9 pl-7">File</div>
              <div className="col-span-3 text-right">Tokens</div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-default)]">
              {scopedFiles.length === 0 ? (
                <div className="p-10 text-center text-[13px] text-[var(--text-muted)]">
                  No matching files in this view
                </div>
              ) : (
                scopedFiles.map((file, idx) => {
                  const checked = selectedPaths.has(file.path);
                  const isChanged = changedSet.has(file.path);
                  return (
                    <div
                      key={file.path}
                      onClick={(e) => handleRowClick(idx, file.path, e.shiftKey)}
                      className={`px-4 py-2 grid grid-cols-12 items-center gap-2 cursor-pointer transition-colors select-none ${
                        checked ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-raised)]'
                      }`}
                    >
                      <div className="col-span-9 flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRowClick(idx, file.path, e.shiftKey);
                          }}
                          className="h-4 w-4 rounded accent-[var(--accent)] cursor-pointer shrink-0"
                        />
                        <FileCode2
                          className="h-4 w-4 text-[var(--text-muted)] shrink-0"
                          strokeWidth={1.5}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                              {file.name}
                            </span>
                            {isChanged && (
                              <span className="text-xs font-mono text-[var(--accent-text)] shrink-0">
                                modified
                              </span>
                            )}
                            {file.gitignored && (
                              <span className="text-xs text-[var(--warn)] shrink-0">ignored</span>
                            )}
                          </div>
                          {file.folder !== '(root)' && (
                            <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                              {file.folder}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="col-span-3 text-right font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                        {file.estimatedTokens.toLocaleString()}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2 border-t border-[var(--border-default)] bg-[var(--bg-deep)]/50 text-xs text-[var(--text-muted)] flex items-center justify-between shrink-0">
              <span>Click row to toggle · Hold Shift + Click to select a range</span>
              <span className="font-mono tabular-nums">
                {visibleSelectedCount}/{scopedFiles.length} checked
              </span>
            </div>
          </section>

          {/* Column 3: Selected Bundle & Model Budget */}
          <aside className="lg:col-span-3 bg-[var(--bg-deep)] flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-[var(--border-default)] flex items-center justify-between shrink-0">
              <span className="text-[13px] font-medium text-[var(--text-primary)] tabular-nums">
                Selected bundle ({selectedPaths.size})
              </span>
              {selectedPaths.size > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--err)] transition-colors cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Live Budget Card */}
            <div className="p-3 border-b border-[var(--border-default)] space-y-2 shrink-0">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-[var(--text-secondary)]">Estimated tokens</span>
                <span className="text-sm font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  ~{selectedTokens.toLocaleString()}
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                {(
                  [
                    ['ChatGPT', MODEL_LIMITS.chatgpt, modelFit.chatgpt],
                    ['Claude', MODEL_LIMITS.claude, modelFit.claude],
                    ['Gemini', MODEL_LIMITS.gemini, modelFit.gemini],
                  ] as const
                ).map(([label, limit, level]) => {
                  const pct = Math.min(100, Math.round((selectedTokens / limit) * 100));
                  return (
                    <div key={label} className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-secondary)]">{label}</span>
                        <span
                          className="font-mono tabular-nums"
                          style={{ color: fitColor(level) }}
                        >
                          {fitLabel(level)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-[var(--border-default)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${Math.max(selectedTokens > 0 ? 3 : 0, pct)}%`,
                            backgroundColor: fitColor(level),
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Selected Files Grouped by Folder */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
              {selectedGroups.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  Select files or folders from the center list to include them in your prompt
                </div>
              ) : (
                selectedGroups.map((group) => (
                  <div key={group.folder} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          group.folder !== '(root)' &&
                          setScope({ kind: 'folder', folderPath: group.folder })
                        }
                        className="font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] truncate text-left cursor-pointer"
                        title={group.folder}
                      >
                        {group.folder}
                      </button>
                      <button
                        type="button"
                        onClick={() => removePathsFromSelection(group.files.map((f) => f.path))}
                        className="text-[var(--text-muted)] hover:text-[var(--err)] shrink-0 cursor-pointer"
                        title={`Remove all in ${group.folder}`}
                      >
                        Remove ({group.files.length})
                      </button>
                    </div>

                    <div className="space-y-0.5">
                      {group.files.map((f) => (
                        <div
                          key={f.path}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs"
                        >
                          <span className="truncate text-[var(--text-primary)]">{f.name}</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono tabular-nums text-[var(--text-muted)]">
                              {f.tokens.toLocaleString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => removePathsFromSelection([f.path])}
                              aria-label={`Remove ${f.name}`}
                              className="text-[var(--text-muted)] hover:text-[var(--err)] cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
