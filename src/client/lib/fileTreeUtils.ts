import type { FileTreeNode } from '../../shared/types.js';

export interface FlatFileItem {
  path: string;
  name: string;
  folder: string;
  estimatedTokens: number;
  sizeBytes?: number;
  gitignored: boolean;
}

export interface FolderSelectionGroup {
  folder: string;
  files: Array<{ path: string; name: string; tokens: number }>;
  totalTokens: number;
}

export function getLeafPaths(node: FileTreeNode): string[] {
  if (node.type === 'file') return [node.path];
  return (node.children ?? []).flatMap(getLeafPaths);
}

export function collectAllDirPaths(nodes: FileTreeNode[]): string[] {
  const dirs: string[] = [];
  for (const n of nodes) {
    if (n.type === 'directory') {
      dirs.push(n.path);
      if (n.children) dirs.push(...collectAllDirPaths(n.children));
    }
  }
  return dirs;
}

export function flattenFileNodes(nodes: FileTreeNode[]): FlatFileItem[] {
  const out: FlatFileItem[] = [];
  const visit = (list: FileTreeNode[]) => {
    for (const n of list) {
      if (n.type === 'file') {
        const idx = n.path.lastIndexOf('/');
        out.push({
          path: n.path,
          name: n.name,
          folder: idx === -1 ? '(root)' : n.path.slice(0, idx),
          estimatedTokens: n.estimatedTokens,
          sizeBytes: n.sizeBytes,
          gitignored: Boolean(n.gitignored),
        });
      } else if (n.children) {
        visit(n.children);
      }
    }
  };
  visit(nodes);
  return out;
}

export function buildTokenMap(nodes: FileTreeNode[]): Map<string, number> {
  const map = new Map<string, number>();
  const visit = (list: FileTreeNode[]) => {
    for (const n of list) {
      if (n.type === 'file') map.set(n.path, n.estimatedTokens);
      else if (n.children) visit(n.children);
    }
  };
  visit(nodes);
  return map;
}

export function buildSelectedFolderGroups(
  selectedPaths: Set<string>,
  tokenMap: Map<string, number>
): FolderSelectionGroup[] {
  const groups = new Map<string, FolderSelectionGroup>();
  for (const p of selectedPaths) {
    const idx = p.lastIndexOf('/');
    const folder = idx === -1 ? '(root)' : p.slice(0, idx);
    const name = idx === -1 ? p : p.slice(idx + 1);
    const tokens = tokenMap.get(p) ?? 0;

    let entry = groups.get(folder);
    if (!entry) {
      entry = { folder, files: [], totalTokens: 0 };
      groups.set(folder, entry);
    }
    entry.files.push({ path: p, name, tokens });
    entry.totalTokens += tokens;
  }

  const sorted = Array.from(groups.values());
  sorted.sort((a, b) => b.files.length - a.files.length || a.folder.localeCompare(b.folder));
  for (const g of sorted) {
    g.files.sort((a, b) => a.name.localeCompare(b.name));
  }
  return sorted;
}

export function getAncestorDirPaths(paths: Iterable<string>): string[] {
  const dirs = new Set<string>();
  for (const p of paths) {
    const parts = p.split('/');
    for (let i = 1; i < parts.length; i++) {
      dirs.add(parts.slice(0, i).join('/'));
    }
  }
  return Array.from(dirs);
}

export function matchesSearchQuery(file: FlatFileItem, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const haystack = file.path.toLowerCase();
  return tokens.every((t) => haystack.includes(t));
}

export function scoreSearchMatch(file: FlatFileItem, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const nameLower = file.name.toLowerCase();
  if (nameLower === q) return 0;
  if (nameLower.startsWith(q)) return 1;
  if (nameLower.includes(q)) return 2;
  return 3;
}
