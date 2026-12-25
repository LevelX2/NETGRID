import { readCardAssetWorkspace } from "./lib/card-asset-workspace.mjs";
// Wartungsfenster-166: prepare isolated CardSpec/illustration inputs, never render or activate.
import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const setId = "maintenance-window";
const text = (value) => JSON.stringify(value, null, 2) + "\n";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const pngSignature = "89504e470d0a1a0a";
const validSha = (hash) =>
  typeof hash === "string" && /^[a-f0-9]{64}$/.test(hash);
const fileIs = (file, ext) =>
  typeof file === "string" &&
  (ext === "png"
    ? /^[a-z0-9][a-z0-9_-]*\.png$/.test(file)
    : /^[a-z0-9][a-z0-9_-]*(?:\.prompt)?\.txt$/.test(file));
const titlesMatch = (a, b) => a?.de === b?.de && a?.en === b?.en;
const upperSlot = (value) => String(value).toUpperCase();
const byDefinition = (a, b) => a.cardId - b.cardId;

export const affectedSlots = Object.freeze(
  [
    "C16 C27 C32 C34 C70 C63 C76 C57 C31 C20 C67 R26 R24 R27 R45 R60 R63 R07 R34 R58 R67 R74 R75",
    "C47 C23 C62 R43 R59 R66 R77",
    "C06 C44 C22 C18 C48 C24 C36 R15 R44 R04 R14 R38 R19",
    "C19 C30 C37 C39 C50 C60 C73 R22 R37 C45 R36 R47 R42 R48 R62 R70",
    "R53 R17 R30",
  ]
    .join(" ")
    .split(" ")
    .concat(
      ["C", "R"].flatMap((side) =>
        Array.from({ length: 6 }, (_, index) => side + (index + 78)),
      ),
    )
    .map((suffix) => "MW-" + suffix)
    .sort(),
);
assert.equal(affectedSlots.length, 74);
assert.equal(new Set(affectedSlots).size, 74);

function uniqueBy(values, key, label) {
  const organized = new Map();
  for (const value of values) {
    const id = key(value);
    assert.ok(
      id && !organized.has(id),
      label + ": ungültig oder doppelt: " + id,
    );
    organized.set(id, value);
  }
  return organized;
}

export function selectSources({
  requested,
  printings,
  activeCards,
  art,
  replacementIds,
}) {
  const bySlot = uniqueBy(
    printings,
    (entry) => upperSlot(entry.collectorNumber),
    "CardSpec-Sammlernummer",
  );
  const activeByPrinting = uniqueBy(
    activeCards,
    (entry) => entry.printingId,
    "Aktiver Bilddruck",
  );
  const byAsset = uniqueBy(art, (entry) => entry.id, "Rohbild-ID");
  const requestedSet = new Set(requested);
  assert.equal(
    requestedSet.size,
    requested.length,
    "Doppelte Sammlernummer im Renderumfang",
  );
  for (const slot of Object.keys(replacementIds)) {
    assert.ok(
      requestedSet.has(slot),
      "Rohbildzuordnung außerhalb Renderumfang: " + slot,
    );
  }
  const picked = [];
  const unresolved = [];
  for (const slot of requested) {
    const printing = bySlot.get(slot);
    if (!printing) {
      unresolved.push(slot + ": registrierte CardSpec fehlt");
      continue;
    }
    const cardId = "card:" + slot.toLowerCase();
    const previous = activeByPrinting.get(printing.printingId);
    const directId = replacementIds[slot];
    const direct = directId ? byAsset.get(directId) : undefined;
    if (previous && previous.cardId !== printing.cardId) {
      unresolved.push(slot + ": aktive Druckbindung hat andere Karten-ID");
      continue;
    }
    const candidates = previous
      ? art.filter(
          (asset) =>
            (titlesMatch(asset.title, previous.title) ||
              (asset.cardId === cardId &&
                titlesMatch(previous.title, printing.title) &&
                validSha(previous.artworkSHA256) &&
                (!asset.printingId ||
                  asset.printingId === printing.printingId))) &&
            (previous.artworkSHA256
              ? asset.sha256 === previous.artworkSHA256
              : asset.artifactHash === previous.artifactHash),
        )
      : [];
    const source = directId
      ? direct
      : candidates.length === 1
        ? candidates[0]
        : undefined;
    if (!source) {
      unresolved.push(
        slot +
          (directId
            ? ": ausdrücklich zugeordnetes Rohbild fehlt: " + directId
            : ": keine eindeutige historische Rohbildbindung (" +
              candidates.length +
              ")"),
      );
      continue;
    }
    if (
      directId &&
      !(
        source.source === "card-spec" &&
        source.cardId === cardId &&
        source.printingId === printing.printingId &&
        titlesMatch(source.title, printing.title) &&
        source.sha256 === source.artifactHash
      )
    ) {
      unresolved.push(
        slot +
          ": explizites Rohbild passt nicht zu aktuellem Druck/Titel/Hash: " +
          directId,
      );
      continue;
    }
    if (
      !validSha(source.sha256) ||
      !fileIs(source.file, "png") ||
      !fileIs(source.promptFile, "txt")
    ) {
      unresolved.push(slot + ": ungültiger Originalpfad oder Bildnachweis");
      continue;
    }
    picked.push({
      ...printing,
      slot,
      cardIdForStudio: cardId,
      sourceMode: directId ? "new-version" : "historical-reuse",
      illustration: source,
      artSHA256: source.sha256,
      manifestAsset: {
        ...source,
        id: "mw166-" + slot.toLowerCase(),
        cardId,
        title: printing.title,
        source: "card-spec",
        printingId: printing.printingId,
        artifactHash: source.sha256,
      },
    });
  }
  return { picked: picked.sort(byDefinition), unresolved };
}

