import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDot,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  FolderOpen,
  Maximize2,
  MessageSquarePlus,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  Shield,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { TASK_PRESETS } from '../../shared/constants.js';
import type { TaskPreset } from '../../shared/types.js';
import { downloadTextFile } from '../lib/api.js';
import { buildTokenMap } from '../lib/fileTreeUtils.js';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';

export function Step2DescribeTask() {
  const {
    fileTree,
    selectedPaths,
    filePanelCollapsed,
    chatMode,
    followUpAttachMode,
    turnSync,
    preset,
    taskDescription,
    errorLog,
    patchFormatPreference,
    fileBundleStyle,
    redactSecrets,
    lastPackResult,
    isPacking,
    setFilePanelCollapsed,
    setWideExplorerOpen,
    setChatMode,
    setFollowUpAttachMode,
    startNewChat,
    clearTurnSync,
    setPreset,
    setTaskDescription,
    setErrorLog,
    setPatchFormat,
    setFileBundleStyle,
    setRedactSecrets,
    packContext,
    setStep,
    pushToast,
  } = useWorkbenchStore();

  const [copiedMode, setCopiedMode] = useState<
    'inline' | 'file' | 'separate_prompt' | 'path' | 'download' | null
  >(null);
  const [separateStep1Done, setSeparateStep1Done] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    setSeparateStep1Done(false);
  }, [
    taskDescription,
    errorLog,
    preset,
    chatMode,
    followUpAttachMode,
    patchFormatPreference,
    selectedPaths,
  ]);

  const tokenMap = useMemo(() => buildTokenMap(fileTree), [fileTree]);

  const selectedTokens = useMemo(() => {
    let total = 0;
    for (const p of selectedPaths) total += tokenMap.get(p) ?? 0;
    return total;
  }, [fileTree, selectedPaths, tokenMap]);

  const isFollowUp = chatMode === 'follow_up';
  const isSeparateMode = fileBundleStyle === 'separate_prompt';
  const fileModeDisabled = isFollowUp && followUpAttachMode === 'none';
  const recommendFileMode =
    !fileModeDisabled &&
    (isFollowUp
      ? followUpAttachMode === 'all' && (selectedTokens > 18_000 || selectedPaths.size > 15)
      : selectedTokens > 18_000 || selectedPaths.size > 15);

  const handleCopyAll = async () => {
    const res = await packContext('inline_copy');
    if (!res) return;
    await navigator.clipboard.writeText(res.promptText);
    setCopiedMode('inline');
    const attachNote = isFollowUp
      ? res.stats.attachedFiles.length > 0
        ? ` (${res.stats.attachedFiles.length} updated/failed file(s) included)`
        : ' (short follow-up, 0 files re-uploaded)'
      : '';
    pushToast('success', `Copied prompt${attachNote}. Paste into your AI chat.`);
    window.setTimeout(() => setCopiedMode(null), 3000);
  };

  const handleCopyAsFile = async () => {
    const res = await packContext('file_attachment', {
      copyFileToClipboard: true,
      fileBundleStyle,
    });
    if (!res) return;
    if (!res.contextFileContent) {
      await navigator.clipboard.writeText(res.promptText);
      setCopiedMode('inline');
      pushToast(
        'success',
        'All files already in sync (0 attached) — copied the short follow-up prompt'
      );
      window.setTimeout(() => setCopiedMode(null), 3000);
      return;
    }

    if (res.fileCopiedToClipboard) {
      setCopiedMode('file');
      if (isSeparateMode) {
        setSeparateStep1Done(true);
        pushToast(
          'success',
          `1. Copied ${res.contextFileName} (${res.stats.attachedFiles.length} file(s)). Paste (Ctrl+V) in AI chat, then copy prompt text.`
        );
      } else {
        pushToast(
          'success',
          `Copied ${res.contextFileName} (${res.stats.attachedFiles.length} file(s)). Press Ctrl+V in AI chat and send "go".`
        );
      }
      window.setTimeout(() => setCopiedMode(null), 3500);
    } else {
      if (res.cachedFilePath) {
        await navigator.clipboard.writeText(res.cachedFilePath).catch(() => {});
      }
      pushToast(
        'error',
        res.fileClipboardError ??
          'Could not copy file object to clipboard. Cached path copied — use Copy Path or Save .txt.'
      );
    }
  };

  const handleCopySeparatePrompt = async () => {
    const res =
      separateStep1Done &&
      lastPackResult &&
      lastPackResult.fileBundleStyle === 'separate_prompt'
        ? lastPackResult
        : await packContext('file_attachment', {
            copyFileToClipboard: false,
            fileBundleStyle: 'separate_prompt',
          });
    if (!res) return;
    await navigator.clipboard.writeText(res.promptText);
    setCopiedMode('separate_prompt');
    pushToast('success', '2. Copied readable prompt text. Paste it alongside your attached file.');
    window.setTimeout(() => setCopiedMode(null), 3000);
  };

  const handleCopyCachedPath = async () => {
    const res = await packContext('file_attachment', {
      copyFileToClipboard: false,
      fileBundleStyle,
    });
    if (!res) return;
    if (res.cachedFilePath) {
      await navigator.clipboard.writeText(res.cachedFilePath);
      setCopiedMode('path');
      pushToast('success', `Copied cache file path: ${res.cachedFilePath}`);
      window.setTimeout(() => setCopiedMode(null), 3000);
    } else {
      await navigator.clipboard.writeText(res.promptText);
      setCopiedMode('inline');
      pushToast('info', 'All files already in sync (0 attached) — copied short prompt instead');
      window.setTimeout(() => setCopiedMode(null), 3000);
    }
  };

  const handleSaveToDownloads = async () => {
    const res = await packContext('file_attachment', {
      copyFileToClipboard: false,
      fileBundleStyle,
    });
    if (!res) return;
    if (res.contextFileContent) {
      downloadTextFile(res.contextFileName, res.contextFileContent);
      setCopiedMode('download');
      if (isSeparateMode) {
        await navigator.clipboard.writeText(res.promptText);
        setSeparateStep1Done(true);
        pushToast(
          'success',
          `Saved ${res.contextFileName} and copied prompt text to clipboard`
        );
      } else {
        pushToast(
          'success',
          `Saved ${res.contextFileName}. Upload it to your AI chat and send "go".`
        );
      }
    } else {
      await navigator.clipboard.writeText(res.promptText);
      setCopiedMode('inline');
      pushToast(
        'success',
        'All files already in sync (0 attached) — copied the short follow-up prompt'
      );
    }
    window.setTimeout(() => setCopiedMode(null), 3500);
  };

  const hasSyncInfo = Boolean(
    turnSync &&
      (turnSync.appliedFiles.length > 0 ||
        turnSync.partiallyAppliedFiles.length > 0 ||
        turnSync.notAppliedFiles.length > 0 ||
        turnSync.failedFiles.length > 0 ||
        turnSync.undoneFiles.length > 0)
  );

  const canPack =
    !isPacking &&
    Boolean(taskDescription.trim()) &&
    (isFollowUp || selectedPaths.size > 0);

  return (
    <div className="rounded-[14px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-col gap-3.5 flex-1 min-h-0 overflow-y-auto">
      {/* Header + Chat Turn Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-default)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {filePanelCollapsed && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setFilePanelCollapsed(false)}
                title="Show project file panel"
                className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                <span className="tabular-nums">Files ({selectedPaths.size})</span>
              </button>
              <button
                type="button"
                onClick={() => setWideExplorerOpen(true)}
                title="Open wide file explorer (Ctrl+K)"
                className="h-8 inline-flex items-center gap-1.5 px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Browse</span>
              </button>
            </div>
          )}

          <div className="min-w-0">
            <h2 className="font-medium text-[15px] text-[var(--text-primary)]">
              Describe Task & Package
            </h2>
            <p className="text-xs text-[var(--text-muted)] tabular-nums truncate">
              {isFollowUp
                ? 'Follow-up turn confirms applied and skipped files without re-uploading unchanged code'
                : `New chat packages ${selectedPaths.size} selected file(s) (~${selectedTokens.toLocaleString()} tokens)`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] p-1 gap-1"
            role="group"
            aria-label="Conversation mode"
          >
            <button
              type="button"
              onClick={() => startNewChat()}
              className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium transition-colors cursor-pointer ${
                !isFollowUp
                  ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
              title="Send full selected files to start a fresh AI conversation"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>New Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setChatMode('follow_up')}
              className={`h-7 inline-flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium transition-colors cursor-pointer ${
                isFollowUp
                  ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
              title="Continue in the same AI chat without re-uploading unchanged files"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Same Chat (Follow-Up)</span>
            </button>
          </div>

          {(taskDescription.trim() || errorLog.trim()) && (
            <button
              type="button"
              onClick={() => {
                setTaskDescription('');
                setErrorLog('');
              }}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--err)] hover:bg-[var(--bg-deep)] transition-colors cursor-pointer"
              title="Clear task and error fields"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </div>
      </div>

      {/* Follow-Up Ground Truth Sync Banner */}
      {isFollowUp && (
        <div className="p-3 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] space-y-2.5 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5 text-xs">
              <div className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
                <span>Grounded Follow-Up Sync</span>
              </div>
              {hasSyncInfo && turnSync ? (
                <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                  {turnSync.appliedFiles.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[var(--ok)]">
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{turnSync.appliedFiles.length} applied</span>
                    </span>
                  )}
                  {turnSync.partiallyAppliedFiles.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[var(--accent-text)]">
                      <CircleDot className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{turnSync.partiallyAppliedFiles.length} partial (source attached)</span>
                    </span>
                  )}
                  {turnSync.notAppliedFiles.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                      <SkipForward className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{turnSync.notAppliedFiles.length} skipped</span>
                    </span>
                  )}
                  {turnSync.failedFiles.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[var(--warn)]">
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{turnSync.failedFiles.length} failed (source attached)</span>
                    </span>
                  )}
                  {turnSync.undoneFiles.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[var(--err)]">
                      <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>{turnSync.undoneFiles.length} undone (source attached)</span>
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  Only newly selected or externally edited files will be attached — unchanged files in your chat are skipped
                </p>
              )}
            </div>
            {hasSyncInfo && (
              <button
                type="button"
                onClick={clearTurnSync}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title="Clear previous turn status"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span className="text-xs text-[var(--text-secondary)]">Files to include</span>
            <div
              className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 gap-0.5"
              role="group"
              aria-label="Follow-up file attachment mode"
            >
              {(
                [
                  ['smart', 'Auto Delta', 'Attach only changed, partial, failed, or undone files'],
                  ['none', 'Text Only (0 files)', 'Attach 0 files — send only the short follow-up prompt'],
                  ['all', `All Selected (${selectedPaths.size})`, 'Attach all currently selected files'],
                ] as const
              ).map(([mode, label, title]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFollowUpAttachMode(mode)}
                  title={title}
                  className={`px-2.5 py-1 rounded-[5px] text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                    followUpAttachMode === mode
                      ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Task Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
        {(Object.keys(TASK_PRESETS) as TaskPreset[]).map((key) => {
          const item = TASK_PRESETS[key];
          const active = preset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setPreset(key)}
              className={`p-2.5 rounded-[10px] border text-left transition-colors cursor-pointer ${
                active
                  ? 'wb-active-step border-[var(--accent-border)] text-[var(--text-primary)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-deep)]/50 hover:bg-[var(--bg-raised)] text-[var(--text-secondary)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-[var(--text-primary)]">{item.label}</span>
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shrink-0" />
                )}
              </div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                {item.shortDesc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Task Description */}
      <div className="flex flex-col gap-1.5 flex-1 min-h-[112px]">
        <label
          htmlFor="task-description-input"
          className="text-xs font-medium text-[var(--text-secondary)]"
        >
          {isFollowUp ? 'What should the AI do next?' : 'What do you want the AI to do?'}
        </label>
        <textarea
          id="task-description-input"
          rows={4}
          value={taskDescription}
          onChange={(e) => setTaskDescription(e.target.value)}
          placeholder={
            isFollowUp
              ? 'Example: That worked. Now add keyboard navigation and fix the error shown below'
              : 'Example: Fix the login button alignment on mobile screens and add a loading state while signing in'
          }
          className="wb-input w-full flex-1 min-h-[88px] p-3 text-[13px] leading-relaxed rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-y"
        />
      </div>

      {/* Optional Error / Output */}
      <div className="flex flex-col gap-1.5 shrink-0">
        <label
          htmlFor="error-log-input"
          className="text-xs font-medium text-[var(--text-secondary)]"
        >
          Error, stack trace, or compiler output{' '}
          <span className="font-normal text-[var(--text-muted)]">(optional)</span>
        </label>
        <textarea
          id="error-log-input"
          rows={2}
          value={errorLog}
          onChange={(e) => setErrorLog(e.target.value)}
          placeholder="Paste compiler errors, stack traces, runtime logs, or build output"
          className="wb-input w-full p-2.5 text-xs font-mono leading-relaxed rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-y"
        />
      </div>

      {/* Reply Format & Secret Guard Row */}
      <div className="pt-2.5 border-t border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--text-secondary)]">AI Reply Format</span>
          <div
            className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-deep)] p-0.5 gap-0.5"
            role="group"
            aria-label="AI reply format"
          >
            <button
              type="button"
              onClick={() => setPatchFormat('search_replace')}
              title="Best accuracy across ChatGPT, Gemini, Claude, and DeepSeek"
              className={`px-2.5 py-1 rounded-[5px] text-xs font-medium transition-colors cursor-pointer ${
                patchFormatPreference === 'search_replace'
                  ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              Search & Replace
            </button>
            <button
              type="button"
              onClick={() => setPatchFormat('unified_diff')}
              title="Compact unified git diff format"
              className={`px-2.5 py-1 rounded-[5px] text-xs font-medium transition-colors cursor-pointer ${
                patchFormatPreference === 'unified_diff'
                  ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              Unified Git Diff
            </button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] text-xs text-[var(--text-primary)] cursor-pointer select-none self-start sm:self-auto">
          <Shield className="h-3.5 w-3.5 text-[var(--ok)] shrink-0" strokeWidth={1.5} />
          <span>Hide API keys</span>
          <input
            type="checkbox"
            checked={redactSecrets}
            onChange={(e) => setRedactSecrets(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[var(--accent)] cursor-pointer"
          />
        </label>
      </div>

      {/* Action Buttons: Inline Text Copy + Cached File Attachment */}
      <div className="space-y-2.5 shrink-0">
        <button
          type="button"
          disabled={!canPack}
          onClick={() => void handleCopyAll()}
          className={`w-full h-10 px-4 rounded-[10px] disabled:opacity-40 font-medium text-[13px] flex items-center justify-center gap-2 cursor-pointer ${
            !recommendFileMode
              ? 'wb-btn-primary'
              : 'border border-[var(--border-default)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] hover:border-[var(--border-strong)] text-[var(--text-primary)] transition-colors'
          }`}
        >
          {copiedMode === 'inline' ? (
            <Check className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Copy className="h-4 w-4" strokeWidth={1.5} />
          )}
          <span>
            {copiedMode === 'inline'
              ? 'Copied prompt — paste into your AI chat'
              : isFollowUp
                ? 'Copy Grounded Follow-Up Prompt'
                : 'Copy Prompt & Code (Text)'}
          </span>
        </button>

        <div className="p-3 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-deep)] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <FileUp className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
              <span className="font-medium text-[var(--text-primary)]">Attach as File</span>
              <span className="text-[var(--text-muted)]">
                {recommendFileMode
                  ? '· Recommended for 15+ files or >18k tokens'
                  : '· Reuses 1 cache file'}
              </span>
            </div>

            <div
              className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 gap-0.5"
              role="group"
              aria-label="File attachment style"
            >
              <button
                type="button"
                onClick={() => {
                  setFileBundleStyle('all_in_one');
                  setSeparateStep1Done(false);
                }}
                title="Bundles prompt and code inside 1 file. Paste with Ctrl+V and send 'go'"
                className={`px-2 py-1 rounded-[5px] text-xs font-medium transition-colors cursor-pointer ${
                  !isSeparateMode
                    ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                All-in-One File
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileBundleStyle('separate_prompt');
                  setSeparateStep1Done(false);
                }}
                title="Step 1 copies the code file, Step 2 copies your readable prompt"
                className={`px-2 py-1 rounded-[5px] text-xs font-medium transition-colors cursor-pointer ${
                  isSeparateMode
                    ? 'wb-active-step text-[var(--text-primary)] border border-[var(--border-default)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                Separate File + Prompt
              </button>
            </div>
          </div>

          {!isSeparateMode ? (
            <button
              type="button"
              disabled={!canPack || fileModeDisabled}
              onClick={() => void handleCopyAsFile()}
              title={
                fileModeDisabled
                  ? '0 files attached in Text Only mode — use Copy Grounded Follow-Up Prompt above'
                  : 'Overwrites 1 cached file containing prompt + code and copies it to clipboard for Ctrl+V'
              }
              className={`w-full h-9 px-3.5 rounded-[8px] disabled:opacity-40 font-medium text-[13px] flex items-center justify-center gap-2 cursor-pointer ${
                recommendFileMode
                  ? 'wb-btn-primary'
                  : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] transition-colors'
              }`}
            >
              {copiedMode === 'file' ? (
                <Check className="h-4 w-4 text-[var(--ok)]" strokeWidth={1.5} />
              ) : (
                <FileUp className="h-4 w-4" strokeWidth={1.5} />
              )}
              <span>
                {copiedMode === 'file'
                  ? 'File copied — press Ctrl+V in AI chat and send "go"'
                  : 'Copy All-in-One File (Ctrl+V)'}
              </span>
            </button>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canPack || fileModeDisabled}
                onClick={() => void handleCopyAsFile()}
                title={
                  fileModeDisabled
                    ? '0 files attached in Text Only mode'
                    : 'Step 1: Overwrites 1 cached code file and copies it to your clipboard for Ctrl+V'
                }
                className={`h-9 px-3 rounded-[8px] disabled:opacity-40 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                  recommendFileMode && !separateStep1Done
                    ? 'wb-btn-primary'
                    : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] transition-colors'
                }`}
              >
                {copiedMode === 'file' ? (
                  <Check className="h-3.5 w-3.5 text-[var(--ok)]" strokeWidth={1.5} />
                ) : (
                  <FileUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>
                  {copiedMode === 'file' ? '1. File Copied (Ctrl+V)' : '1. Copy Code File (Ctrl+V)'}
                </span>
              </button>

              <button
                type="button"
                disabled={!canPack}
                onClick={() => void handleCopySeparatePrompt()}
                title="Step 2: Copies your readable task prompt so you can paste it alongside the attached file"
                className={`h-9 px-3 rounded-[8px] disabled:opacity-40 font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                  separateStep1Done
                    ? 'wb-btn-primary'
                    : 'border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] transition-colors'
                }`}
              >
                {copiedMode === 'separate_prompt' ? (
                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>
                  {copiedMode === 'separate_prompt' ? '2. Prompt Copied' : '2. Copy Prompt Text'}
                </span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <span>
              {!isSeparateMode
                ? 'Press Ctrl+V in your AI chat to attach, then send "go"'
                : 'Step 1: Ctrl+V to attach file · Step 2: Ctrl+V to paste prompt'}
            </span>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={!canPack || fileModeDisabled}
                onClick={() => void handleCopyCachedPath()}
                title="Copy the path of the single overwritten cache file for any Upload dialog"
                className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {copiedMode === 'path' ? (
                  <Check className="h-3.5 w-3.5 text-[var(--ok)]" strokeWidth={1.5} />
                ) : (
                  <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>{copiedMode === 'path' ? 'Path Copied' : 'Copy Path'}</span>
              </button>
              <span className="text-[var(--border-strong)]">·</span>
              <button
                type="button"
                disabled={!canPack || fileModeDisabled}
                onClick={() => void handleSaveToDownloads()}
                title="Download a .txt copy to your Downloads folder"
                className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] disabled:opacity-40 transition-colors cursor-pointer"
              >
                {copiedMode === 'download' ? (
                  <Check className="h-3.5 w-3.5 text-[var(--ok)]" strokeWidth={1.5} />
                ) : (
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>{copiedMode === 'download' ? 'Saved' : 'Save .txt'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {lastPackResult && lastPackResult.warnings.length > 0 && (
        <div
          className="p-3 rounded-[10px] border space-y-1 shrink-0"
          style={{
            borderColor: 'var(--warn-border)',
            backgroundColor: 'var(--warn-soft)',
          }}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--warn)' }}>
            <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
            <span>Secret Guard Notice</span>
          </div>
          {lastPackResult.warnings.map((w, idx) => (
            <p key={idx} className="text-xs text-[var(--text-secondary)]">
              <span className="font-mono">{w.filePath}</span>: {w.reason}
            </p>
          ))}
        </div>
      )}

      {/* Footer Row: Preview Toggle + Shortcut + Go to Review */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-default)] mt-auto text-xs shrink-0">
        <div className="flex items-center gap-3">
          {lastPackResult && (
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              {showPreview ? (
                <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span className="tabular-nums">
                {showPreview
                  ? 'Hide preview'
                  : `Preview prompt (~${lastPackResult.stats.estimatedTokens.toLocaleString()} tok)`}
              </span>
            </button>
          )}
          <span className="text-xs text-[var(--text-muted)] hidden sm:inline-flex items-center gap-1.5">
            <span>Copy AI reply or press</span>
            <kbd className="kbd-key">Ctrl+V</kbd>
            <span>anywhere to review</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setStep('review')}
          className="h-8 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <span>Go to Review</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>

      {showPreview && lastPackResult && (
        <pre className="p-3 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-deep)] text-xs font-mono max-h-52 overflow-auto whitespace-pre-wrap text-[var(--text-secondary)] shrink-0">
          {lastPackResult.promptText}
        </pre>
      )}
    </div>
  );
}
