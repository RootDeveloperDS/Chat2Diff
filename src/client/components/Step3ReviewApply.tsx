import { useEffect, useMemo, useState } from 'react';
import { diffLines, diffWordsWithSpace } from 'diff';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Columns2,
  Copy,
  FileDiff,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  RotateCcw,
  Rows2,
  ShieldAlert,
  Wrench,
  WrapText,
} from 'lucide-react';
import type { ParsedFileDiff } from '../../shared/types.js';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';

interface UnifiedRow {
  type: 'ctx' | 'add' | 'del';
  oldNum: number | null;
  newNum: number | null;
  text: string;
}

interface SplitRow {
  leftType: 'ctx' | 'del' | 'empty';
  rightType: 'ctx' | 'add' | 'empty';
  oldNum: number | null;
  newNum: number | null;
  leftText: string;
  rightText: string;
  isModifiedPair: boolean;
}

interface ContextSegment {
  kind: 'context';
  id: number;
  raw: string;
  rows: UnifiedRow[];
}

interface HunkSegment {
  kind: 'hunk';
  id: number;
  oldRaw: string;
  newRaw: string;
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  additions: number;
  deletions: number;
  unifiedRows: UnifiedRow[];
  splitRows: SplitRow[];
}

type DiffSegment = ContextSegment | HunkSegment;

const VIEW_MODE_KEY = 'chat2diff_diff_view_mode';
const WRAP_LINES_KEY = 'chat2diff_diff_wrap_lines';
const FULL_FILE_KEY = 'chat2diff_diff_full_file';
const CONTEXT_RADIUS = 3;
const MAX_WORD_DIFF_LINE_LEN = 500;

function splitLinesSafe(value: string): string[] {
  if (!value) return [];
  const trimmed = value.endsWith('\n') ? value.slice(0, -1) : value;
  return trimmed.split('\n');
}

function buildDiffSegments(originalContent: string, proposedContent: string): DiffSegment[] {
  const parts = diffLines(originalContent, proposedContent);
  const rawSegments: Array<
    | { kind: 'context'; raw: string; rows: UnifiedRow[] }
    | { kind: 'hunk'; oldRaw: string; newRaw: string; rows: UnifiedRow[] }
  > = [];

  let oldLine = 1;
  let newLine = 1;

  for (const part of parts) {
    const lines = splitLinesSafe(part.value);
    if (!part.added && !part.removed) {
      const rows: UnifiedRow[] = lines.map((text) => ({
        type: 'ctx',
        oldNum: oldLine++,
        newNum: newLine++,
        text,
      }));
      rawSegments.push({ kind: 'context', raw: part.value, rows });
    } else {
      const rows: UnifiedRow[] = lines.map((text) =>
        part.added
          ? { type: 'add', oldNum: null, newNum: newLine++, text }
          : { type: 'del', oldNum: oldLine++, newNum: null, text }
      );
      const prev = rawSegments[rawSegments.length - 1];
      if (prev && prev.kind === 'hunk') {
        if (part.removed) prev.oldRaw += part.value;
        if (part.added) prev.newRaw += part.value;
        prev.rows.push(...rows);
      } else {
        rawSegments.push({
          kind: 'hunk',
          oldRaw: part.removed ? part.value : '',
          newRaw: part.added ? part.value : '',
          rows,
        });
      }
    }
  }

  const merged: typeof rawSegments = [];
  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i];
    const prev = merged[merged.length - 1];
    const next = rawSegments[i + 1];
    if (
      seg.kind === 'context' &&
      seg.rows.length <= 2 &&
      prev &&
      prev.kind === 'hunk' &&
      next &&
      next.kind === 'hunk'
    ) {
      prev.oldRaw += seg.raw + next.oldRaw;
      prev.newRaw += seg.raw + next.newRaw;
      prev.rows.push(...seg.rows, ...next.rows);
      i++;
      continue;
    }
    merged.push(seg);
  }

  let nextHunkId = 0;
  let nextCtxId = 0;

  return merged.map((seg): DiffSegment => {
    if (seg.kind === 'context') {
      return { kind: 'context', id: nextCtxId++, raw: seg.raw, rows: seg.rows };
    }
    const firstOld = seg.rows.find((r) => r.oldNum !== null)?.oldNum ?? 1;
    const firstNew = seg.rows.find((r) => r.newNum !== null)?.newNum ?? 1;
    let additions = 0;
    let deletions = 0;
    let oldCount = 0;
    let newCount = 0;
    for (const r of seg.rows) {
      if (r.type === 'add') {
        additions++;
        newCount++;
      } else if (r.type === 'del') {
        deletions++;
        oldCount++;
      } else {
        oldCount++;
        newCount++;
      }
    }
    return {
      kind: 'hunk',
      id: nextHunkId++,
      oldRaw: seg.oldRaw,
      newRaw: seg.newRaw,
      oldStart: firstOld,
      oldCount,
      newStart: firstNew,
      newCount,
      additions,
      deletions,
      unifiedRows: seg.rows,
      splitRows: buildSplitRows(seg.rows),
    };
  });
}

