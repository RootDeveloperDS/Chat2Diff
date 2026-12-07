## Summary

Describe what this pull request changes and why.

## Related Issue

Closes #(issue number)

## Checklist

- [ ] Code follows the local-first, zero-telemetry architecture (no external API calls or scraping).
- [ ] All filesystem operations pass through `resolveSafeRepoPath`.
- [ ] Added or updated Vitest tests in `tests/` if server/parser behavior changed.
- [ ] `npm run check` (`tsc --noEmit`, `vitest run`, `vite build && tsup`) passes locally.
- [ ] `npm pack --dry-run` verified clean package contents (if packaging/build files changed).
- [ ] Attached dark & light mode screenshots if `src/client/` UI changed.
