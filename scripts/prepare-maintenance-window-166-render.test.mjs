import assert from "node:assert/strict";
import test from "node:test";
import {
  affectedSlots,
  makeSnapshot,
  mergePublishedFaces,
  selectSources,
  verifyImpactFaces,
} from "./prepare-maintenance-window-166-render.mjs";

const hash = (digit) => digit.repeat(64);
const fixture = () => {
  const titleOld = { de: "Alt", en: "Old" };
  const titleReused = { de: "Neu formuliert", en: "Reworded" };
  const titleNew = { de: "Elster", en: "Magpie" };
  const active = [
    {
      cardId: 7,
      printingId: "legacy_c16",
      title: titleOld,
      artifactHash: hash("a"),
    },
  ];
  const printings = [
    {
      cardId: 7,
      printingId: "legacy_c16",
      collectorNumber: "MW-C16",
      title: titleReused,
    },
    {
      cardId: 8,
      printingId: "maintenance_window_mw-r80",
      collectorNumber: "MW-R80",
      title: titleNew,
    },
  ];
  const art = [
    {
      id: "c16-original",
      cardId: "card:studio-original",
      title: titleOld,
      artifactHash: hash("a"),
      sha256: hash("b"),
      file: "c16-original.png",
      promptFile: "c16-original.prompt.txt",
    },
    {
      id: "magpie",
      cardId: "card:mw-r80",
      source: "card-spec",
      printingId: "maintenance_window_mw-r80",
      title: titleNew,
      artifactHash: hash("c"),
      sha256: hash("c"),
      file: "magpie.png",
      promptFile: "magpie.prompt.txt",
    },
  ];
  return {
    activeCards: active,
    printings,
    art,
    requested: ["MW-C16", "MW-R80"],
    replacementIds: { "MW-R80": "magpie" },
  };
};

test("Der Renderumfang enthält 62 Änderungen und genau zwölf neue Drucke", () => {
  // Reviewed slot list: implementation-report-166.md, Einzelübersicht der 74 betroffenen Kartendefinitionen.
  const changed = [
    "C06 C16 C18 C19 C20 C22 C23 C24 C27 C30 C31 C32 C34 C36 C37 C39 C44 C45 C47 C48 C50 C57 C60 C62 C63 C67 C70 C73 C76",
    "R04 R07 R14 R15 R17 R19 R22 R24 R26 R27 R30 R34 R36 R37 R38 R42 R43 R44 R45 R47 R48 R53 R58 R59 R60 R62 R63 R66 R67 R70 R74 R75 R77",
  ]
    .join(" ")
    .split(" ");
  const added = ["C", "R"].flatMap((side) =>
    Array.from({ length: 6 }, (_, index) => side + (78 + index)),
  );
  assert.deepEqual(
    [...affectedSlots].sort(),
    [...changed, ...added].map((slot) => "MW-" + slot).sort(),
  );
});

test("Altes Rohbild historisch verifizieren und als neuen CardSpec-Snapshot binden, ohne es umzuschreiben", () => {
  const input = fixture();
  const original = JSON.stringify(input);
  const selection = selectSources(input);
  assert.deepEqual(selection.unresolved, []);
  assert.equal(JSON.stringify(input), original);
  assert.equal(selection.picked[0].sourceMode, "historical-reuse");
  assert.equal(selection.picked[0].manifestAsset.title.de, "Neu formuliert");
  assert.equal(selection.picked[0].illustration.file, "c16-original.png");
  assert.equal(selection.picked[1].sourceMode, "new-version");
  const snapshot = makeSnapshot("/repo", selection);
  assert.equal(snapshot.setProject.artifacts[0].artifactId, "card:mw-c16");
  assert.equal(snapshot.setProject.artifacts[0].hash, hash("b"));
  assert.equal(
    snapshot.setProject.artifacts[1].printingId,
    "maintenance_window_mw-r80",
  );
  assert.deepEqual(snapshot.setProject.artifacts[1].content.texts.en, {
    title: "Magpie",
  });
});

test("Neusatz nach Umbenennung bindet das historische Motiv an Slot, Druck und Prüfsumme", () => {
  const input = fixture();
  const previous = input.activeCards[0];
  const original = input.art[0];
  previous.title = input.printings[0].title;
  previous.artworkSHA256 = original.sha256;
  original.cardId = "card:mw-c16";
  original.printingId = previous.printingId;
  assert.deepEqual(selectSources(input).unresolved, []);
  for (const change of [
    { cardId: "card:mw-c17" },
    { printingId: "another_printing" },
    { sha256: hash("f") },
  ]) {
    const invalid = structuredClone(input);
    Object.assign(invalid.art[0], change);
    assert.match(selectSources(invalid).unresolved[0], /MW-C16/);
  }
});

