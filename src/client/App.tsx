import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { HistoryDrawer } from './components/HistoryDrawer.js';
import { RepoPickerModal } from './components/RepoPickerModal.js';
import { Step1SelectFiles } from './components/Step1SelectFiles.js';
import { Step2DescribeTask } from './components/Step2DescribeTask.js';
import { Step3ReviewApply } from './components/Step3ReviewApply.js';
import { TopBar } from './components/TopBar.js';
import { WideFileExplorerModal } from './components/WideFileExplorerModal.js';
import { connectPatchSocket } from './lib/api.js';
import { useWorkbenchStore } from './store/useWorkbenchStore.js';

const FILE_PANEL_WIDTH_KEY = 'chat2diff_file_panel_width';
const DEFAULT_PANEL_WIDTH = 440;
const MIN_PANEL_WIDTH = 320;
const MAX_PANEL_WIDTH = 760;

function loadPanelWidth(): number {
  if (typeof window === 'undefined') return DEFAULT_PANEL_WIDTH;
  const raw = Number(localStorage.getItem(FILE_PANEL_WIDTH_KEY));
  if (!Number.isFinite(raw) || raw < MIN_PANEL_WIDTH || raw > MAX_PANEL_WIDTH) {
    return DEFAULT_PANEL_WIDTH;
  }
  return raw;
}

