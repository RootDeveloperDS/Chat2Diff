import { useEffect, useState } from 'react';
import { ArrowUp, Check, Folder, FolderGit2, X } from 'lucide-react';
import type { DirectoryListResponse } from '../../shared/types.js';
import { api } from '../lib/api.js';
import { useWorkbenchStore } from '../store/useWorkbenchStore.js';

export function RepoPickerModal() {
  const { repoPickerOpen, setRepoPickerOpen, repoPath, recentRepos, switchRepo } =
    useWorkbenchStore();

  const [dirData, setDirData] = useState<DirectoryListResponse | null>(null);
  const [manualPath, setManualPath] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const browse = async (target?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listDirectories(target);
      setDirData(res);
      setManualPath(res.currentPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open folder.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!repoPickerOpen) return;
    void browse(repoPath || undefined);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setRepoPickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [repoPickerOpen, repoPath, setRepoPickerOpen]);

  if (!repoPickerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 9, 8, 0.68)' }}
      onClick={() => setRepoPickerOpen(false)}
    >
      <div
        className="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[16px] w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden wb-enter"
        style={{ boxShadow: '0 24px 64px rgba(0, 0, 0, 0.4)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--border-default)] bg-[var(--bg-deep)] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-medium text-[var(--text-primary)]">
              Choose Project Folder
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Pick any local folder on your computer to open in Chat2Diff
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRepoPickerOpen(false)}
            aria-label="Close project picker"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {recentRepos.length > 0 && (
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Recent Projects</p>
              <div className="flex flex-wrap gap-2">
                {recentRepos.slice(0, 6).map((r) => {
                  const isCurrent = r.path.toLowerCase() === repoPath.toLowerCase();
                  return (
                    <button
                      key={r.path}
                      type="button"
                      onClick={() => void switchRepo(r.path)}
                      className={`h-8 px-3 rounded-lg text-xs border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'wb-active-step border-[var(--accent-border)] text-[var(--text-primary)] font-medium'
                          : 'border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
                      }`}
                      title={r.path}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void browse(manualPath);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="Paste or type a folder path"
              className="wb-input flex-1 h-9 px-3 text-xs font-mono rounded-lg border border-[var(--border-default)] bg-[var(--bg-deep)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-deep)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              Go
            </button>
          </form>

          {error && (
            <div
              className="text-xs px-3 py-2 rounded-lg border"
              style={{
                color: 'var(--err)',
                backgroundColor: 'var(--err-soft)',
                borderColor: 'var(--err-border)',
              }}
            >
              {error}
            </div>
          )}

          <div className="border border-[var(--border-default)] rounded-[10px] overflow-hidden">
            <div className="px-3 py-2 bg-[var(--bg-deep)] border-b border-[var(--border-default)] flex items-center justify-between gap-2">
              <span className="text-xs font-mono truncate text-[var(--text-secondary)]">
                {dirData?.currentPath ?? '...'}
              </span>
              {dirData?.parentPath && (
                <button
                  type="button"
                  onClick={() => void browse(dirData.parentPath!)}
                  className="h-7 flex items-center gap-1 text-xs px-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)] text-[var(--text-primary)] shrink-0 transition-colors cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Up</span>
                </button>
              )}
            </div>

            <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-default)] bg-[var(--bg-surface)]">
              {loading ? (
                <div className="p-4 text-xs text-[var(--text-muted)]">Loading folders</div>
              ) : dirData && dirData.entries.length > 0 ? (
                dirData.entries.map((entry) => (
                  <div
                    key={entry.path}
                    className="px-3 h-10 flex items-center justify-between hover:bg-[var(--bg-raised)] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => void browse(entry.path)}
                      className="flex items-center gap-2.5 text-[13px] text-left flex-1 min-w-0 cursor-pointer"
                    >
                      {entry.isGitRepo ? (
                        <FolderGit2
                          className="h-4 w-4 text-[var(--accent)] shrink-0"
                          strokeWidth={1.5}
                        />
                      ) : (
                        <Folder
                          className="h-4 w-4 text-[var(--text-muted)] shrink-0"
                          strokeWidth={1.5}
                        />
                      )}
                      <span className="truncate text-[var(--text-primary)]">{entry.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void switchRepo(entry.path)}
                      className="ml-2 px-2.5 py-1 rounded-md text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-soft)] transition-colors cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                ))
              ) : (
                <div className="p-4 text-xs text-[var(--text-muted)]">No subfolders here</div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[var(--border-default)] bg-[var(--bg-deep)] flex items-center justify-between gap-3">
          <span className="text-xs font-mono text-[var(--text-muted)] truncate max-w-md">
            {dirData?.currentPath}
          </span>
          <button
            type="button"
            disabled={!dirData}
            onClick={() => dirData && void switchRepo(dirData.currentPath)}
            className="h-9 flex items-center gap-1.5 px-4 rounded-lg text-xs font-medium wb-btn-primary disabled:opacity-45 cursor-pointer shrink-0"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Use This Folder</span>
          </button>
        </div>
      </div>
    </div>
  );
}
