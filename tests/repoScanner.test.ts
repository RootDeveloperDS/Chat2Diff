import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collectRepoFilePaths, scanRepositoryTree } from '../src/server/core/repoScanner.js';
import type { FileTreeNode } from '../src/shared/types.js';

function flattenFiles(nodes: FileTreeNode[]): FileTreeNode[] {
  const out: FileTreeNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') out.push(node);
    else if (node.children) out.push(...flattenFiles(node.children));
  }
  return out;
}

function findNode(nodes: FileTreeNode[], targetPath: string): FileTreeNode | undefined {
  for (const node of nodes) {
    if (node.path === targetPath) return node;
    if (node.children) {
      const found = findNode(node.children, targetPath);
      if (found) return found;
    }
  }
  return undefined;
}

describe('repoScanner includeGitignored', () => {
  let tmpRepo: string;

  beforeEach(() => {
    tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'chat2diff-scanner-'));
    fs.mkdirSync(path.join(tmpRepo, 'src'), { recursive: true });
    fs.mkdirSync(path.join(tmpRepo, 'docs'), { recursive: true });
    fs.mkdirSync(path.join(tmpRepo, '.archives'), { recursive: true });
    fs.mkdirSync(path.join(tmpRepo, 'node_modules', 'dep'), { recursive: true });
    fs.mkdirSync(path.join(tmpRepo, 'dist'), { recursive: true });

    fs.writeFileSync(
      path.join(tmpRepo, '.gitignore'),
      'docs/\n.archives/\n*.log\n.env\nnode_modules/\ndist/\n',
      'utf8'
    );
    fs.writeFileSync(path.join(tmpRepo, 'src', 'index.ts'), 'export const ok = true;\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, 'docs', 'guide.md'), '# Agent Guide\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, '.archives', 'plan.md'), '# Plan\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, 'debug.log'), 'trace line\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, '.env'), 'SECRET=abc\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, 'package-lock.json'), '{}\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, 'node_modules', 'dep', 'index.js'), 'module.exports = 1;\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, 'dist', 'bundle.js'), 'console.log(1);\n', 'utf8');
    fs.writeFileSync(path.join(tmpRepo, 'docs', 'image.png'), Buffer.from([0, 1, 2, 3]));
  });

  afterEach(() => {
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  });

  it('excludes .gitignore entries by default and reveals safe ones when enabled (FS mode)', () => {
    const hiddenRes = scanRepositoryTree(tmpRepo);
    expect(hiddenRes.includeGitignored).toBe(false);
    expect(hiddenRes.gitignoredCount).toBe(0);
    expect(flattenFiles(hiddenRes.tree).map((f) => f.path)).toEqual(['src/index.ts', '.gitignore']);

    const shownRes = scanRepositoryTree(tmpRepo, { includeGitignored: true });
    expect(shownRes.includeGitignored).toBe(true);
    expect(shownRes.gitignoredCount).toBe(3);

    const filePaths = flattenFiles(shownRes.tree).map((f) => f.path);
    expect(filePaths).toEqual([
      '.archives/plan.md',
      'docs/guide.md',
      'src/index.ts',
      '.gitignore',
      'debug.log',
    ]);

    // Safety & noise filters stay active
    expect(filePaths).not.toContain('.env');
    expect(filePaths).not.toContain('package-lock.json');
    expect(filePaths).not.toContain('node_modules/dep/index.js');
    expect(filePaths).not.toContain('dist/bundle.js');
    expect(filePaths).not.toContain('docs/image.png');

    expect(findNode(shownRes.tree, '.archives')?.gitignored).toBe(true);
    expect(findNode(shownRes.tree, '.archives/plan.md')?.gitignored).toBe(true);
    expect(findNode(shownRes.tree, 'docs')?.gitignored).toBe(true);
    expect(findNode(shownRes.tree, 'docs/guide.md')?.gitignored).toBe(true);
    expect(findNode(shownRes.tree, 'debug.log')?.gitignored).toBe(true);
    expect(findNode(shownRes.tree, 'src')?.gitignored).toBeUndefined();
    expect(findNode(shownRes.tree, 'src/index.ts')?.gitignored).toBeUndefined();
  });

  it('works in initialized Git repos and respects includeGitignored in collectRepoFilePaths', () => {
    execFileSync('git', ['init'], { cwd: tmpRepo, stdio: 'ignore' });
    execFileSync('git', ['add', '.gitignore', 'src/index.ts'], { cwd: tmpRepo, stdio: 'ignore' });

    const defaultPaths = collectRepoFilePaths(tmpRepo);
    expect(defaultPaths).toEqual(['.gitignore', 'package-lock.json', 'src/index.ts']);

    const allPaths = collectRepoFilePaths(tmpRepo, { includeGitignored: true });
    expect(allPaths).toContain('.archives/plan.md');
    expect(allPaths).toContain('docs/guide.md');
    expect(allPaths).toContain('debug.log');
    expect(allPaths).not.toContain('node_modules/dep/index.js');
    expect(allPaths).not.toContain('dist/bundle.js');

    const tree = scanRepositoryTree(tmpRepo, { includeGitignored: true });
    expect(tree.gitignoredCount).toBe(3);
    expect(findNode(tree.tree, 'docs/guide.md')?.gitignored).toBe(true);
    expect(findNode(tree.tree, 'src/index.ts')?.gitignored).toBeUndefined();
  });
});