export function makeSnapshot(repository, selection) {
  return {
    sourceRepository: repository,
    setProject: {
      project: { setRevision: "maintenance-window-166-render-handoff-v1" },
      artifacts: selection.picked.map((entry) => ({
        source: "card-spec",
        printingId: entry.printingId,
        id: entry.manifestAsset.id,
        artifactId: entry.cardIdForStudio,
        hash: entry.artSHA256,
        content: {
          kind: "card",
          slotId: entry.slot.toLowerCase(),
          texts: {
            de: { title: entry.title.de },
            en: { title: entry.title.en },
          },
        },
      })),
    },
  };
}

export function verifyImpactFaces(receipt, manifest) {
  assert.equal(manifest.setId, setId);
  assert.equal(manifest.purpose, "normal-card-images");
  assert.equal(
    manifest.frames.sha256,
    receipt.frameSHA256,
    "Satzquellen vor dem Rendern geändert",
  );
  const faces = uniqueBy(
    manifest.records,
    (entry) => entry.cardId + "/" + entry.locale,
    "Gerenderte Druckfassung",
  );
  let expected = 0;
  for (const entry of receipt.picked) {
    for (const [locale, title] of Object.entries(entry.title)) {
      expected++;
      const face = faces.get(entry.cardIdForStudio + "/" + locale);
      assert.ok(
        face &&
          face.title === title &&
          face.artifactHash === entry.artSHA256 &&
          face.printedSpecSHA256 === entry.specSHA256 &&
          face.completeRules === true &&
          face.width === 756 &&
          face.height === 1056 &&
          validSha(face.sha256),
        "Keine vollständig gebundene Druckfassung für " +
          entry.slot +
          " / " +
          locale,
      );
      assert.ok(
        face.titlePlatformFonts?.length &&
          face.titlePlatformFonts.every((font) =>
            /^Impact\/(Impact|ImpactMT|Impact-Regular)$/iu.test(font),
          ),
        "Tatsächliche Impact-Glyphen nicht bestätigt: " +
          entry.slot +
          " / " +
          locale,
      );
    }
  }
  assert.equal(faces.size, expected, "Fremde Druckfassung im Renderlauf");
}

