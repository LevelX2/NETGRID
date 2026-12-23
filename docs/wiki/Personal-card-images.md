# Personal card images

Prefer the artwork on the cards you own? You can play with your own scans of the original printings. NETGRID includes its own illustrations. Only import images you have permission to use.

## Language and devices

There is **one installed pack per set**, with no language selector for imports. The language is part of each scanned image. Changing the interface, card or tooltip language does not translate a scan or select another imported pack. To use different scans or another printed language, import a replacement pack for that set. Different sets can use different printed languages. If a pack contains mixed languages, each image keeps its own language.

The import is not limited to desktop computers. On a tablet or phone, download the complete ZIP pack, open NETGRID in the browser where you play and use **Choose ZIP** to select the downloaded file. A link can deliver the ZIP for download; pasting an image URL or linking a remote folder does not import it. **Choose folder** is available where the browser and operating system support folder selection.

The browser must support the local image processing and storage used by NETGRID, including Web Workers, OffscreenCanvas, WebP encoding and IndexedDB, and have enough available storage. Device type alone does not guarantee support. Keep the page open while importing and retain the ZIP as a backup.

## Prepare a pack

The browser accepts one complete **IMG07** pack per supported set. You can use packs for the Original Set, Proteus, Classic and Chrysalid Matrix. Other sets keep their NETGRID illustrations.

If you already have a prepared pack, keep the folder or ZIP file as a private backup. Loose scans need to be packaged first. Creating a pack uses the NETGRID development checkout on a computer; importing the finished ZIP does not require development tools on the receiving device.

### Folder and filenames

An Original Set pack has this layout (excerpt; the finished pack needs every printing in the set):

```text
my-originalset-pack/
  netgrid-card-image-pack.json
  mapping.csv
  images/
    onr_v1_001_afreet.jpg
    ...
```

Choose `my-originalset-pack/` when importing a folder. Inside a ZIP, `netgrid-card-image-pack.json`, `mapping.csv` and `images/` must be at the archive root, without the enclosing `my-originalset-pack/` folder. Include only the two metadata files and the indexed images, without a README, extra scans or hidden operating-system files.

The packaged filename is the exact **printingId**, followed by `.png`, `.jpg` or `.webp` according to the actual image format. Use the complete ID, including its number and name; a card title or collector number alone is insufficient. JPEG files in the finished pack use `.jpg`.

| Set              | Pack profile       | Example packaged image path                       |
| ---------------- | ------------------ | ------------------------------------------------- |
| Original Set     | `originalset`      | `images/onr_v1_001_afreet.jpg`                    |
| Proteus          | `proteus`          | `images/onr_proteus_001_ai-board-member.png`      |
| Classic          | `classic`          | `images/onr_classic_001_data-fort-remapping.webp` |
| Chrysalid Matrix | `chrysalid-matrix` | `images/chrysalid_matrix_cm-c001.jpg`             |

These are naming examples, not required image formats for those particular cards. The current generated template lists **all printingIds for the chosen set**, so there is no need to guess filenames or reconstruct the list from card titles.

### Generate the complete mapping template

Run this from a configured NETGRID development checkout, choosing one of the profiles above:

```powershell
corepack pnpm --filter @netgrid/card-images cli pack-template --profile originalset
```

Without a separate data root, the resulting file is `data/local-assets/card-image-packs/source/originalset/mapping.csv`. It already contains every printing of the set. Keep its catalog columns unchanged. For each row, set `aktiv` to `ja` and put the local scan path in `quelle`. Relative paths are resolved from the CSV location. Your source scans can have arbitrary filenames; the builder gives them the required printingId filenames in the finished pack.

For example, the generated Afreet row can reference a source scan at `scans/afreet-de.jpg`:

```csv
aktiv;printingId;setId;sammlernummer;seite;titel;quelle;sha256;randzuschnittPx
ja;onr_v1_001_afreet;originalset-v1;001;runner;Afreet;scans/afreet-de.jpg;;
```

This is one row for illustration, not a complete importable mapping. Use the full generated template for your installed catalog. `sha256` and `randzuschnittPx` may be left blank in this source template. An optional crop uses `left,top,right,bottom` pixel amounts after image orientation. All set rows must be enabled and point to real local PNG, JPEG or WebP files before building; URLs are not accepted by the pack builder.

### Build the folder or ZIP

With the template filled in, build a ZIP using the path to your mapping file:

```powershell
corepack pnpm --filter @netgrid/card-images cli pack-build --profile originalset --file C:\NETGRID-scans\mapping.csv --format zip
```

Without a separate data root, the ZIP is written to `data/local-assets/card-image-packs/build/netgrid-private-originalset-images.zip`. Omit `--format zip` to create the unpacked folder under `data/local-assets/card-image-packs/build/originalset/` instead. Transfer the resulting folder or ZIP unchanged to the device where you play.

The builder creates both metadata files and the correctly named images:

- `mapping.csv` binds every `printingId` to its packaged path in `quelle`, with `aktiv=ja` and the calculated `sha256`.
- `netgrid-card-image-pack.json` identifies the schema, importer version, profile, set, pack, creation time, card count and current catalog fingerprint. Its `entries` list binds every `printingId` to `relativePath`, `mediaType`, `bytes` and `sourceSha256`, plus `cropPixels` when used.

For Afreet, `quelle` and the manifest's `relativePath` both name `images/onr_v1_001_afreet.jpg` when the source is JPEG. The file, CSV and manifest must agree. Do not invent hashes or copy a fingerprint from another pack; let the builder calculate them. Renaming or editing files after building invalidates those bindings.

The pack must be complete for the selected set. ZIP files are limited to 512 MiB, individual images to 50 MiB, and uncompressed package contents to 1 GiB. Generated display images are limited to 512 MiB per set; the browser's available storage can impose a smaller limit. Scans must have plausible portrait card dimensions (at least 200 × 280 pixels after any crop).

The [technical preparation and maintenance guide in German](https://github.com/LevelX2/NETGRID/blob/main/docs/architecture/card-images/personal-card-image-import.md#paket-vorbereiten) covers installation paths, optional cropping and command-line validation.

## Import and check the result

1. Open NETGRID at the address where you play. Sign in if you use an account.
2. Go to **Options → Cards → Image packs in this browser**.
3. Select **Choose ZIP** or **Choose folder**. The pack must contain `netgrid-card-image-pack.json`, `mapping.csv` and the `images/` folder at its top level.
4. Check the set and card count, select **Import** and wait for **Pack saved**. Keep the page open during the import.
5. Set **Preferred image source** to **Personal imports and originals**. Open a familiar card from that set in the catalogue to check the result.

![Options on the Cards tab with Personal imports and originals selected and the Choose ZIP and Choose folder buttons visible](https://raw.githubusercontent.com/LevelX2/NETGRID/main/docs/screenshots/en-image-packs.jpg)

To switch back, choose **NETGRID** as the preferred source. You can leave the pack installed. An imported scan keeps its printed language even when you change the interface or card language. The game still uses the same rules.

## Where the images stay

The browser stores the images for this site, browser profile and account or guest. Other players see their own artwork. If you switch from your home network to a private server, import the pack again at the new address.

Keep the pack even if the browser grants persistent storage. Clearing site data can remove imported images. When replacing a pack, the browser checks the new one before replacing the old one.

[Image troubleshooting](FAQ-and-troubleshooting.md#where-did-my-scans-go) · [Contents](Home.md)
