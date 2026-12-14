# Runtime data rules

- This package is the pure product-data authority for versioned static runtime
  JSON consumed by normal Web, Server, Catalog and AI paths.
- No React, browser, Engine, database, file-system, networking, clocks,
  randomness or environment dependencies.
- Development benchmarks, soak seeds, replay corpora, test fixtures and local
  runtime data must not be exported here.
- A new export requires classification in
  `scripts/release-product-boundary.json` and a focused contract test.
- `src/display-assets.ts` and `data/card-assets/browser-display-assets.json`
  are generated together by `assets:activate`. Declare new image families in
  `scripts/card-image-manifests.json`; never add imports or index entries manually.
- Browser consumers use `browser-display-assets` for the projected display fields.
  Full production evidence remains available through `display-assets` for tooling
  and contract checks. Both expose the same `fullCardImageCollections` bindings.