function looksLikePatchText(text: string): boolean {
  if (!text || text.length < 15) return false;
  if (/(?:<[ \t]*){4,12}[ \t]*SEARCH/i.test(text) && /(?:>[ \t]*){4,12}[ \t]*REPLACE/i.test(text)) {
    return true;
  }
  if (/^--- .+\n\+\+\+ .+/m.test(text) && text.includes('@@')) return true;
  if (/^[ \t]*(?:[#*>\s\-\/\d.]*)(?:CREATE FILE|NEW FILE|DELETE FILE|REMOVE FILE)\*{0,2}\s*:/mi.test(text)) {
    return true;
  }
  return false;
}

export function App() {
  const {
    activeStep,
    repoName,
    socketConnected,
    filePanelCollapsed,
    toasts,
    setStep,
    setWideExplorerOpen,
    bootstrap,
    receiveIncomingParse,
    parseRawText,
    setWatcherStatus,
    setSocketConnected,
    dismissToast,
    undoSnapshotById,
  } = useWorkbenchStore();

  const [filePanelWidth, setFilePanelWidth] = useState<number>(loadPanelWidth);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void bootstrap();
    const disconnect = connectPatchSocket(
      (evt) => {
        if (evt.type === 'PATCH_DETECTED') {
          receiveIncomingParse(evt.payload.parseResult, true);
        } else if (evt.type === 'WATCHER_STATUS') {
          setWatcherStatus(evt.payload.enabled, evt.payload.available);
        }
      },
      (connected) => setSocketConnected(connected)
    );
    return disconnect;
  }, [bootstrap, receiveIncomingParse, setWatcherStatus, setSocketConnected]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (useWorkbenchStore.getState().activeStep === 'prepare') {
          e.preventDefault();
          const current = useWorkbenchStore.getState().wideExplorerOpen;
          setWideExplorerOpen(!current);
        }
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === '1') {
        e.preventDefault();
        setStep('prepare');
      } else if (e.key === '2') {
        e.preventDefault();
        setStep('review');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setStep, setWideExplorerOpen]);

  // Paste-Anywhere shortcut (Ctrl+V / Cmd+V outside text inputs)
  useEffect(() => {
    const onGlobalPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const pasted = e.clipboardData?.getData('text/plain') ?? '';
      if (!pasted.trim()) return;
      const onReview = useWorkbenchStore.getState().activeStep === 'review';
      if (onReview || looksLikePatchText(pasted)) {
        e.preventDefault();
        void parseRawText(pasted);
      }
    };
    window.addEventListener('paste', onGlobalPaste);
    return () => window.removeEventListener('paste', onGlobalPaste);
  }, [parseRawText]);

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingSplit(true);
  }, []);

  useEffect(() => {
    if (!isDraggingSplit) return;

    const onMouseMove = (e: MouseEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const maxAllowed = Math.min(MAX_PANEL_WIDTH, Math.floor(rect.width * 0.62));
      const rawWidth = e.clientX - rect.left - 16;
      const clamped = Math.max(MIN_PANEL_WIDTH, Math.min(maxAllowed, rawWidth));
      setFilePanelWidth(clamped);
    };

    const onMouseUp = () => {
      setIsDraggingSplit(false);
      localStorage.setItem(FILE_PANEL_WIDTH_KEY, String(filePanelWidth));
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDraggingSplit, filePanelWidth]);

  useEffect(() => {
    if (!isDraggingSplit) {
      localStorage.setItem(FILE_PANEL_WIDTH_KEY, String(filePanelWidth));
    }
  }, [filePanelWidth, isDraggingSplit]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopBar />

      {repoName !== 'Loading...' && !socketConnected && (
        <div
          className="px-4 py-1.5 text-center text-xs shrink-0 border-b"
          style={{
            backgroundColor: 'var(--warn-soft)',
            borderColor: 'var(--warn-border)',
            color: 'var(--warn)',
          }}
        >
          Local Chat2Diff server disconnected — re-run{' '}
          <code className="font-mono font-medium">npx chat2diff</code> in your terminal to reconnect
        </div>
      )}

      {/* Active Mode Workspace */}
      <main className="flex-1 min-h-0 flex flex-col overflow-y-auto lg:overflow-hidden">
        {activeStep === 'prepare' ? (
          <div
            ref={splitContainerRef}
            className="p-4 max-w-[1600px] mx-auto w-full flex-1 min-h-0 flex flex-col lg:flex-row gap-4 lg:gap-0"
          >
            {!filePanelCollapsed && (
              <>
                <div
                  className="w-full lg:w-[var(--file-panel-w)] min-h-[420px] lg:min-h-0 lg:h-full flex flex-col shrink-0"
                  style={{ '--file-panel-w': `${filePanelWidth}px` } as React.CSSProperties}
                >
                  <Step1SelectFiles />
                </div>

                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Resize file selection panel"
                  title="Drag to resize file selector (double-click to reset)"
                  onMouseDown={startResize}
                  onDoubleClick={() => setFilePanelWidth(DEFAULT_PANEL_WIDTH)}
                  className="hidden lg:flex w-4 shrink-0 items-center justify-center cursor-col-resize group select-none"
                >
                  <div
                    className={`w-[2px] h-12 rounded-full transition-colors ${
                      isDraggingSplit
                        ? 'bg-[var(--accent)] h-24'
                        : 'bg-[var(--border-default)] group-hover:bg-[var(--accent)] group-hover:h-20'
                    }`}
                  />
                </div>
              </>
            )}

            <div
              className={`${
                filePanelCollapsed ? 'max-w-4xl mx-auto w-full' : 'flex-1 min-w-0'
              } min-h-0 lg:h-full flex flex-col`}
            >
              <Step2DescribeTask />
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
            <Step3ReviewApply />
          </div>
        )}
      </main>

      <WideFileExplorerModal />
      <RepoPickerModal />
      <HistoryDrawer />

      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 bg-[var(--bg-surface)] text-[var(--text-primary)]"
            style={{
              borderColor:
                t.tone === 'success'
                  ? 'var(--ok-border)'
                  : t.tone === 'error'
                    ? 'var(--err-border)'
                    : 'var(--border-strong)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.22)',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    t.tone === 'success'
                      ? 'var(--ok)'
                      : t.tone === 'error'
                        ? 'var(--err)'
                        : 'var(--accent)',
                }}
              />
              <span className="leading-relaxed">{t.text}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {t.actionLabel && t.actionStep && (
                <button
                  type="button"
                  onClick={() => {
                    setStep(t.actionStep!);
                    dismissToast(t.id);
                  }}
                  className="px-2.5 py-1 rounded-md wb-btn-primary text-xs font-medium cursor-pointer"
                >
                  {t.actionLabel}
                </button>
              )}
              {t.undoSnapshotId && (
                <button
                  type="button"
                  onClick={() => {
                    void undoSnapshotById(t.undoSnapshotId!);
                    dismissToast(t.id);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-raised)] hover:border-[var(--border-strong)] text-xs font-medium cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  <span>Undo</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