function buildMergedContent(segments: DiffSegment[], includedHunks: Set<number>): string {
  return segments
    .map((seg) => {
      if (seg.kind === 'context') return seg.raw;
      return includedHunks.has(seg.id) ? seg.newRaw : seg.oldRaw;
    })
    .join('');
}

function buildSplitRows(unified: UnifiedRow[]): SplitRow[] {
  const result: SplitRow[] = [];
  let i = 0;
  while (i < unified.length) {
    const row = unified[i];
    if (row.type === 'ctx') {
      result.push({
        leftType: 'ctx',
        rightType: 'ctx',
        oldNum: row.oldNum,
        newNum: row.newNum,
        leftText: row.text,
        rightText: row.text,
        isModifiedPair: false,
      });
      i++;
    } else if (row.type === 'del') {
      const delRows: UnifiedRow[] = [];
      while (i < unified.length && unified[i].type === 'del') {
        delRows.push(unified[i]);
        i++;
      }
      const addRows: UnifiedRow[] = [];
      while (i < unified.length && unified[i].type === 'add') {
        addRows.push(unified[i]);
        i++;
      }
      const maxLen = Math.max(delRows.length, addRows.length);
      for (let k = 0; k < maxLen; k++) {
        const d = delRows[k];
        const a = addRows[k];
        result.push({
          leftType: d ? 'del' : 'empty',
          rightType: a ? 'add' : 'empty',
          oldNum: d ? d.oldNum : null,
          newNum: a ? a.newNum : null,
          leftText: d ? d.text : '',
          rightText: a ? a.text : '',
          isModifiedPair: Boolean(d && a),
        });
      }
    } else {
      result.push({
        leftType: 'empty',
        rightType: 'add',
        oldNum: null,
        newNum: row.newNum,
        leftText: '',
        rightText: row.text,
        isModifiedPair: false,
      });
      i++;
    }
  }
  return result;
}

function InlineWordHighlight({
  oldText,
  newText,
  side,
}: {
  oldText: string;
  newText: string;
  side: 'left' | 'right';
}) {
  const tooLong =
    oldText.length > MAX_WORD_DIFF_LINE_LEN || newText.length > MAX_WORD_DIFF_LINE_LEN;
  const parts = useMemo(() => {
    if (tooLong) return null;
    return diffWordsWithSpace(oldText, newText);
  }, [oldText, newText, tooLong]);

  if (!parts) {
    return <>{side === 'left' ? oldText : newText}</>;
  }

  return (
    <>
      {parts.map((part, idx) => {
        if (!part.added && !part.removed) {
          return <span key={idx}>{part.value}</span>;
        }
        if (side === 'left' && part.removed) {
          return (
            <span
              key={idx}
              className="rounded-[2px] px-0.5 font-medium text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--diff-del-word)' }}
            >
              {part.value}
            </span>
          );
        }
        if (side === 'right' && part.added) {
          return (
            <span
              key={idx}
              className="rounded-[2px] px-0.5 font-medium text-[var(--text-primary)]"
              style={{ backgroundColor: 'var(--diff-add-word)' }}
            >
              {part.value}
            </span>
          );
        }
        return null;
      })}
    </>
  );
}