export function mergePublishedFaces({ receipt, previous, rendered }) {
  assert.equal(receipt.unresolved.length, 0, "Rohbildbindungen noch offen");
  for (const manifest of [previous, rendered]) {
    assert.equal(manifest.setId, setId);
    assert.equal(manifest.schemaVersion, "generated-set-card-images-v1");
    assert.equal(manifest.imageFormat, "full_card");
    assert.ok(validSha(manifest.frameSHA256), "Fehlender Satzquellenhash");
  }
  assert.equal(
    rendered.frameSHA256,
    receipt.frameSHA256,
    "Gerenderte Fassungen haben nicht die vorbereitete Satzquellenbindung",
  );
  const old = uniqueBy(
    previous.cards,
    (c) => c.cardId,
    "Bisherige Definition-ID",
  );
  const add = uniqueBy(
    rendered.cards,
    (c) => c.cardId,
    "Gerenderte Definition-ID",
  );
  assert.equal(
    add.size,
    receipt.picked.length,
    "Unvollständige Publikation der vorbereiteten Drucke",
  );
  for (const entry of receipt.picked) {
    const face = add.get(entry.cardId);
    assert.ok(
      face &&
        face.printingId === entry.printingId &&
        titlesMatch(face.title, entry.title) &&
        face.artworkSHA256 === entry.artSHA256,
      "Falsche Druckquelle bei " + entry.slot,
    );
    const locales = Object.keys(entry.title);
    for (const locale of locales) {
      const printed = face[locale];
      assert.ok(
        validSha(printed?.sha256) &&
          printed.file ===
            "generated-" +
              setId +
              "/" +
              face.printingId +
              "-" +
              locale +
              "-" +
              printed.sha256.slice(0, 16) +
              ".webp",
        "Ungebundene Vollkarte " + entry.slot + " / " + locale,
      );
    }
    if (old.has(entry.cardId)) {
      assert.equal(
        old.get(entry.cardId).printingId,
        entry.printingId,
        "Printing-ID geändert: " + entry.slot,
      );
      assert.deepEqual(
        Object.keys(old.get(entry.cardId).title).sort(),
        locales.sort(),
        "Sprachen geändert",
      );
    }
    old.set(entry.cardId, face);
  }
  assert.equal(
    old.size,
    receipt.totalPrintings,
    "Fertiger Kartensatz hat falsche Größe",
  );
  uniqueBy(
    [...old.values()],
    (entry) => entry.printingId,
    "Druck-ID im fertigen Bildsatz",
  );
  return {
    ...previous,
    frameSHA256: rendered.frameSHA256,
    cards: [...old.values()].sort(byDefinition),
  };
}

