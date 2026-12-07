import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Eye,
  EyeOff,
  FileCode2,
  Folder,
  GitBranch,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { evaluateModelFit } from '../../shared/constants.js';
import type { FileTreeNode, ModelFitLevel } from '../../shared/types.js';
import {
  buildSelectedFolderGroups,
  buildTokenMap,
  collectAllDirPaths,
  flattenFileNodes,
  getAncestorDirPaths,
  getLeafPaths,
  matchesSearchQuery,
  scoreSearchMatch,
} from '../lib/fileTreeUtils.js';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';
import { TriCheckbox } from './TriCheckbox.js';

type FileTab = 'all' | 'selected' | 'changed';

function FitStatus({ label, level }: { label: string; level: ModelFitLevel }) {
  const color =
    level === 'great' ? 'var(--ok)' : level === 'tight' ? 'var(--warn)' : 'var(--err)';
  const text =
    level === 'great' ? 'Fits easily' : level === 'tight' ? 'Tight fit' : 'Too large';

  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span className="text-[var(--text-muted)]">{label}</span>
      <span className="inline-flex items-center gap-1 font-medium" style={{ color }}>
        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <span>{text}</span>
      </span>
    </span>
  );
}

export function Step1SelectFiles() {
  const {
    repoPath,
    fileTree,
    totalFiles,
    skippedSecretsCount,
    skippedBinaryCount,
    gitignoredCount,
    includeGitignored,
    changedPaths,
    selectedPaths,
    searchQuery,
    isLoadingTree,
    setSearchQuery,
    toggleNodeSelection,
    selectAllFiles,
    selectChangedFiles,
    toggleIncludeGitignored,
    addPathsToSelection,
    removePathsFromSelection,
    clearSelection,
    refreshTree,
    setFilePanelCollapsed,
    setWideExplorerOpen,
  } = useWorkbenchStore();

  const [activeTab, setActiveTab] = useState<FileTab>('all');
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setExpandedDirs(new Set());
    setActiveTab('all');
  }, [repoPath]);

  useEffect(() => {
    if (fileTree.length === 0) return;
    setExpandedDirs((prev) => {
      if (prev.size > 0) return prev;
      if (selectedPaths.size > 0) {
        return new Set(getAncestorDirPaths(selectedPaths));
      }
      const defaultTopDirs = fileTree
        .filter((n) => n.type === 'directory' && !n.gitignored)
        .slice(0, 3)
        .map((n) => n.path);
      return new Set(defaultTopDirs);
    });
  }, [fileTree, selectedPaths]);

  useEffect(() => {
    if (activeTab === 'changed' && changedPaths.length === 0) {
      setActiveTab('all');
    }
  }, [activeTab, changedPaths.length]);

  const tokenMap = useMemo(() => buildTokenMap(fileTree), [fileTree]);
  const allFlatFiles = useMemo(() => flattenFileNodes(fileTree), [fileTree]);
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

  const flatSearchMatches = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return [];
    const pool =
      activeTab === 'selected'
        ? allFlatFiles.filter((f) => selectedPaths.has(f.path))
        : activeTab === 'changed'
          ? allFlatFiles.filter((f) => changedSet.has(f.path))
          : allFlatFiles;

    return pool
      .filter((f) => matchesSearchQuery(f, trimmed))
      .sort((a, b) => {
        const scoreDiff = scoreSearchMatch(a, trimmed) - scoreSearchMatch(b, trimmed);
        if (scoreDiff !== 0) return scoreDiff;
        return a.path.localeCompare(b.path);
      });
  }, [allFlatFiles, searchQuery, activeTab, selectedPaths, changedSet]);

  const changedFlatFiles = useMemo(
    () => allFlatFiles.filter((f) => changedSet.has(f.path)),
    [allFlatFiles, changedSet]
  );

  const toggleExpand = (dirPath: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const renderTreeNode = (node: FileTreeNode, depth: number) => {
    const leaves = getLeafPaths(node);
    const selectedCount = leaves.filter((p) => selectedPaths.has(p)).length;
    const checkState: 'checked' | 'unchecked' | 'indeterminate' =
      selectedCount === 0
        ? 'unchecked'
        : selectedCount === leaves.length
          ? 'checked'
          : 'indeterminate';

    const isExpanded = expandedDirs.has(node.path);
    const isFileChanged = node.type === 'file' && changedSet.has(node.path);

    return (
      <div key={node.path}>
        <div
          className={`flex items-center gap-2 h-8 pr-2 rounded-[6px] transition-colors text-[13px] ${
            node.type === 'file' && selectedPaths.has(node.path)
              ? 'bg-[var(--accent-soft)]'
              : 'hover:bg-[var(--bg-raised)]'
          }`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {node.type === 'directory' ? (
            <button
              type="button"
              onClick={() => toggleExpand(node.path)}
              aria-label={isExpanded ? `Collapse ${node.name}` : `Expand ${node.name}`}
              className="w-4 h-4 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
            </button>
          ) : (
            <span className="w-4 shrink-0" />
          )}

          <TriCheckbox
            state={checkState}
            onChange={() => toggleNodeSelection(node)}
            ariaLabel={`Select ${node.name}`}
          />

          {node.type === 'directory' ? (
            <button
              type="button"
              onClick={() => toggleExpand(node.path)}
              className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
            >
              <Folder
                className={`h-4 w-4 shrink-0 ${
                  node.gitignored ? 'text-[var(--warn)]' : 'text-[var(--text-secondary)]'
                }`}
                strokeWidth={1.5}
              />
              <span className="font-medium truncate text-[var(--text-primary)]">{node.name}</span>
              {node.gitignored && (
                <span className="text-xs text-[var(--warn)] shrink-0" title="Ignored by .gitignore">
                  ignored
                </span>
              )}
              <span className="ml-auto text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                {selectedCount > 0 ? `${selectedCount}/${node.fileCount}` : node.fileCount}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => toggleNodeSelection(node)}
              className="flex items-center justify-between gap-2 flex-1 min-w-0 text-left cursor-pointer"
              title={`${node.path} (~${node.estimatedTokens.toLocaleString()} tokens)`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <FileCode2
                  className={`h-4 w-4 shrink-0 ${
                    node.gitignored ? 'text-[var(--warn)]' : 'text-[var(--text-muted)]'
                  }`}
                  strokeWidth={1.5}
                />
                <span className="truncate text-[var(--text-primary)]">{node.name}</span>
                {isFileChanged && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0"
                    title="Modified in Git"
                  />
                )}
                {node.gitignored && (
                  <span className="text-xs text-[var(--warn)] shrink-0" title="Ignored by .gitignore">
                    ignored
                  </span>
                )}
              </span>
              <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums shrink-0">
                {node.estimatedTokens.toLocaleString()}
              </span>
            </button>
          )}
        </div>

        {node.type === 'directory' && isExpanded && node.children && (
          <div>{node.children.map((child) => renderTreeNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  const renderFlatFileRow = (file: (typeof allFlatFiles)[number]) => {
    const checked = selectedPaths.has(file.path);
    const isChanged = changedSet.has(file.path);
    return (
      <div
        key={file.path}
        onClick={() =>
          checked ? removePathsFromSelection([file.path]) : addPathsToSelection([file.path])
        }
        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] cursor-pointer transition-colors ${
          checked ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-raised)]'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => {}}
            onClick={(e) => {
              e.stopPropagation();
              if (checked) removePathsFromSelection([file.path]);
              else addPathsToSelection([file.path]);
            }}
            className="mt-0.5 h-4 w-4 rounded accent-[var(--accent)] cursor-pointer shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                {file.name}
              </span>
              {isChanged && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0"
                  title="Modified in Git"
                />
              )}
              {file.gitignored && (
                <span className="text-xs text-[var(--warn)] shrink-0">ignored</span>
              )}
            </div>
            <div className="text-xs font-mono text-[var(--text-muted)] truncate">
              {file.folder}
            </div>
          </div>
        </div>

        <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
          {file.estimatedTokens.toLocaleString()}
        </span>
      </div>
    );
  };

  const hasSearch = searchQuery.trim().length > 0;
  const searchMatchPaths = flatSearchMatches.map((f) => f.path);
  const allMatchesSelected =
    searchMatchPaths.length > 0 && searchMatchPaths.every((p) => selectedPaths.has(p));

  return (
    <div className="rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden flex flex-col flex-1 min-h-0">
      {/* Header */}
      <div className="p-4 pb-3 border-b border-[var(--border-default)] space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-medium text-sm text-[var(--text-primary)]">Project Files</h2>
            <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
              {selectedPaths.size} of {totalFiles} selected (~{selectedTokens.toLocaleString()} tok)
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setWideExplorerOpen(true)}
              title="Open wide 3-column file browser (Ctrl+K)"
              className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span>Expand</span>
              <kbd className="kbd-key hidden sm:inline-flex">Ctrl+K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setFilePanelCollapsed(true)}
              title="Hide file tree for more writing space"
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-default)] hover:bg-[var(--bg-raised)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Segmented View Tabs: All / Selected / Changed */}
        <div className="grid grid-cols-3 p-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`h-7 px-2 rounded-[6px] text-xs font-medium tabular-nums transition-colors cursor-pointer truncate ${
              activeTab === 'all'
                ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            All ({totalFiles})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('selected')}
            className={`h-7 px-2 rounded-[6px] text-xs font-medium tabular-nums transition-colors cursor-pointer truncate ${
              activeTab === 'selected'
                ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            Selected ({selectedPaths.size})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('changed')}
            disabled={changedPaths.length === 0}
            title={
              changedPaths.length > 0
                ? 'Review and select uncommitted Git changes'
                : 'No uncommitted Git changes'
            }
            className={`h-7 px-2 rounded-[6px] text-xs font-medium tabular-nums inline-flex items-center justify-center gap-1 transition-colors cursor-pointer truncate disabled:opacity-45 disabled:cursor-not-allowed ${
              activeTab === 'changed'
                ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <GitBranch className="h-3 w-3 shrink-0" strokeWidth={1.5} />
            <span>Changed ({changedPaths.length})</span>
          </button>
        </div>

        {/* Filter Input */}
        <div className="relative">
          <Search
            className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                setSearchQuery('');
              }
            }}
            placeholder="Filter folders or files"
            className="wb-input w-full h-9 pl-9 pr-8 text-[13px] rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          )}
        </div>

        {/* Utility Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={selectAllFiles}
            className="h-7 px-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            Select all
          </button>

          <button
            type="button"
            onClick={clearSelection}
            disabled={selectedPaths.size === 0}
            className="h-7 px-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-raised)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
          >
            Clear
          </button>

          <button
            type="button"
            onClick={() => void toggleIncludeGitignored()}
            aria-pressed={includeGitignored}
            title="Show files and folders ignored by .gitignore (node_modules, .git, build outputs, secrets, and binaries stay hidden)"
            className={`h-7 inline-flex items-center gap-1.5 px-2 rounded-md border text-xs transition-colors cursor-pointer ${
              includeGitignored
                ? 'border-[var(--warn-border)] bg-[var(--warn-soft)] text-[var(--warn)]'
                : 'border-[var(--border-default)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            {includeGitignored ? (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
            ) : (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            <span>Show .gitignore</span>
            {includeGitignored && gitignoredCount > 0 && (
              <span className="font-mono tabular-nums">({gitignoredCount})</span>
            )}
          </button>

          <div className="ml-auto flex items-center gap-1">
            {!hasSearch && activeTab === 'all' && (
              <>
                <button
                  type="button"
                  onClick={() => setExpandedDirs(new Set(collectAllDirPaths(fileTree)))}
                  title="Expand all folders"
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[var(--border-default)] hover:bg-[var(--bg-raised)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <ChevronsUpDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedDirs(new Set())}
                  title="Collapse all folders"
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[var(--border-default)] hover:bg-[var(--bg-raised)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void refreshTree()}
              title="Refresh files from disk"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[var(--border-default)] hover:bg-[var(--bg-raised)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingTree ? 'animate-spin' : ''}`}
                strokeWidth={1.5}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable File Area */}
      <div className="p-2 overflow-y-auto flex-1 min-h-0">
        {isLoadingTree ? (
          <div className="p-6 text-xs text-[var(--text-muted)]">Scanning project files</div>
        ) : hasSearch ? (
          <div className="space-y-1">
            <div className="px-2 py-1.5 flex items-center justify-between gap-2 text-xs border-b border-[var(--border-default)] mb-1">
              <span className="text-[var(--text-muted)] tabular-nums">
                {flatSearchMatches.length} {flatSearchMatches.length === 1 ? 'match' : 'matches'}
              </span>
              {flatSearchMatches.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    allMatchesSelected
                      ? removePathsFromSelection(searchMatchPaths)
                      : addPathsToSelection(searchMatchPaths)
                  }
                  className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  {allMatchesSelected
                    ? `Deselect ${searchMatchPaths.length} matches`
                    : `Select all ${searchMatchPaths.length} matches`}
                </button>
              )}
            </div>

            {flatSearchMatches.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">
                No matching files found
              </div>
            ) : (
              flatSearchMatches.map((file) => renderFlatFileRow(file))
            )}
          </div>
        ) : activeTab === 'selected' ? (
          selectedGroups.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-xs text-[var(--text-muted)]">No files selected yet</p>
              <button
                type="button"
                onClick={() => setWideExplorerOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                Open wide file explorer
              </button>
            </div>
          ) : (
            <div className="space-y-3 p-1">
              {selectedGroups.map((group) => (
                <div key={group.folder} className="space-y-1">
                  <div className="px-2 flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[var(--text-secondary)] truncate" title={group.folder}>
                      {group.folder}
                    </span>
                    <button
                      type="button"
                      onClick={() => removePathsFromSelection(group.files.map((f) => f.path))}
                      className="text-[var(--text-muted)] hover:text-[var(--err)] shrink-0 cursor-pointer"
                    >
                      Remove ({group.files.length})
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    {group.files.map((f) => (
                      <div
                        key={f.path}
                        className="flex items-center justify-between gap-2 px-2.5 h-8 rounded-[6px] bg-[var(--bg-deep)] border border-[var(--border-default)] text-[13px]"
                      >
                        <span className="truncate text-[var(--text-primary)]">{f.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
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
              ))}
            </div>
          )
        ) : activeTab === 'changed' ? (
          <div className="space-y-1">
            <div className="px-2 py-1.5 flex items-center justify-between gap-2 text-xs border-b border-[var(--border-default)] mb-1">
              <span className="text-[var(--text-muted)] tabular-nums">
                {changedFlatFiles.length} uncommitted Git file(s)
              </span>
              <button
                type="button"
                onClick={selectChangedFiles}
                className="text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
              >
                Select only changed
              </button>
            </div>
            {changedFlatFiles.map((file) => renderFlatFileRow(file))}
          </div>
        ) : fileTree.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">
            No code files found in this folder
          </div>
        ) : (
          <div className="space-y-0.5">{fileTree.map((node) => renderTreeNode(node, 0))}</div>
        )}
      </div>

      {/* Footer: Folder Chips + Model Fit + Safety Notice */}
      <div className="p-3.5 border-t border-[var(--border-default)] bg-[var(--bg-deep)] space-y-2.5 shrink-0">
        {selectedGroups.length > 0 && activeTab !== 'selected' && (
          <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto">
            {selectedGroups.map((group) => (
              <span
                key={group.folder}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs font-mono"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('selected')}
                  className="truncate max-w-[140px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  title={`View ${group.files.length} selected file(s) in ${group.folder}`}
                >
                  {group.folder}
                </button>
                <span className="text-[var(--text-muted)] tabular-nums">({group.files.length})</span>
                <button
                  type="button"
                  onClick={() => removePathsFromSelection(group.files.map((f) => f.path))}
                  className="text-[var(--text-muted)] hover:text-[var(--err)] cursor-pointer"
                  title={`Remove ${group.folder}`}
                >
                  <X className="h-3 w-3" strokeWidth={1.5} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <FitStatus label="ChatGPT" level={modelFit.chatgpt} />
          <FitStatus label="Claude" level={modelFit.claude} />
          <FitStatus label="Gemini" level={modelFit.gemini} />
        </div>

        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--ok)] shrink-0" strokeWidth={1.5} />
          <span className="truncate">
            {includeGitignored
              ? `Auto-hidden: ${skippedSecretsCount} secret(s), ${skippedBinaryCount} binary/large · Showing ${gitignoredCount} .gitignore`
              : `Auto-hidden: .gitignore, ${skippedSecretsCount} secret(s), ${skippedBinaryCount} binary/large`}
          </span>
        </div>
      </div>
    </div>
  );
}
