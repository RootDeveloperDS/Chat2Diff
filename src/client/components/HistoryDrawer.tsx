import { useEffect } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';

export function HistoryDrawer() {
  const { historyDrawerOpen, setHistoryDrawerOpen, snapshots, undoSnapshotById } =
    useWorkbenchStore();

  useEffect(() => {
    if (!historyDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setHistoryDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyDrawerOpen, setHistoryDrawerOpen]);

  if (!historyDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.62)' }}
      onClick={() => setHistoryDrawerOpen(false)}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] h-full border-l border-[var(--border-strong)] flex flex-col wb-enter"
        style={{ boxShadow: '-16px 0 48px rgba(0, 0, 0, 0.35)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-[var(--border-default)] bg-[var(--bg-deep)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
              Applied Changes History
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Every apply creates a local backup so you can undo safely
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(false)}
            aria-label="Close history drawer"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {snapshots.length === 0 ? (
            <div className="text-center py-12 text-xs text-[var(--text-muted)]">
              No changes applied in this project yet
            </div>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.snapshotId}
                className="p-3.5 rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-deep)] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-medium text-[var(--text-primary)]">
                      {snap.summary}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                      {new Date(snap.appliedAt).toLocaleString()}
                    </p>
                  </div>
                  {snap.reverted ? (
                    <span className="text-xs px-2 py-0.5 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                      Undone
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void undoSnapshotById(snap.snapshotId)}
                      className="h-7 flex items-center gap-1.5 px-2.5 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer"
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

                <ul className="space-y-1 text-xs font-mono text-[var(--text-secondary)]">
                  {snap.files.map((f) => (
                    <li key={f.filePath} className="truncate flex items-center gap-2">
                      <span className="text-[var(--text-muted)] capitalize shrink-0">
                        {f.action}
                      </span>
                      <span className="truncate">{f.filePath}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
