# FetchMoji local superellipse profile

User requested reusing the recent squircle/superellipse work locally. No deploy
or production promotion. Installed the shared Roof corner analyzer and geometry
snapshot with pinned compiler/PostCSS/TypeScript parser dependencies. The CLI
uses this repository's src directory and does not run Roof project rewrites.

Selected settings recovered from the current Roof policy/progress:
n=5 squares/tiles, expressive rectangles at K1.3, full-radius pills at K1.2.
Existing compact emoji tile dimensions are preserved, with floating,
pointer-transparent capitalized labels. The local CSS profile covers tiles,
search controls, chips, navigation and quick-copy panels. New local builds
require PUBLIC_CORNER_PREVIEW=true; dev enables it automatically. Ordinary
production builds leave the profile disabled.

The source-only audit q4499 reports 40 fixable candidates and 54 informational
cases across 65 files. This is not a clean audit claim: cross-file, scoped CSS
coverage is outside its proof. No bulk autofix was run, to preserve the scope of
the local experiment. See tools/corners/README.md for usage and limits.

Verification: q4506 built all 52 pages. q4507 passed Chromium checks at
1440, 390 and 320px: tile shape n=5 with unchanged 64×50px desktop bounds,
K1.3 inputs, K1.2 chips, pointer-transparent tooltip switching, visible keyboard
focus and no horizontal overflow. Desktop and phone screenshots were visually
inspected. q4508 passed all eight focused search/recent/result tests.
The first build failed because Astro requires the imports grouped before the
preview flag declaration; corrected before the successful build. q4503 did not
run because its build dependency failed. No verification is claimed for that run.
q4511 also built all 52 pages with the normal production settings; inspected
the resulting homepage and verified the local profile attribute is absent.
No deploy or push performed. Changes are retained in a local commit.