function DiffViewer({
  file,
  segments,
  isApplied,
  viewMode,
  wrapLines,
  showFullFile,
  skippedHunks,
  isApplying,
  onToggleHunk,
  onApplySingleHunk,
}: {
  file: ParsedFileDiff;
  segments: DiffSegment[];
  isApplied: boolean;
  viewMode: 'split' | 'unified';
  wrapLines: boolean;
  showFullFile: boolean;
  skippedHunks: Set<number>;
  isApplying: boolean;
  onToggleHunk: (hunkId: number) => void;
  onApplySingleHunk: (hunkId: number) => void;
}) {
  const [expandedGaps, setExpandedGaps] = useState<Set<number>>(new Set());

  useEffect(() => {
    setExpandedGaps(new Set());
  }, [file.filePath, file.originalContent, showFullFile, viewMode]);

  const expandGap = (id: number) => {
    setExpandedGaps((prev) => new Set(prev).add(id));
  };

  const totalHunks = segments.filter((s) => s.kind === 'hunk').length;
  const canApplyIndividualHunk = !isApplied && file.action === 'modify' && totalHunks > 0;

  if (file.status === 'failed' || file.status === 'blocked') {
    return (
      <div className="p-10 text-center space-y-2.5">
        <div
          className="inline-flex p-3 rounded-[12px] border"
          style={{
            backgroundColor: 'var(--err-soft)',
            borderColor: 'var(--err-border)',
            color: 'var(--err)',
          }}
        >
          <ShieldAlert className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <h3 className="font-medium text-sm text-[var(--text-primary)]">Cannot apply this file</h3>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
          {file.errorReason ?? 'An error occurred while validating this diff.'}
        </p>
      </div>
    );
  }

  const codeWrapClass = wrapLines
    ? 'whitespace-pre-wrap [overflow-wrap:anywhere]'
    : 'whitespace-pre';

  const renderUnifiedRow = (r: UnifiedRow, key: string | number, dimmed = false) => (
    <div
      key={key}
      className={`flex leading-5 ${dimmed ? 'opacity-45' : ''} ${
        r.type === 'ctx' ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
      }`}
      style={
        r.type === 'add'
          ? { backgroundColor: 'var(--diff-add-bg)' }
          : r.type === 'del'
            ? { backgroundColor: 'var(--diff-del-bg)' }
            : undefined
      }
    >
      <span className="w-11 text-right pr-2 py-0.5 text-xs tabular-nums text-[var(--text-muted)] bg-[var(--bg-deep)]/60 border-r border-[var(--border-default)] select-none shrink-0">
        {r.oldNum ?? ''}
      </span>
      <span className="w-11 text-right pr-2 py-0.5 text-xs tabular-nums text-[var(--text-muted)] bg-[var(--bg-deep)]/60 border-r border-[var(--border-default)] select-none shrink-0">
        {r.newNum ?? ''}
      </span>
      <span
        className="w-6 text-center py-0.5 select-none shrink-0 font-medium"
        style={{
          color:
            r.type === 'add' ? 'var(--ok)' : r.type === 'del' ? 'var(--err)' : 'var(--text-muted)',
        }}
      >
        {r.type === 'add' ? '+' : r.type === 'del' ? '-' : ' '}
      </span>
      <span className={`flex-1 min-w-0 pr-3 py-0.5 ${codeWrapClass}`}>{r.text}</span>
    </div>
  );

  const renderSplitRow = (r: SplitRow, key: string | number, dimmed = false) => (
    <div
      key={key}
      className={`grid grid-cols-2 divide-x divide-[var(--border-default)] leading-5 ${
        dimmed ? 'opacity-45' : ''
      }`}
    >
      <div
        className={`flex min-w-0 ${
          r.leftType === 'empty'
            ? 'bg-[var(--bg-deep)]/50'
            : r.leftType === 'ctx'
              ? 'text-[var(--text-secondary)]'
              : 'text-[var(--text-primary)]'
        }`}
        style={r.leftType === 'del' ? { backgroundColor: 'var(--diff-del-bg)' } : undefined}
      >
        <span className="w-11 text-right pr-2 py-0.5 text-xs tabular-nums text-[var(--text-muted)] bg-[var(--bg-deep)]/60 border-r border-[var(--border-default)] select-none shrink-0">
          {r.oldNum ?? ''}
        </span>
        <span
          className="w-6 text-center py-0.5 select-none shrink-0 font-medium"
          style={{ color: r.leftType === 'del' ? 'var(--err)' : 'var(--text-muted)' }}
        >
          {r.leftType === 'del' ? '-' : ' '}
        </span>
        <span className={`flex-1 min-w-0 pr-3 py-0.5 ${codeWrapClass}`}>
          {r.isModifiedPair ? (
            <InlineWordHighlight oldText={r.leftText} newText={r.rightText} side="left" />
          ) : (
            r.leftText
          )}
        </span>
      </div>

      <div
        className={`flex min-w-0 ${
          r.rightType === 'empty'
            ? 'bg-[var(--bg-deep)]/50'
            : r.rightType === 'ctx'
              ? 'text-[var(--text-secondary)]'
              : 'text-[var(--text-primary)]'
        }`}
        style={r.rightType === 'add' ? { backgroundColor: 'var(--diff-add-bg)' } : undefined}
      >
        <span className="w-11 text-right pr-2 py-0.5 text-xs tabular-nums text-[var(--text-muted)] bg-[var(--bg-deep)]/60 border-r border-[var(--border-default)] select-none shrink-0">
          {r.newNum ?? ''}
        </span>
        <span
          className="w-6 text-center py-0.5 select-none shrink-0 font-medium"
          style={{ color: r.rightType === 'add' ? 'var(--ok)' : 'var(--text-muted)' }}
        >
          {r.rightType === 'add' ? '+' : ' '}
        </span>
        <span className={`flex-1 min-w-0 pr-3 py-0.5 ${codeWrapClass}`}>
          {r.isModifiedPair ? (
            <InlineWordHighlight oldText={r.leftText} newText={r.rightText} side="right" />
          ) : (
            r.rightText
          )}
        </span>
      </div>
    </div>
  );

  const renderContextSegment = (seg: ContextSegment, segIdx: number) => {
    const isFirst = segIdx === 0;
    const isLast = segIdx === segments.length - 1;
    const showAll = showFullFile || totalHunks === 0 || expandedGaps.has(seg.id);

    const renderRows = (rows: UnifiedRow[], prefix: string) =>
      rows.map((r, idx) =>
        viewMode === 'unified'
          ? renderUnifiedRow(r, `${prefix}-${idx}`)
          : renderSplitRow(
              {
                leftType: 'ctx',
                rightType: 'ctx',
                oldNum: r.oldNum,
                newNum: r.newNum,
                leftText: r.text,
                rightText: r.text,
                isModifiedPair: false,
              },
              `${prefix}-${idx}`
            )
      );

    if (showAll) {
      return <div key={`ctx-${seg.id}`}>{renderRows(seg.rows, `ctx-${seg.id}`)}</div>;
    }

    const topRows = isFirst ? [] : seg.rows.slice(0, CONTEXT_RADIUS);
    const bottomRows = isLast
      ? []
      : seg.rows.slice(Math.max(topRows.length, seg.rows.length - CONTEXT_RADIUS));
    const hiddenCount = seg.rows.length - topRows.length - bottomRows.length;

    if (hiddenCount <= 2) {
      return <div key={`ctx-${seg.id}`}>{renderRows(seg.rows, `ctx-${seg.id}`)}</div>;
    }

    return (
      <div key={`ctx-${seg.id}`}>
        {topRows.length > 0 && renderRows(topRows, `ctx-top-${seg.id}`)}
        <button
          type="button"
          onClick={() => expandGap(seg.id)}
          className="w-full py-1.5 px-4 text-left text-xs font-sans inline-flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] border-y border-[var(--border-default)] transition-colors cursor-pointer"
        >
          <MoreHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
          <span className="tabular-nums">
            Show {hiddenCount} unchanged {hiddenCount === 1 ? 'line' : 'lines'}
          </span>
        </button>
        {bottomRows.length > 0 && renderRows(bottomRows, `ctx-bot-${seg.id}`)}
      </div>
    );
  };

  const renderHunkSegment = (hunk: HunkSegment) => {
    const isSkipped = skippedHunks.has(hunk.id);
    return (
      <div key={`hunk-${hunk.id}`} className="border-y border-[var(--border-default)]">
        <div className="px-3.5 py-1.5 bg-[var(--bg-deep)] border-b border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2 font-sans">
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="font-medium text-[var(--text-primary)]">
              Change {hunk.id + 1} of {totalHunks}
            </span>
            <span className="font-mono text-[var(--text-muted)]">
              @@ -{hunk.oldStart},{hunk.oldCount} +{hunk.newStart},{hunk.newCount} @@
            </span>
            <span className="font-mono">
              <span style={{ color: 'var(--ok)' }}>+{hunk.additions}</span>{' '}
              <span style={{ color: 'var(--err)' }}>-{hunk.deletions}</span>
            </span>
          </div>

          {canApplyIndividualHunk && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleHunk(hunk.id)}
                className={`h-6 px-2 rounded-[5px] text-xs font-medium border transition-colors cursor-pointer ${
                  isSkipped
                    ? 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                }`}
                title="Include or skip this change block when applying the file"
              >
                {isSkipped ? 'Skipped' : 'Included'}
              </button>
              <button
                type="button"
                disabled={isApplying}
                onClick={() => onApplySingleHunk(hunk.id)}
                className="h-6 inline-flex items-center gap-1 px-2.5 rounded-[5px] text-xs font-medium text-white disabled:opacity-40 transition-colors cursor-pointer"
                style={{ backgroundColor: 'var(--ok-solid)' }}
                title="Apply only this change block to disk"
              >
                <Check className="h-3 w-3" strokeWidth={1.75} />
                <span>Apply Change</span>
              </button>
            </div>
          )}
        </div>

        {viewMode === 'unified'
          ? hunk.unifiedRows.map((r, idx) => renderUnifiedRow(r, `hu-${hunk.id}-${idx}`, isSkipped))
          : hunk.splitRows.map((r, idx) => renderSplitRow(r, `hs-${hunk.id}-${idx}`, isSkipped))}
      </div>
    );
  };

  if (totalHunks === 0 && isApplied) {
    return (
      <div className="p-10 text-center space-y-2">
        <div
          className="inline-flex p-3 rounded-[12px] border"
          style={{
            backgroundColor: 'var(--ok-soft)',
            borderColor: 'var(--ok-border)',
            color: 'var(--ok)',
          }}
        >
          <CheckCircle2 className="h-5 w-5" strokeWidth={1.5} />
        </div>
        <h3 className="font-medium text-sm text-[var(--text-primary)]">
          All changes applied to this file
        </h3>
        <p className="text-xs text-[var(--text-muted)]">
          Review remaining files on the left or undo from Undo History
        </p>
      </div>
    );
  }

  return (
    <div
      className={`font-mono text-xs ${
        wrapLines ? 'w-full' : viewMode === 'split' ? 'min-w-[960px] w-max' : 'min-w-full w-max'
      }`}
    >
      {segments.map((seg, idx) =>
        seg.kind === 'context' ? renderContextSegment(seg, idx) : renderHunkSegment(seg)
      )}
    </div>
  );
}

