# How NETGRID manages card images

A player should see the right card in the chosen language even when the
machine is offline. A designer should be able to try a new illustration
without changing anyone's game. NETGRID achieves both by separating the
published card faces, the materials used to create them and each
designer's working files.

## One card, three editions

Take [Old Server Rack](../../../packages/cards/src/specs/maintenance-window/mw_c16_reserve-substation.card-spec.ts)
(`maintenance_window_mw-c16`). Its English, French and German faces share
the illustration `mw-c16-166.png`. Each face is a complete WebP image,
including the frame, values and rules text.

Correcting the French wording can change just *Ancienne baie de serveurs*.
The other two faces and the original illustration keep their hashes.
Replacing the illustration calls for a review of all three editions.
The rules engine uses the structured card definition. A change to the
picture alone cannot change what the card does.

## How a card reaches the screen

1. **Select the edition.** The client requests a card and a language.
   The server resolves the printing. Its manifest identifies the expected
   file by logical path, byte length and full SHA-256 digest.
2. **Prepare the local files.** The [software selection](../../../data/card-assets/delivery-selection.json)
   pins exact indexes in [NETGRID-Assets](https://github.com/LevelX2/NETGRID-Assets).
   [Package delivery](../../runbooks/card-asset-delivery.md) downloads
   missing ZIPs and verifies their contents before activating a selection.
   Unchanged files can be reused across builds.
3. **Serve the verified face.** Play uses local files. The server can
   derive smaller previews from the same face. A failed binding produces
   an error. Quietly displaying a different edition could show obsolete
   rules. A rollback must restore the matching software and image selection
   together.

The game server serves NETGRID images only. [Personal IMG07 images](personal-card-image-import.md)
are processed in the importing browser. A player's choice of artwork
stays local. Files used by maintenance tools remain separate from the
game interface.

## Why production has its own package

Players need the finished faces. Recreating them also requires the
illustrations and, in a few cases, a specific earlier render. The two
selected inventories illustrate the difference.

| Index | Contents | Bindings |
| --- | --- | ---: |
| `assets-game-v10` | 976 printings × 3 languages and 2 language-neutral system identities | 2,930 |
| `assets-production-v10` | 976 illustrations and 3 crop sources | 979 |

Three English card faces also supply crops for production (MW-C71, MW-C74
and MW-R73). The two inventories share those paths and contain 3,906 distinct
source paths. MW-C69 and MW-C72 use original illustrations as of v9. Their
previous crop and render sources remain in earlier archives. Check the
production role of each displayed face before retiring it.

A delta archive supplies complete files for new hashes. The selected
index still describes the whole inventory. Keep every archive that
supplies a required hash. A clean installation must be able to reconstruct
the selection without a previous installation.

## What stays in Git

The software repository keeps the CardSpecs, translations, renderers,
[image family registry](../../../scripts/card-image-manifests.json),
manifests and package selection. The current tree contains **160 raster
files**, including icons. Vector drawings and archives are counted separately.

| Purpose | Files | Reason for keeping them |
| --- | ---: | --- |
| Web interface | 58 | Backgrounds, icons, branding, portraits, card backs, result images and displayed set covers |
| Set cover originals | 6 | Regenerate the displayed covers and check their contents |
| Card image sources | 36 | Preserve the original PNGs of the two identities and 34 test cards |
| Development card faces | 34 | Display test cards in the development environment |
| Documentation | 26 | 23 screenshots and three branding references |

The two identities use the game package at runtime. The 34
[test cards](../../runbooks/card-asset-workspaces.md#testkarten-in-der-entwicklung)
are a deliberate development exception. Web and Full worktrees check out
their WebPs. In package and draft mode the development route checks the
printing, length and SHA-256 against the test binding. A missing or corrupt
file returns HTTP 404. Releases exclude these faces.

[Local galleries](../../runbooks/card-asset-workspaces.md#statische-bildverweise-und-galerien)
show the current package editions. Contact sheets and previews are local
outputs. For an exact historical comparison, retrieve the original bytes
from the corresponding Git revision or the [private backup](../../runbooks/netgrid-asset-migration.md#bildsicherung-im-privaten-onedrive).
Rendering again can produce different pixels even with the same inputs.
Removing files from the current tree leaves earlier commits intact.

## Working with images

| Task | Where to start |
| --- | --- |
| Review and improve existing illustrations | [Picasso](projekt-picasso.md) |
| Prepare a checkout or isolate a writable draft | [Workspace profiles](../../runbooks/card-asset-workspaces.md) |
| Change a face or illustration | [Production sources and retention](../card-asset-retention-2026-07-10.md) |
| Check display behaviour and performance | [Image performance requirements](card-image-performance-architecture-requirements.md) |
| Decide how to distribute a change | [Image management and package design](netgrid-asset-management.md) |
| Build, publish or recover a selection | [Packaging](../../runbooks/card-asset-packages.md), [publication](../../runbooks/card-asset-publication.md) and [recovery](../../runbooks/netgrid-asset-migration.md) |