async function prepare(repository, output) {
  const imageBase = path.join(
    repository,
    "docs/ui-designsets/maintenance-window-studio/art",
  );
  const [activeBytes, originalBytes, replacementBytes, variantBytes] =
    await Promise.all([
      readFile(
        path.join(
          repository,
          "data/card-assets/maintenance-window/cards.images.json",
        ),
      ),
      readFile(path.join(imageBase, "manifest.json")),
      readFile(
        path.join(imageBase, "maintenance-window-166-image-choices.json"),
      ),
      readFile(path.join(imageBase, "type-variants/manifest.json")),
    ]);
  const active = JSON.parse(activeBytes);
  const original = JSON.parse(originalBytes);
  const choices = JSON.parse(replacementBytes);
  const variants = JSON.parse(variantBytes);
  assert.equal(active.setId, setId);
  assert.equal(original.schemaVersion, "netgrid.set-design-art-assets.v1");
  assert.equal(original.setId, setId);
  assert.equal(
    choices.schemaVersion,
    "netgrid.maintenance-window-166-image-choices.v1",
  );
  const expectedNewArt = affectedSlots.filter(
    (slot) =>
      Number(slot.slice(4)) >= 78 ||
      [
        "MW-C16",
        "MW-C36",
        "MW-C67",
        "MW-C70",
        "MW-C73",
        "MW-R26",
        "MW-R63",
        "MW-R74",
      ].includes(slot),
  );
  assert.deepEqual(
    Object.keys(choices.replacements).sort(),
    expectedNewArt,
    "Explizite Rohbildzuordnung für die zwölf neuen und acht betroffenen Bestandsmotive fehlt oder ist erweitert",
  );
  assert.equal(variants.setId, setId);
  const readModule = (file) =>
    import(pathToFileURL(path.join(repository, file)).href);
  const { GENERATED_CARD_SPEC_SOURCE_REFS } = await readModule(
    "packages/cards/src/generated/card-spec-import-index.ts",
  );
  const { readPrintedCardSpecBinding } = await readModule(
    "studio/app/src/reference-cards.ts",
  );
  const { normalCardImageImplementations, registeredSetPrintings } =
    await readModule("studio/app/src/normal-card-implementations.ts");
  const { readAuthoringCatalog, renderingSourcePaths } = await readModule(
    "studio/app/src/authoring-sources.ts",
  );
  const frameSHA256 = sha(
    JSON.stringify(
      await Promise.all(
        [
          ...renderingSourcePaths(readAuthoringCatalog(repository)),
          "scripts/lib/rip-title-font.mjs",
        ].map(async (source) => ({
          source,
          sha256: sha(await readFile(path.join(repository, source))),
        })),
      ),
    ),
  );
  const printingSources = registeredSetPrintings(repository, setId);
  const refs = uniqueBy(
    GENERATED_CARD_SPEC_SOURCE_REFS,
    (ref) => ref.cardDefinitionId,
    "Registrierter CardSpec-Pfad",
  );
  const printings = await Promise.all(
    printingSources.map(async (printing) => {
      const { sourcePath } = refs.get(printing.definitionId);
      const specBytes = await readFile(path.join(repository, sourcePath));
      const spec = readPrintedCardSpecBinding(
        specBytes.toString("utf8"),
        sourcePath,
        setId,
      );
      assert.equal(spec.cardDefinitionId, printing.definitionId);
      return {
        cardId: printing.definitionId,
        printingId: printing.printingId,
        collectorNumber: printing.collectorNumber,
        specPath: sourcePath,
        specSHA256: sha(specBytes),
        title: {
          de: spec.texts.de.title,
          en: spec.texts.en.title,
          ...(spec.texts.fr ? { fr: spec.texts.fr.title } : {}),
        },
      };
    }),
  );
  assert.equal(
    printings.length,
    166,
    "Noch nicht alle 166 CardSpecs registriert",
  );
  // The initial publication starts with 154 images. Once active, repeated
  // layout runs must bind the complete set, including all twelve additions.
  const expected =
    active.cards.length === printings.length
      ? printings
      : printings.filter((p) => Number(p.collectorNumber.slice(4)) < 78);
  const bindings = (cards) =>
    cards
      .map(({ cardId, printingId }) => [cardId, printingId])
      .sort(([a], [b]) => a - b);
  assert.deepEqual(
    bindings(active.cards),
    bindings(expected),
    "Aktive Druckbindungen stimmen nicht mit dem Setstand überein",
  );
  const selection = selectSources({
    requested: affectedSlots,
    printings,
    activeCards: active.cards,
    art: original.assets,
    replacementIds: choices.replacements,
  });
  assert.equal(
    selection.unresolved.length,
    0,
    "Offene Rohbildbindungen:\n" + selection.unresolved.join("\n"),
  );
  const changedFrames = variants.assets.filter((variant) =>
    selection.picked.some(
      (entry) =>
        variant.cardId === entry.illustration.cardId &&
        variant.artifactHash === entry.illustration.artifactHash,
    ),
  );
  assert.equal(
    changedFrames.length,
    0,
    "Ausgewählte Typvarianten müssen ausdrücklich neu gebunden werden",
  );
  const snapshot = makeSnapshot(repository, selection);
  const checked = normalCardImageImplementations(
    repository,
    snapshot.setProject.artifacts,
    setId,
  );
  assert.equal(checked.length, selection.picked.length);
  for (const binding of checked) {
    const expected = selection.picked.find(
      (entry) => entry.cardIdForStudio === binding.cardId,
    );
    assert.ok(
      expected &&
        binding.printingId === expected.printingId &&
        binding.specSHA256 === expected.specSHA256 &&
        binding.artifactHash === expected.artSHA256,
      "Registrierte Druckquelle stimmt nicht mit Auswahl überein: " +
        binding.cardId,
    );
  }
  for (const { illustration, slot } of selection.picked) {
    const bytes = await readFile(path.join(imageBase, illustration.file));
    assert.ok(
      bytes.length > 33 &&
        bytes.subarray(0, 8).toString("hex") === pngSignature &&
        bytes.subarray(12, 16).toString() === "IHDR" &&
        bytes.readUInt32BE(16) > 0 &&
        bytes.readUInt32BE(20) > 0 &&
        sha(bytes) === illustration.sha256,
      "Original-PNG beziehungsweise Prüfsumme falsch: " + slot,
    );
    assert.ok(
      (
        await readFile(path.join(imageBase, illustration.promptFile), "utf8")
      ).trim(),
      "Erzeugungsprompt leer: " + slot,
    );
  }
  // mkdir without recursive or overwrite: this output is wholly new and never is the app's active art.
  await mkdir(output);
  const artDir = path.join(output, "art");
  await mkdir(path.join(artDir, "type-variants"), { recursive: true });
  const selectedFiles = new Set(
    selection.picked.flatMap((entry) => [
      entry.illustration.file,
      entry.illustration.promptFile,
    ]),
  );
  for (const file of selectedFiles)
    await copyFile(path.join(imageBase, file), path.join(artDir, file));
  await writeFile(
    path.join(artDir, "manifest.json"),
    text({
      schemaVersion: original.schemaVersion,
      setId,
      assets: selection.picked.map((entry) => entry.manifestAsset),
    }),
  );
  await writeFile(
    path.join(artDir, "type-variants/manifest.json"),
    text({
      schemaVersion: variants.schemaVersion,
      setId,
      assets: [],
    }),
  );
  await writeFile(path.join(output, "snapshot.json"), text(snapshot));
  await writeFile(
    path.join(output, "render-receipt.json"),
    text({
      schemaVersion: "netgrid.maintenance-window-166-render-receipt.v1",
      totalPrintings: printings.length,
      frameSHA256,
      previousFrameSHA256: active.frameSHA256,
      previousManifestSHA256: sha(activeBytes),
      artManifestSHA256: sha(originalBytes),
      choicesSHA256: sha(replacementBytes),
      unresolved: selection.unresolved,
      picked: selection.picked.map(
        ({ illustration, manifestAsset, ...entry }) => ({
          ...entry,
          artFile: illustration.file,
          promptFile: illustration.promptFile,
        }),
      ),
    }),
  );
  console.log(
    "74 Druckquellen vorbereitet; aktiver Bildsatz unverändert: " + output,
  );
}

