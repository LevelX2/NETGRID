# Card image packages and delivery

The [card image overview](README.md) explains how the game and production
inventories fit together. This guide covers how to distribute a change,
verify the selected files and recover a working installation.

A French wording correction can affect just one file in a large release.
The [delivery selection](../../../data/card-assets/delivery-selection.json)
allows a new game index to reuse existing archives and add that one file
in a delta. The production index can stay unchanged if all of its source
bindings still match. Check the [production rules](../card-asset-retention-2026-07-10.md)
before retiring an old face that may still serve as a source.

Keep private scans, [IMG07 imports](personal-card-image-import.md),
maintenance imports and account data out of both packages. Retain the
software history used to derive the
[build number](../../decisions/product-version-and-build-identification-2026-07-17.md).

## From a printing to its bytes

1. The active manifest binds a printing, language or language-neutral
   identity, family and logical path to a full SHA-256 and length. A file
   name or hash prefix alone cannot establish identity.
2. The software selection pins two independent indexes by repository,
   release tag, file name, digest, length and image basis. Each index
   maps every needed hash to one declared archive with its own immutable
   coordinates, size and digest. A software-only change can keep both
   indexes. Never resolve a release by `latest`.
3. [Delivery](../../runbooks/card-asset-delivery.md) retrieves missing
   archives into the local cache. Validate paths, declared entries, size
   limits, hashes, decoding and dimensions before accepting contents.
   Reject undeclared files. A clean checkout must be able to recover the
   complete selected images from the pinned packages.
4. The shared store is content-addressed. The default cache is
   `~/.netgrid/card-assets`. `NETGRID_ASSET_CACHE` can select a separate
   absolute path outside the checkouts. Each consumer has its own selection.
   Validate new files on the same filesystem before switching atomically.
   A failed request reports the package and binding and leaves the previous
   selection intact. Never silently serve old, private or other-language
   bytes in place of a failed binding.

## Choose a workspace

| Task                                    | Preparation                                                                                                       |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Logic, AI or text changes               | Standard or AI profile. No image download needed.                                                                 |
| Web display and Windows build           | `corepack pnpm assets:prepare web` for game images                                                                |
| Inspect game and production images      | `corepack pnpm assets:prepare full` for both read-only selections                                                 |
| Studio and rendering in a Full worktree | `corepack pnpm assets:prepare draft` for an isolated writable draft                                               |
| Offline galleries                       | Use the Full selection and `corepack pnpm assets:docs`. Open the corresponding path in `output/card-asset-docs/`. |

See [workspace setup](../../runbooks/card-asset-workspaces.md) for mode
changes and [binding checks](../../runbooks/card-asset-bindings-local.md)
for individual files. Changing a draft must leave every other worktree
and the shared store untouched.

## Change and deliver an image

1. Update the source, CardSpec and family declaration as appropriate.
   Render with `corepack pnpm assets:render <family>`. Inspect the affected
   languages, crop, glyphs and values. For separate production use
   `corepack pnpm assets:activate`. Keep the browser index generated.
2. Check `corepack pnpm check:display-assets` and
   `corepack pnpm check:card-asset-git`. For a wording correction inspect
   each affected language. For a changed illustration inspect every face
   that uses it. A frame change can require rendering a whole family.
3. Package only when a shared version is needed. The
   [package builder](../../runbooks/card-asset-packages.md) uses
   `assets:package --kind game` or `--kind production` on selected
   bindings. A base covers all required hashes. A delta supplies complete
   files for missing hashes. Reuse earlier verified archives. A changed
   mapping alone may require no new ZIP.
4. Reconstruct in an empty store and [verify offline](../../runbooks/card-asset-sync-local.md)
   with `assets:sync` and `assets:verify`. A typical four-card correction
   requires only the new files, even if they belong to a large set.
   Reconstruction selects hashes directly without replaying patches.
5. For an approved image change, run `assets:stage-publication` on the
   operator's Windows machine. It prepares the plan, reuses verified
   archives by digest, waits for private OneDrive synchronization and
   restores both selected inventories in empty stores. Retain the local
   receipt with the approved plan. A failed backup or restore blocks the
   publication procedure. Rendering, CI and software-only updates do not
   access the private backup.
6. [Publication](../../runbooks/card-asset-publication.md) to
   `LevelX2/NETGRID-Assets` requires explicit authorization. Use a fresh
   tag for a correction. Verify the public download independently against
   the approved local index. Only then bind the corresponding software
   selection and manifests together. Recheck concurrent changes at integration.

## Operation, recovery and limits

The [Windows installer](../windows/windows-release-boundary.md#netgrid-kartenbilder-unter-windows)
includes the verified game selection for offline play. The
[Linux service](../../runbooks/linux-release-output.md) serves a read-only
local selection. Switch application and images together on rollback.
Running a game requires no GitHub request. Hidden cards trigger no
image fetch. Storage changes do not affect legal actions, AI views, replay
or state hashes.

Split large packages at file boundaries. Keep each release asset below
2 GiB and check the actual archive sizes before publication. Consider
a new base when accumulated deltas make recovery unwieldy.
Twenty deltas is a review guideline. Validate the new base alone in a
fresh store. A release remains necessary as long as it supplies even one
selected hash or protected production source.

Keep both indexes, all required archives and restore proof in the
[independent private backup](../../runbooks/netgrid-asset-migration.md#bildsicherung-im-privaten-onedrive).
The [publication record](../../runbooks/card-asset-publication.md#veröffentlichter-und-anonym-geprüfter-bestand)
and [platform checks](../../runbooks/netgrid-asset-migration.md#abnahme-der-paketumstellung)
apply to the versions they name. Verify the intended build and predecessor
for each release. Any removal requires a current inventory, recovery check
and separate approval.