export function Step3ReviewApply() {
  const {
    rawPasteInput,
    activeParse,
    checkedApplyPaths,
    appliedFilePaths,
    appliedFileSnapshots,
    selectedPreviewFile,
    clipboardWatchEnabled,
    isParsing,
    isApplying,
    setRawPasteInput,
    parseManualPaste,
    toggleApplyFile,
    setAllReadyApply,
    setSelectedPreviewFile,
    clearActiveParse,
    applyCheckedFiles,
    applySingleFile,
    applyPartialFileContent,
    undoSnapshotById,
    startFollowUpFromReview,
    pushToast,
  } = useWorkbenchStore();

  const [viewMode, setViewMode] = useState<'split' | 'unified'>(() => {
    if (typeof window === 'undefined') return 'split';
    return localStorage.getItem(VIEW_MODE_KEY) === 'unified' ? 'unified' : 'split';
  });
  const [wrapLines, setWrapLines] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem(WRAP_LINES_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [showFullFile, setShowFullFile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(FULL_FILE_KEY) === 'true';
  });
  const [skippedHunksByFile, setSkippedHunksByFile] = useState<Record<string, number[]>>({});

  useEffect(() => {
    setSkippedHunksByFile({});
  }, [activeParse?.parseId]);

  const updateViewMode = (mode: 'split' | 'unified') => {
    setViewMode(mode);
    localStorage.setItem(VIEW_MODE_KEY, mode);
  };

  const toggleWrapLines = () => {
    setWrapLines((v) => {
      const next = !v;
      localStorage.setItem(WRAP_LINES_KEY, String(next));
      return next;
    });
  };

  const toggleShowFullFile = () => {
    setShowFullFile((v) => {
      const next = !v;
      localStorage.setItem(FULL_FILE_KEY, String(next));
      return next;
    });
  };

  const activeFile =
    activeParse?.files.find((f) => f.filePath === selectedPreviewFile) ??
    activeParse?.files[0] ??
    null;

  const activeFileIndex =
    activeParse && activeFile
      ? activeParse.files.findIndex((f) => f.filePath === activeFile.filePath)
      : -1;

  const activeSegments = useMemo(() => {
    if (!activeFile || activeFile.status !== 'ready') return [];
    return buildDiffSegments(activeFile.originalContent, activeFile.proposedContent);
  }, [activeFile]);

  const activeSkippedSet = useMemo(
    () => new Set(activeFile ? skippedHunksByFile[activeFile.filePath] ?? [] : []),
    [activeFile, skippedHunksByFile]
  );

  const activeHunkIds = useMemo(
    () => activeSegments.filter((s): s is HunkSegment => s.kind === 'hunk').map((h) => h.id),
    [activeSegments]
  );

  const toggleHunkIncluded = (filePath: string, hunkId: number) => {
    setSkippedHunksByFile((prev) => {
      const current = new Set(prev[filePath] ?? []);
      if (current.has(hunkId)) current.delete(hunkId);
      else current.add(hunkId);
      return { ...prev, [filePath]: Array.from(current) };
    });
  };

  const handleApplySingleHunk = async (hunkId: number) => {
    if (!activeFile) return;
    const merged = buildMergedContent(activeSegments, new Set([hunkId]));
    await applyPartialFileContent(activeFile.filePath, merged);
    setSkippedHunksByFile((prev) => ({ ...prev, [activeFile.filePath]: [] }));
  };

  const handleApplyActiveFile = async () => {
    if (!activeFile) return;
    if (activeFile.action !== 'modify' || activeHunkIds.length === 0) {
      await applySingleFile(activeFile.filePath);
      return;
    }
    const included = new Set(activeHunkIds.filter((id) => !activeSkippedSet.has(id)));
    if (included.size === 0) {
      pushToast('error', 'Include at least one change block before applying');
      return;
    }
    if (included.size === activeHunkIds.length) {
      await applySingleFile(activeFile.filePath);
    } else {
      const merged = buildMergedContent(activeSegments, included);
      await applyPartialFileContent(activeFile.filePath, merged);
      setSkippedHunksByFile((prev) => ({ ...prev, [activeFile.filePath]: [] }));
    }
  };

  const handleApplyCheckedBatch = async () => {
    if (!activeParse) return;
    const customContents: Record<string, string> = {};
    for (const filePath of checkedApplyPaths) {
      const skipped = skippedHunksByFile[filePath];
      if (!skipped || skipped.length === 0) continue;
      const file = activeParse.files.find((f) => f.filePath === filePath);
      if (!file || file.action !== 'modify') continue;
      const segs = buildDiffSegments(file.originalContent, file.proposedContent);
      const skippedSet = new Set(skipped);
      const included = new Set(
        segs
          .filter((s): s is HunkSegment => s.kind === 'hunk')
          .map((h) => h.id)
          .filter((id) => !skippedSet.has(id))
      );
      if (included.size > 0) {
        customContents[filePath] = buildMergedContent(segs, included);
      }
    }
    await applyCheckedFiles(Object.keys(customContents).length > 0 ? customContents : undefined);
  };

  const copyRetryPrompt = async () => {
    if (!activeParse?.retryPrompt) return;
    await navigator.clipboard.writeText(activeParse.retryPrompt);
    pushToast('success', 'Copied fix prompt for failed file(s). Paste it into your AI chat.');
  };

  if (!activeParse) {
    return (
      <div className="p-6 max-w-3xl mx-auto w-full flex-1 flex flex-col justify-center items-center">
        <div className="w-full rounded-[16px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 space-y-4 text-center">
          <div className="mx-auto w-11 h-11 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-secondary)] flex items-center justify-center">
            <ClipboardPaste className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
              Waiting for AI Changes
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md mx-auto leading-relaxed">
              {clipboardWatchEnabled
                ? 'Copy the reply from any AI chat — Chat2Diff detects it automatically. You can also press Ctrl+V anywhere or paste below'
                : 'Press Ctrl+V anywhere on this page or paste the AI reply below to preview changes safely'}
            </p>
          </div>

          <textarea
            rows={9}
            value={rawPasteInput}
            onChange={(e) => setRawPasteInput(e.target.value)}
            placeholder="Paste code blocks here (SEARCH/REPLACE blocks or Unified Git Diff)"
            className="wb-input w-full p-3 font-mono text-xs rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />

          <button
            type="button"
            disabled={isParsing || !rawPasteInput.trim()}
            onClick={() => void parseManualPaste()}
            className="w-full h-10 px-4 rounded-[10px] text-[13px] font-medium wb-btn-primary disabled:opacity-45 cursor-pointer flex items-center justify-center gap-2"
          >
            <FileDiff className="h-4 w-4" strokeWidth={1.5} />
            <span>{isParsing ? 'Checking changes' : 'Preview Changes'}</span>
          </button>
        </div>
      </div>
    );
  }

  const pendingReadyFiles = activeParse.files.filter(
    (f) => f.status === 'ready' && !appliedFilePaths.has(f.filePath)
  );
  const appliedCount = activeParse.files.filter((f) => appliedFilePaths.has(f.filePath)).length;
  const allReadyChecked =
    pendingReadyFiles.length > 0 &&
    pendingReadyFiles.every((f) => checkedApplyPaths.has(f.filePath));
  const activeIsApplied = Boolean(activeFile && appliedFilePaths.has(activeFile.filePath));
  const activeIncludedCount = activeHunkIds.filter((id) => !activeSkippedSet.has(id)).length;
  const activeSnapshotId = activeFile ? appliedFileSnapshots[activeFile.filePath] : undefined;

  return (
    <div className="p-4 max-w-[1600px] mx-auto w-full flex-1 min-h-0 flex flex-col gap-3.5">
      {/* Top Action Bar */}
      <div className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <span className="font-medium text-sm text-[var(--text-primary)]">Review Changes</span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ok)] font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)]" />
            <span>{pendingReadyFiles.length} pending</span>
          </span>
          {appliedCount > 0 && (
            <span className="text-[var(--text-secondary)]">{appliedCount} applied</span>
          )}
          {activeParse.summary.failedCount > 0 && (
            <span style={{ color: 'var(--warn)' }}>
              {activeParse.summary.failedCount} needs retry
            </span>
          )}
          {activeParse.summary.blockedCount > 0 && (
            <span style={{ color: 'var(--err)' }}>
              {activeParse.summary.blockedCount} blocked
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={clearActiveParse}
            className="h-8 px-3 rounded-lg text-xs border border-[var(--border-default)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            Paste Another Reply
          </button>

          {activeParse.retryPrompt && (
            <button
              type="button"
              onClick={() => void copyRetryPrompt()}
              className="h-8 flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--warn-border)',
                backgroundColor: 'var(--warn-soft)',
                color: 'var(--warn)',
              }}
            >
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="tabular-nums">
                Copy Fix Prompt ({activeParse.summary.failedCount})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={startFollowUpFromReview}
            className="h-8 flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] transition-colors cursor-pointer"
            title="Send exact applied/skipped/failed status to your next turn in the same AI chat"
          >
            <span>Continue in Same Chat</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            disabled={isApplying || checkedApplyPaths.size === 0}
            onClick={() => void handleApplyCheckedBatch()}
            className="h-8 flex items-center gap-1.5 px-3.5 rounded-lg text-xs font-medium text-white disabled:opacity-40 transition-colors cursor-pointer"
            style={{ backgroundColor: 'var(--ok-solid)' }}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">
              {isApplying
                ? 'Applying...'
                : `Apply Selected (${checkedApplyPaths.size}/${pendingReadyFiles.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split Review Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
        {/* Left: File List */}
        <div className="lg:col-span-4 xl:col-span-3 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden min-h-[240px]">
          <div className="px-3.5 py-2.5 border-b border-[var(--border-default)] bg-[var(--bg-deep)] flex items-center justify-between text-xs shrink-0">
            <label className="flex items-center gap-2 font-medium text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={allReadyChecked}
                onChange={(e) => setAllReadyApply(e.target.checked)}
                disabled={pendingReadyFiles.length === 0}
                className="h-3.5 w-3.5 rounded accent-[var(--accent)] cursor-pointer"
              />
              <span>Select all pending</span>
            </label>
            <span className="text-[var(--text-muted)] font-mono tabular-nums">
              {activeParse.files.length} {activeParse.files.length === 1 ? 'file' : 'files'}
            </span>
          </div>

          <div className="overflow-y-auto flex-1 divide-y divide-[var(--border-default)]">
            {activeParse.files.map((f) => {
              const isSelected = activeFile?.filePath === f.filePath;
              const isChecked = checkedApplyPaths.has(f.filePath);
              const isApplied = appliedFilePaths.has(f.filePath);
              return (
                <div
                  key={f.filePath}
                  onClick={() => setSelectedPreviewFile(f.filePath)}
                  className={`px-3.5 py-2.5 flex items-start gap-2.5 cursor-pointer transition-colors border-l-2 ${
                    isSelected
                      ? 'bg-[var(--bg-raised)] border-l-[var(--accent)]'
                      : 'hover:bg-[var(--bg-deep)]/60 border-l-transparent'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={f.status !== 'ready' || isApplied}
                    checked={isChecked}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleApplyFile(f.filePath)}
                    className="mt-0.5 h-3.5 w-3.5 rounded accent-[var(--accent)] shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-mono truncate font-medium text-[var(--text-primary)]">
                      {f.filePath}
                    </div>
                    <div className="flex items-center gap-2.5 mt-1 text-xs tabular-nums">
                      <span
                        className="capitalize inline-flex items-center gap-1"
                        style={{
                          color: isApplied
                            ? 'var(--accent-text)'
                            : f.status === 'ready'
                              ? 'var(--ok)'
                              : 'var(--err)',
                        }}
                      >
                        {isApplied ? (
                          <>
                            <Check className="h-3 w-3" strokeWidth={1.75} />
                            <span>applied</span>
                          </>
                        ) : f.status === 'ready' ? (
                          f.action
                        ) : (
                          f.status
                        )}
                      </span>
                      {f.status === 'ready' && !isApplied && (
                        <span className="font-mono text-[var(--text-muted)]">
                          <span style={{ color: 'var(--ok)' }}>+{f.additions}</span>{' '}
                          <span style={{ color: 'var(--err)' }}>-{f.deletions}</span>
                        </span>
                      )}
                      {f.securityWarning && (
                        <span title={f.securityWarning} className="inline-flex shrink-0">
                          <AlertTriangle
                            className="h-3.5 w-3.5"
                            style={{ color: 'var(--warn)' }}
                            strokeWidth={1.5}
                          />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Code Diff Viewer */}
        <div className="lg:col-span-8 xl:col-span-9 rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden min-h-[420px]">
          {activeFile && (
            <>
              <div className="px-4 py-2.5 border-b border-[var(--border-default)] bg-[var(--bg-deep)] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {activeParse.files.length > 1 && (
                    <div className="inline-flex items-center rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-hidden shrink-0">
                      <button
                        type="button"
                        disabled={activeFileIndex <= 0}
                        onClick={() =>
                          activeFileIndex > 0 &&
                          setSelectedPreviewFile(activeParse.files[activeFileIndex - 1].filePath)
                        }
                        className="p-1.5 hover:bg-[var(--bg-raised)] disabled:opacity-35 cursor-pointer"
                        title="Previous file"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                      <span className="px-2 text-xs font-mono tabular-nums text-[var(--text-muted)]">
                        {activeFileIndex + 1}/{activeParse.files.length}
                      </span>
                      <button
                        type="button"
                        disabled={activeFileIndex >= activeParse.files.length - 1}
                        onClick={() =>
                          activeFileIndex < activeParse.files.length - 1 &&
                          setSelectedPreviewFile(activeParse.files[activeFileIndex + 1].filePath)
                        }
                        className="p-1.5 hover:bg-[var(--bg-raised)] disabled:opacity-35 cursor-pointer"
                        title="Next file"
                      >
                        <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  )}

                  <span className="text-xs font-mono font-medium truncate text-[var(--text-primary)]">
                    {activeFile.filePath}
                  </span>

                  {activeFile.repairNote && (
                    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                      <Wrench className="h-3 w-3 text-[var(--accent)]" strokeWidth={1.5} />
                      <span>{activeFile.repairNote}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeFile.status === 'ready' && !activeIsApplied && (
                    <button
                      type="button"
                      disabled={isApplying || (activeHunkIds.length > 0 && activeIncludedCount === 0)}
                      onClick={() => void handleApplyActiveFile()}
                      className="h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium text-white disabled:opacity-40 transition-colors cursor-pointer"
                      style={{ backgroundColor: 'var(--ok-solid)' }}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span className="tabular-nums">
                        {activeHunkIds.length > 0 && activeIncludedCount < activeHunkIds.length
                          ? `Apply ${activeIncludedCount}/${activeHunkIds.length} Changes`
                          : 'Apply This File'}
                      </span>
                    </button>
                  )}

                  {activeIsApplied && (
                    <div className="inline-flex items-center gap-1.5">
                      <span
                        className="h-7 inline-flex items-center gap-1 px-2.5 rounded-[6px] text-xs font-medium border"
                        style={{
                          borderColor: 'var(--ok-border)',
                          backgroundColor: 'var(--ok-soft)',
                          color: 'var(--ok)',
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Applied</span>
                      </span>
                      {activeSnapshotId && (
                        <button
                          type="button"
                          onClick={() => void undoSnapshotById(activeSnapshotId)}
                          className="h-7 inline-flex items-center gap-1 px-2.5 rounded-[6px] text-xs border transition-colors cursor-pointer"
                          style={{
                            borderColor: 'var(--warn-border)',
                            backgroundColor: 'var(--warn-soft)',
                            color: 'var(--warn)',
                          }}
                        >
                          <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                          <span>Undo</span>
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={toggleWrapLines}
                    className={`h-7 flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs border transition-colors cursor-pointer ${
                      wrapLines
                        ? 'wb-active-step border-[var(--border-strong)] text-[var(--text-primary)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                    title="Wrap long lines so code never overflows horizontally"
                  >
                    <WrapText className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Wrap</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleShowFullFile}
                    className="h-7 flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    title="Toggle between focused changes only and full file"
                  >
                    {showFullFile ? (
                      <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                    <span>{showFullFile ? 'Changes Only' : 'Full File'}</span>
                  </button>

                  <div className="flex items-center gap-0.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5">
                    <button
                      type="button"
                      onClick={() => updateViewMode('split')}
                      className={`h-6 flex items-center gap-1.5 px-2 rounded-[5px] text-xs transition-colors cursor-pointer ${
                        viewMode === 'split'
                          ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                      }`}
                    >
                      <Columns2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Side-by-Side</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateViewMode('unified')}
                      className={`h-6 flex items-center gap-1.5 px-2 rounded-[5px] text-xs transition-colors cursor-pointer ${
                        viewMode === 'unified'
                          ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                      }`}
                    >
                      <Rows2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Unified</span>
                    </button>
                  </div>
                </div>
              </div>

              {activeFile.securityWarning && (
                <div
                  className="px-4 py-2 border-b text-xs flex items-center gap-2 shrink-0"
                  style={{
                    backgroundColor: 'var(--warn-soft)',
                    borderColor: 'var(--warn-border)',
                    color: 'var(--warn)',
                  }}
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{activeFile.securityWarning}</span>
                </div>
              )}

              <div className="flex-1 overflow-auto">
                <DiffViewer
                  file={activeFile}
                  segments={activeSegments}
                  isApplied={activeIsApplied}
                  viewMode={viewMode}
                  wrapLines={wrapLines}
                  showFullFile={showFullFile}
                  skippedHunks={activeSkippedSet}
                  isApplying={isApplying}
                  onToggleHunk={(hunkId) => toggleHunkIncluded(activeFile.filePath, hunkId)}
                  onApplySingleHunk={(hunkId) => void handleApplySingleHunk(hunkId)}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
