# FetchMoji corner toolkit

Snapshot of `notes-search/tools/corners` on 2026-12-09: class analysis,
JSX/CVA composition, Astro/CSS parsing, conservative group/nesting checks,
and the shared adaptive rectangle geometry. The CLI is adapted to this
single-app repository (`src` by default). Roof-specific project rewrites and
its preview runtime are deliberately not installed.

`corners.config.json` carries Sam's selected house profiles: n=5 tiles/squares,
K1.3 rectangles with expressive size-dependent radii, and full-radius K1.2 pills.
`src/lib/localCorners.js` reuses the geometry helper on observed shared controls.
Development and production builds both use the continuous profile.

Commands:

- `pnpm corners -- --json`: source audit. `--info` explains uncertain cases.
- `pnpm corners:fix -- path/to/file`: conservative source rewrites. Review the
  diff: these are ordinary source edits, not scoped to the CSS profile.
- `pnpm build` followed by `node scripts/verify-local-corners.mjs` checks the built profile.

The source audit is diagnostic, not a CI gate. It cannot infer the scoped
cross-file CSS profile, so existing plain radii may still be reported. Do not
bulk-fix those findings without inspecting the rendered controls. Zero radius
and true circles are preserved. Unsupported browsers get rounded fallbacks;
tiles use 25% rounding rather than turning into ellipses at 50%.

On Tiki, run builds, browser checks and audits through `mq2`.