async function merge(prepareDirectory) {
  const read = async (basename) =>
    JSON.parse(await readFile(path.join(prepareDirectory, basename)));
  const snapshot = await read("snapshot.json");
  const receipt = await read("render-receipt.json");
  assert.equal(
    receipt.schemaVersion,
    "netgrid.maintenance-window-166-render-receipt.v1",
  );
  const baseBytes = await readFile(
    path.join(
      snapshot.sourceRepository,
      "data/card-assets/maintenance-window/cards.images.json",
    ),
  );
  assert.equal(
    sha(baseBytes),
    receipt.previousManifestSHA256,
    "Aktiver Ausgangsbildsatz hat sich seit der Vorbereitung geändert",
  );
  verifyImpactFaces(receipt, await read("faces/manifest.json"));
  const manifest = mergePublishedFaces({
    receipt,
    previous: JSON.parse(baseBytes),
    rendered: await read("published-74.json"),
  });
  const file = path.join(prepareDirectory, "proposed-166.images.json");
  await writeFile(file, text(manifest), { flag: "wx" });
  console.log(
    "Neues Manifest bereit zur lokalen Prüfung; nicht aktiviert: " + file,
  );
  console.log(
    "Satzquellen: 92 unveränderte Drucke behalten die Originalbindung " +
      receipt.previousFrameSHA256 +
      "; 74 neu gesetzte Drucke verwenden " +
      receipt.frameSHA256,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [mode, output, extra] = process.argv.slice(2);
  assert.ok(
    output && !extra && ["prepare", "merge"].includes(mode),
    "Aufruf: node --import tsx scripts/prepare-maintenance-window-166-render.mjs <prepare|merge> <neuer lokaler Arbeitsordner>",
  );
  const repository = fileURLToPath(new URL("../", import.meta.url));
  if (readCardAssetWorkspace({ root: repository }).mode !== "git")
    throw Error(
      "MW_166_HISTORICAL_HANDOFF_REQUIRES_GIT: use the current Studio draft workflow",
    );
  const destination = path.resolve(output);
  assert.ok(
    destination !== path.resolve(repository) &&
      !destination.startsWith(path.resolve(repository) + path.sep),
    "Arbeitsordner außerhalb des Repository wählen, damit der aktive Bildsatz nie überschrieben wird",
  );
  if (mode === "prepare") await prepare(repository, destination);
  else await merge(destination);
}