test("Rohbild fehlt, ist mehrdeutig oder explizit falsch: nicht still durch Ersatz ersetzen", () => {
  const input = fixture();
  input.art.push({ ...input.art[0], id: "second-old-byte-source" });
  input.art[1].title = { de: "Falsch", en: "Wrong" };
  assert.deepEqual(selectSources(input).unresolved, [
    "MW-C16: keine eindeutige historische Rohbildbindung (2)",
    "MW-R80: explizites Rohbild passt nicht zu aktuellem Druck/Titel/Hash: magpie",
  ]);
  assert.throws(
    () =>
      selectSources({
        ...input,
        replacementIds: { "MW-R75": "not-requested" },
      }),
    /außerhalb Renderumfang/,
  );
});

test("Keine Pfadnavigation in originalen Bild- oder Promptpfaden", () => {
  const input = fixture();
  input.art[0].file = "../c16.png";
  assert.ok(
    selectSources(input).unresolved.some((line) =>
      /ungültiger Originalpfad/.test(line),
    ),
  );
});

function faces() {
  const input = fixture();
  const selection = selectSources(input);
  const edition = (printing, locale) => {
    const sha256 = hash("d");
    return {
      file:
        "generated-maintenance-window/" +
        printing +
        "-" +
        locale +
        "-" +
        sha256.slice(0, 16) +
        ".webp",
      sha256,
    };
  };
  const created = selection.picked.map((entry) => ({
    cardId: entry.cardId,
    printingId: entry.printingId,
    title: entry.title,
    artworkSHA256: entry.artSHA256,
    de: edition(entry.printingId, "de"),
    en: edition(entry.printingId, "en"),
  }));
  const common = {
    schemaVersion: "generated-set-card-images-v1",
    imageFormat: "full_card",
    setId: "maintenance-window",
    frameSHA256: hash("a"),
  };
  const untouched = {
    cardId: 4,
    printingId: "unaffected",
    title: { de: "Gleich", en: "Same" },
    artifactHash: hash("a"),
  };
  return {
    receipt: { ...selection, totalPrintings: 3, frameSHA256: hash("c") },
    previous: { ...common, cards: [untouched, input.activeCards[0]] },
    rendered: { ...common, frameSHA256: hash("c"), cards: created },
  };
}

test("Vorschlagsmanifest ersetzt und ergänzt nur den bestätigten Umfang", () => {
  const input = faces();
  const old = JSON.stringify(input.previous);
  const merged = mergePublishedFaces(input);
  assert.deepEqual(
    merged.cards.map((entry) => entry.cardId),
    [4, 7, 8],
  );
  assert.deepEqual(merged.cards[0], input.previous.cards[0]);
  assert.deepEqual(merged.cards[1], input.rendered.cards[0]);
  assert.equal(merged.frameSHA256, hash("c"));
  assert.equal(JSON.stringify(input.previous), old);
});

test("Vollkartenvorschlag lehnt veraltetes Artwork, fehlende Fassungen und anderen Rahmen ab", () => {
  let input = faces();
  input.rendered.cards[0].artworkSHA256 = hash("0");
  assert.throws(() => mergePublishedFaces(input), /Falsche Druckquelle/);
  input = faces();
  delete input.rendered.cards[0].de;
  assert.throws(() => mergePublishedFaces(input), /Ungebundene Vollkarte/);
  input = faces();
  input.rendered.frameSHA256 = hash("b");
  assert.throws(
    () => mergePublishedFaces(input),
    /nicht die vorbereitete Satzquellenbindung/,
  );
});

test("Vorschlagsmanifest verlangt nachweislich native Impact-Glyphen für jede Druckfassung", () => {
  const { receipt } = faces();
  const proof = {
    setId: "maintenance-window",
    purpose: "normal-card-images",
    frames: { sha256: receipt.frameSHA256 },
    records: receipt.picked.flatMap((entry) =>
      Object.entries(entry.title).map(([locale, title]) => ({
        cardId: entry.cardIdForStudio,
        locale,
        title,
        artifactHash: entry.artSHA256,
        printedSpecSHA256: entry.specSHA256,
        completeRules: true,
        width: 756,
        height: 1056,
        sha256: hash("e"),
        titlePlatformFonts: ["Impact/Impact"],
      })),
    ),
  };
  assert.doesNotThrow(() => verifyImpactFaces(receipt, proof));
  proof.records[0].titlePlatformFonts = ["Liberation Sans/LiberationSans"];
  assert.throws(
    () => verifyImpactFaces(receipt, proof),
    /Impact-Glyphen nicht bestätigt/,
  );
});
