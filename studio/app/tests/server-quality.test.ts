import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { CardEditions } from "../src/card-editions.ts";
import { StudioStore } from "../src/store.ts";
import { StudioController } from "../src/controller.ts";
import { createStudioServer } from "../src/server.ts";
import { createStudioNetworkAccess } from "../src/network-access.ts";
import type { SourceBundle } from "../src/sources.ts";
import type { AgentAdapter } from "../src/adapter.ts";
import { artworkCatalog, externalCardEvidence } from "../src/art-assets.ts";
import type { ArtifactRevision } from "../src/set-project.ts";
import { normalImplementationFixture } from "./normal-card-implementation-fixture.ts";
import { cardPreviewFixture } from "./card-preview-fixture.ts";

const logicalPort = 4899;
const origin = `http://localhost:${logicalPort}`;
const repository = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

test("Ein fataler Controller meldet die Ursache über HTTP und liest beim Benachrichtigen keine defekte Datenbank", async (t) => {
  const { store, controller, request, session } = await fixture(t);
  const credentials = await session();
  controller.fatal = new Error("SQLite: out of memory");
  const read = t.mock.method(store, "executionState", () => {
    throw new Error("Defekte Datenbank erneut gelesen");
  });
  assert.doesNotThrow(() => controller.onChange());
  const response = await request("/api/state", { cookie: credentials.cookie });
  assert.equal(response.status, 503);
  assert.deepEqual(JSON.parse(response.text), {
    error: { code: "CONTROLLER_UNHEALTHY", message: "SQLite: out of memory" },
  });
  assert.equal(read.mock.callCount(), 0);
});
function evidenceFixture(sourceRepository: string) {
  const specPath =
    "packages/cards/src/specs/testset/http-card-evidence-fixture.card-spec.ts";
  const envelope = {
    schemaVersion: "netgrid.set-design-external-evidence.v2",
    records: [
      {
        cardId: "card:mw-c02",
        artifactRevisionId: randomUUID(),
        artifactHash:
          "911d8c67369d8565eaf9c1fdb3c1bd7f5589fe5e25f48af5b434975918df268f",
        content: {
          kind: "card",
          slotId: "mw-c02",
          side: "corp",
          cardType: "agenda",
          characteristics: {
            installCost: null,
            rezCost: null,
            playCost: null,
            trashCost: null,
            memoryCost: null,
            advancementRequirement: 4,
            agendaPoints: 2,
            strength: null,
            subtypes: [],
            unique: false,
          },
          texts: {
            de: {
              title: "Liquiditätsfreigabe",
              subtitle: null,
              rulesText:
                "Wenn du Liquiditätsfreigabe wertest, erhalte 3 Credits.",
            },
            en: {
              title: "Liquidity Release",
              subtitle: null,
              rulesText: "When you score Liquidity Release, gain 3 credits.",
            },
          },
          designNotes: "Explizite HTTP-Testfixture; keine echten Partien.",
        },
        implementation: {
          cardDefinitionId: 623,
          specPath,
          specSHA256: "",
          scope: "experimental_testset",
        },
        checks: [
          {
            kind: "engine",
            status: "pass",
            count: 2,
            command: "fixture-command",
          },
        ],
        games: {
          status: "completed",
          controlGames: 2,
          candidateGames: 2,
          regularResults: 4,
          replayPassed: 4,
          illegalActions: 0,
          sourceHash: "2".repeat(64),
          pairingIds: ["1", "2"],
          reportDirectory: "docs/Berichte/fixture",
        },
        limitations: [
          "Ausdrückliche Testfixture für das HTTP-Protokoll, kein echter Spielnachweis.",
        ],
      },
    ],
  };
  const record = envelope.records[0]!;
  const spec = {
    schemaVersion: "card-spec-v1",
    identity: {
      cardDefinitionId: "CARD_ID",
      title: record.content.texts.en.title,
      side: "corp",
      cardType: "agenda",
    },
    text: {
      schemaVersion: "canonical-card-text-v1",
      rulesText: record.content.texts.en.rulesText,
      localizations: {
        de: {
          title: record.content.texts.de.title,
          rulesText: record.content.texts.de.rulesText,
        },
      },
    },
    rules: {
      schemaVersion: "card-rules-v1",
      references: [
        {
          source: "project_ruling",
          reference: `studio:${record.cardId}:${record.artifactHash}`,
        },
      ],
    },
    engine: {
      schemaVersion: "card-mechanical-spec-v1",
      characteristics: {
        faction: "neutral_demo",
        subtypes: [],
        numeric: {
          installCost: null,
          memoryCost: null,
          rezCost: null,
          trashCost: null,
          advancementRequirement: 4,
          agendaPoints: 2,
        },
        playCost: null,
        strength: { kind: "not_applicable" },
      },
    },
    printings: [
      {
        schemaVersion: "printing-spec-v1",
        printingId: "testset_fixture_623",
        setId: "testset",
        collectorNumber: "T-623",
      },
    ],
    publication: { schemaVersion: "card-publication-v1", status: "active" },
  };
  const body = `import {cardDefinitionId} from "../.."; export const cardSpec=${JSON.stringify(spec).replace('"CARD_ID"', "cardDefinitionId(623)")};`;
  const file = path.join(sourceRepository, specPath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
  record.implementation.specSHA256 = createHash("sha256")
    .update(body)
    .digest("hex");
  return envelope;
}
function evidenceRevision(
  record: ReturnType<typeof evidenceFixture>["records"][number],
): ArtifactRevision {
  return {
    id: record.artifactRevisionId,
    artifactId: record.cardId,
    hash: record.artifactHash,
    content: record.content,
  } as unknown as ArtifactRevision;
}
async function fixture(
  t: TestContext,
  options: Parameters<typeof createStudioServer>[3] = {},
) {
  const temporary = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-http-quality-"),
  );
  const bundle: SourceBundle = {
    cards: [],
    framework: "Fixture",
    setBrief: {
      title: "Maintenance Window",
      body: "Gebundener Setbrief für den HTTP-Test.",
      hash: "http-brief-1",
      sourcePath: "docs/set-design/sets/maintenance-window/brief.md",
    },
    titles: [],
    authoringSources: [],
    manifest: [],
    repository: temporary,
  };
  const store = new StudioStore(
    path.join(temporary, "studio.sqlite"),
    bundle,
    [],
  );
  const adapter: AgentAdapter = {
    async execute() {
      throw new Error("In diesen HTTP-Tests dürfen keine Agenten starten.");
    },
  };
  const controller = new StudioController(store, adapter, repository);
  const evidenceFile = path.join(temporary, "evidence.json");
  const evidence = evidenceFixture(temporary);
  writeFileSync(evidenceFile, JSON.stringify(evidence));
  const originalLookup = store.projects.getArtifactRevision.bind(
    store.projects,
  );
  const revisionLookup = t.mock.method(
    store.projects,
    "getArtifactRevision",
    (id: string) => {
      const record = evidence.records.find(
        (entry) => entry.artifactRevisionId === id,
      );
      return record ? evidenceRevision(record) : originalLookup(id);
    },
  );
  const server = createStudioServer(
    controller,
    path.join(repository, "studio/app/web"),
    logicalPort,
    { evidenceFile, ...options },
  );
  await new Promise<void>((resolve) =>
    server.server.listen(0, "127.0.0.1", resolve),
  );
  const actualPort = (server.server.address() as AddressInfo).port;
  t.after(async () => {
    server.closeClients();
    await new Promise<void>((resolve, reject) =>
      server.server.close((error) => (error ? reject(error) : resolve())),
    );
    if (!store.closed) store.close();
    const resolved = path.resolve(temporary);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    rmSync(resolved, { recursive: true });
  });
  async function request(
    url: string,
    headers: Record<string, string> = {},
    chunks: Buffer[] = [],
    method = "GET",
  ) {
    return await new Promise<{
      status: number;
      headers: http.IncomingHttpHeaders;
      text: string;
      binary: Buffer;
    }>((resolve, reject) => {
      const req = http.request(
        {
          hostname: "127.0.0.1",
          port: actualPort,
          path: url,
          method,
          headers: { host: `localhost:${logicalPort}`, ...headers },
        },
        (response) => {
          const buffers: Buffer[] = [];
          response.on("data", (chunk) => buffers.push(chunk));
          response.on("end", () =>
            resolve({
              status: response.statusCode!,
              headers: response.headers,
              text: Buffer.concat(buffers).toString("utf8"),
              binary: Buffer.concat(buffers),
            }),
          );
        },
      );
      req.on("error", reject);
      void (async () => {
        for (const chunk of chunks) {
          req.write(chunk);
          await new Promise((resolve) => setTimeout(resolve, 3));
        }
        req.end();
      })().catch(reject);
    });
  }
  async function session() {
    const response = await request("/api/session");
    assert.equal(response.status, 200);
    return {
      token: (JSON.parse(response.text) as { csrfToken: string }).csrfToken,
      cookie: response.headers["set-cookie"]![0]!.split(";")[0]!,
      headers: response.headers,
    };
  }
  return {
    store,
    controller,
    request,
    session,
    revisionLookup,
    sourceRepository: temporary,
  };
}

test("Deutsche Prüfkarten binden Bild und Druck an die gespeicherte Fassung", async (t) => {
  const f = await fixture(t);
  const { cookie } = await f.session();
  f.store.editions = new CardEditions(repository);
  const edition = f.store.catalog("main");
  f.store.saveEdition(edition);
  const url = "/api/review-card/" + edition.digest + "/";
  for (const number of ["MW-R24", "097", "C015"]) {
    const card = edition.cards.find((c) => c.number === number)!;
    const reply = await f.request(url + card.definitionId + ".webp", {
      cookie,
    });
    assert.equal(reply.status, 200, number);
    assert.equal(reply.headers["content-type"], "image/webp");
    assert.equal(reply.binary.toString("ascii", 8, 12), "WEBP");
    assert.throws(
      () =>
        f.store.editions!.germanCardImage(
          {
            ...edition,
            cards: [{ ...card, facts: { ...card.facts, printingId: "other" } }],
          },
          card.definitionId!,
        ),
      { code: "REVIEW_IMAGE_UNAVAILABLE" },
    );
    assert.throws(
      () =>
        f.store.editions!.germanCardImage(
          { ...edition, cards: [{ ...card, origin: "draft" }] },
          card.definitionId!,
        ),
      { code: "REVIEW_IMAGE_UNAVAILABLE" },
    );
  }
  assert.equal(
    (await f.request(url + "99999999.webp", { cookie })).status,
    404,
  );
  assert.equal(
    (await f.request(url + "681.webp?file=other", { cookie })).status,
    400,
  );
  assert.equal(
    (await f.request("/api/review-card/main/681.webp", { cookie })).status,
    400,
  );
});

test("Kartenbezüge laden nur die nummerierten und per ID genannten Karten der gespeicherten Fassung", async (t) => {
  const f = await fixture(t);
  const { cookie } = await f.session();
  const digest = "a".repeat(64);
  const cards = [
    { number: "MW-C16", id: "card:mw-c16" },
    { number: "C015", id: "card:definition-19" },
    { number: "MW-C160", id: "card:mw-c160" },
  ];
  t.mock.method(f.store, "catalog", (mode: string) => {
    assert.equal(mode, digest);
    return { digest, cards, sets: [] };
  });
  const reply = await f.request(
    "/api/catalog?mode=" +
      digest +
      "&references=MW-C16%2Ccard%3Adefinition-19%2Ccard%3Amw-c16",
    { cookie },
  );
  assert.equal(reply.status, 200);
  assert.deepEqual(JSON.parse(reply.text), {
    digest,
    cards: cards.slice(0, 2),
  });
});

test("Steuerungsbefehle und Änderungssignale laden keine vollständige Studioansicht", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  t.mock.method(f.store, "snapshot", () => {
    throw new Error("Unneeded full studio projection");
  });
  assert.doesNotThrow(() => f.controller.onChange());
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [
      Buffer.from(
        JSON.stringify({
          command: "create_run",
          idempotencyKey: randomUUID(),
          expectedRevision: f.store.executionState().revision,
          payload: {
            name: "Responsive control",
            limits: {
              concurrency: 1,
              maxTasks: 8,
              maxMinutes: 10,
              tokenBudget: null,
            },
          },
        }),
      ),
    ],
    "POST",
  );
  assert.equal(response.status, 200);
  assert.equal(f.store.executionState().run?.name, "Responsive control");
});

async function artFixture(t: TestContext) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "netgrid-studio-art-"));
  function chunk(kind: string, data: Buffer) {
    const bytes = Buffer.alloc(data.length + 12);
    bytes.writeUInt32BE(data.length);
    bytes.write(kind, 4, "ascii");
    data.copy(bytes, 8);
    bytes.writeUInt32BE(
      crc32(bytes.subarray(4, data.length + 8)),
      data.length + 8,
    );
    return bytes;
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0);
  header.writeUInt32BE(1, 4);
  header[8] = 8;
  header[9] = 6;
  const bytes = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from([0, 255, 255, 255, 255]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  const asset = {
    id: "mw-c02-fixture-v1",
    cardId: "card:mw-c02",
    title: { de: "Liquiditätsfreigabe", en: "Liquidity Release" },
    artifactHash: "1".repeat(64),
    status: "draft",
    file: "fixture.png",
    sha256: createHash("sha256").update(bytes).digest("hex"),
    promptFile: "fixture.prompt.txt",
    brief: "Gebundener Motivbrief der Testkarte.",
  };
  const manifest = {
    schemaVersion: "netgrid.set-design-art-assets.v1",
    setId: "maintenance-window",
    assets: [asset],
  };
  const writeManifest = () =>
    writeFileSync(
      path.join(directory, "manifest.json"),
      JSON.stringify(manifest),
    );
  writeManifest();
  writeFileSync(path.join(directory, asset.file), bytes);
  writeFileSync(path.join(directory, asset.promptFile), "Eigener Testprompt.");
  const f = await fixture(t, { artDirectory: directory });
  t.after(() => {
    assert.equal(
      path.dirname(path.resolve(directory)),
      path.resolve(os.tmpdir()),
    );
    rmSync(directory, { recursive: true });
  });
  return { ...f, directory, asset, manifest, writeManifest, bytes };
}

test("Studio-Bildliste verwendet den gewählten Quellcheckout statt der Bilder des Werkzeugcheckouts", async (t) => {
  const image = await artFixture(t);
  const f = await fixture(t);
  const directory = path.join(
    f.sourceRepository,
    "docs/ui-designsets/maintenance-window-studio/art",
  );
  mkdirSync(directory, { recursive: true });
  writeFileSync(
    path.join(directory, "manifest.json"),
    JSON.stringify(image.manifest),
  );
  writeFileSync(path.join(directory, image.asset.file), image.bytes);
  writeFileSync(
    path.join(directory, image.asset.promptFile),
    "Aktuelles eigenes Motiv aus dem Quellcheckout.",
  );
  const session = await f.session();
  const response = await f.request("/api/artworks", { cookie: session.cookie });
  assert.equal(response.status, 200);
  const catalog = JSON.parse(response.text);
  assert.deepEqual(
    catalog.assets.map((asset: { id: string }) => asset.id),
    [image.asset.id],
  );
});

for (const additional of [false, true])
  test(`vollständige Kartenproben sind an Sprache, Hash und Sitzung gebunden; Zusatzkarte=${additional}`, async (t) => {
    const previews = cardPreviewFixture(t);
    if (additional) {
      const slot = `${randomUUID()}-idea-${randomUUID()}`;
      for (const record of previews.manifest.records) {
        record.id = `${slot}-${record.locale}`;
        record.cardId = `card:${slot}`;
        record.file = `${record.id}-${record.artifactHash.slice(0, 12)}.png`;
        writeFileSync(
          path.join(previews.directory, record.file),
          previews.bytes,
        );
      }
      previews.writeManifest();
    }
    const f = await fixture(t, { cardPreviewDirectory: previews.directory });
    assert.equal((await f.request("/api/card-previews")).status, 401);
    const { cookie } = await f.session();
    const headers = { cookie };
    const response = await f.request("/api/card-previews", headers);
    assert.equal(response.status, 200, response.text);
    const result = JSON.parse(response.text);
    assert.equal(result.records.length, 2);
    const image = await f.request(result.records[0].imageUrl, headers);
    assert.equal(image.status, 200, image.text);
    assert.deepEqual(image.binary, previews.bytes);
    const head = await f.request(
      result.records[1].imageUrl,
      headers,
      [],
      "HEAD",
    );
    assert.equal(head.status, 200);
    assert.equal(head.binary.length, 0);
    assert.equal(Number(head.headers["content-length"]), previews.bytes.length);
    assert.equal(
      (await f.request("/api/card-previews?directory=outside", headers)).status,
      400,
    );
    assert.equal(
      (
        await f.request(
          `/api/card-previews/${previews.manifest.records[0]!.id}/${"0".repeat(64)}.png`,
          headers,
        )
      ).status,
      409,
    );
  });

test("ICE-Hochkantvarianten ergänzen das bestehende Bildmanifest im Kartenkontext", async (t) => {
  const f = await artFixture(t),
    variants = path.join(f.directory, "type-variants");
  mkdirSync(variants);
  const asset = { ...f.asset, id: "mw-c02-portrait-v1" };
  writeFileSync(
    path.join(variants, "manifest.json"),
    JSON.stringify({ ...f.manifest, assets: [asset] }),
  );
  writeFileSync(path.join(variants, asset.file), f.bytes);
  writeFileSync(
    path.join(variants, asset.promptFile),
    "Eigene Hochkantvariante.",
  );
  const { cookie } = await f.session(),
    headers = { cookie },
    response = await f.request("/api/artworks", headers);
  assert.equal(response.status, 200, response.text);
  const assets = JSON.parse(response.text).assets;
  assert.equal(assets.length, 2);
  assert.deepEqual(
    (await f.request(assets[1].imageUrl, headers)).binary,
    f.bytes,
  );
});

test("Bildplatzierung bleibt an die Illustration gebunden und weist ungültige Angaben ab", async (t) => {
  const f = await artFixture(t);
  assert.equal(
    artworkCatalog(f.directory).assets[0]!.framePlacement,
    undefined,
  );
  const placement = { topInset: 76, fit: "xMidYMin slice" };
  Object.assign(f.asset, { framePlacement: placement });
  f.writeManifest();
  assert.deepEqual(
    artworkCatalog(f.directory).assets[0]!.framePlacement,
    placement,
  );
  for (const invalid of [
    null,
    { topInset: -1, fit: "xMidYMin slice" },
    { topInset: 528, fit: "xMidYMin slice" },
    { topInset: 76.5, fit: "xMidYMin slice" },
    { topInset: 76, fit: "unknown" },
    { topInset: 76, fit: "xMidYMin slice", extra: true },
  ]) {
    Object.assign(f.asset, { framePlacement: invalid });
    f.writeManifest();
    assert.throws(() => artworkCatalog(f.directory), {
      code: "ART_MANIFEST_INVALID",
    });
  }
});

test("Aktuelle Bildentwürfe decken die ursprünglichen 60 Setplätze ab", () => {
  const catalog = artworkCatalog(
    path.join(repository, "docs/ui-designsets/maintenance-window-studio/art"),
  );
  const cardIds = new Set(catalog.assets.map((asset) => asset.cardId));
  for (const side of ["c", "r"])
    for (let slot = 1; slot <= 30; slot++)
      assert.ok(cardIds.has(`card:mw-${side}${String(slot).padStart(2, "0")}`));
  assert.ok(
    catalog.assets.every(
      (asset) =>
        asset.status === "draft" && asset.imageUrl.includes(asset.sha256),
    ),
  );
});

test("Ein wiederverwendetes Motiv bleibt für beide Kartenfassungen getrennt abrufbar", async (t) => {
  const f = await artFixture(t);
  const reuse = {
    ...f.asset,
    id: "mw-c02-fixture-v2",
    artifactHash: "2".repeat(64),
  };
  f.manifest.assets.push(reuse);
  f.writeManifest();
  const { assets } = artworkCatalog(f.directory);
  assert.equal(assets.length, 2);
  for (const version of [f.asset, reuse]) {
    const entry = assets.find(
      (asset) => asset.artifactHash === version.artifactHash,
    );
    assert.ok(entry);
    assert.equal(entry.cardId, version.cardId);
    assert.equal(entry.sha256, version.sha256);
    assert.equal(
      entry.imageUrl,
      "/api/artworks/" + version.id + "/" + version.sha256 + ".png",
    );
  }
});

test("Bildliste und hashgebundenes PNG verlangen eine Sitzung und liefern nur Manifestdateien", async (t) => {
  const f = await artFixture(t);
  assert.equal((await f.request("/api/artworks")).status, 401);
  const address = `/api/artworks/${f.asset.id}/${f.asset.sha256}.png`;
  assert.equal((await f.request(address)).status, 401);
  const session = await f.session();
  const headers = { cookie: session.cookie };
  const listing = await f.request("/api/artworks", headers);
  assert.equal(listing.status, 200);
  assert.equal(JSON.parse(listing.text).assets[0].imageUrl, address);
  assert.equal(JSON.parse(listing.text).assets[0].file, undefined);
  const image = await f.request(address, headers);
  assert.equal(image.status, 200);
  assert.equal(image.headers["content-type"], "image/png");
  assert.equal(image.headers["x-content-type-options"], "nosniff");
  assert.equal(
    image.headers["cache-control"],
    "private, max-age=31536000, immutable",
  );
  assert.deepEqual(image.binary, f.bytes);
  assert.equal(
    (await f.request(address, headers, [], "HEAD")).binary.length,
    0,
  );
  assert.equal(
    (await f.request(`/api/artworks/missing/${f.asset.sha256}.png`, headers))
      .status,
    404,
  );
  assert.equal(
    (
      await f.request(
        `/api/artworks/${f.asset.id}/${"0".repeat(64)}.png`,
        headers,
      )
    ).status,
    409,
  );
  assert.equal(
    (await f.request(address + "?file=../../secrets", headers)).status,
    400,
  );
  assert.ok(
    (await f.request("/api/artworks/%2e%2e%2fmanifest.json", headers)).status >=
      400,
  );
  assert.equal(
    (
      await f.request("/api/artworks", {
        ...headers,
        origin: "https://foreign.example",
      })
    ).status,
    403,
  );
});

test("Traversal, doppelte IDs, falsche Titelhüllen und stiller Endauswahlstatus werden im Manifest abgewiesen", async (t) => {
  const f = await artFixture(t);
  const session = await f.session();
  const original = structuredClone(f.manifest);
  for (const mutate of [
    () => {
      f.asset.file = "../fixture.png";
    },
    () => {
      f.asset.promptFile = "..\\fixture.prompt.txt";
    },
    () => {
      f.asset.artifactHash = "short";
    },
    () => {
      Object.assign(f.asset, { title: "ungebundener Titel" });
    },
    () => {
      f.asset.status = "selected";
    },
    () => {
      f.manifest.assets.push(structuredClone(f.asset));
    },
  ]) {
    Object.assign(f.asset, structuredClone(original.assets[0]));
    f.manifest.assets = [f.asset];
    mutate();
    f.writeManifest();
    const response = await f.request("/api/artworks", {
      cookie: session.cookie,
    });
    assert.equal(response.status, 422);
    assert.equal(JSON.parse(response.text).error.code, "ART_MANIFEST_INVALID");
  }
});

test("Veränderte Bytes, kaputte PNG-Struktur und fehlende Prompts scheitern sichtbar ohne Ersatzbild", async (t) => {
  const f = await artFixture(t);
  const session = await f.session();
  const headers = { cookie: session.cookie };
  assert.equal((await f.request("/api/artworks", headers)).status, 200);
  assert.equal((await f.request("/api/artworks", headers)).status, 200);
  const changed = Buffer.from(f.bytes);
  changed[changed.length - 1] = changed.at(-1)! ^ 1;
  writeFileSync(path.join(f.directory, f.asset.file), changed);
  let response = await f.request("/api/artworks", headers);
  assert.equal(response.status, 409);
  assert.equal(JSON.parse(response.text).error.code, "ART_HASH_MISMATCH");
  f.asset.sha256 = createHash("sha256").update(changed).digest("hex");
  f.writeManifest();
  response = await f.request("/api/artworks", headers);
  assert.equal(response.status, 422);
  assert.equal(JSON.parse(response.text).error.code, "ART_PNG_INVALID");
  writeFileSync(path.join(f.directory, f.asset.file), f.bytes);
  f.asset.sha256 = createHash("sha256").update(f.bytes).digest("hex");
  f.writeManifest();
  rmSync(path.join(f.directory, f.asset.promptFile));
  response = await f.request("/api/artworks", headers);
  assert.equal(response.status, 503);
  assert.equal(JSON.parse(response.text).error.code, "ART_FILE_UNAVAILABLE");
});

test("Externe Kartennachweise sind sitzungsgebunden und besitzen keine freie Dateiauswahl", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.request("/api/card-evidence")).status, 401);
  const session = await f.session();
  const response = await f.request("/api/card-evidence", {
    cookie: session.cookie,
  });
  assert.equal(response.status, 200);
  const record = JSON.parse(response.text).records[0];
  assert.equal(record.cardId, "card:mw-c02");
  assert.equal(record.implementation.scope, "experimental_testset");
  assert.equal(record.games.candidateGames, 2);
  assert.equal(
    (
      await f.request("/api/card-evidence?file=../../private", {
        cookie: session.cookie,
      })
    ).status,
    400,
  );
  const directory = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-evidence-"),
  );
  t.after(() => {
    assert.equal(
      path.dirname(path.resolve(directory)),
      path.resolve(os.tmpdir()),
    );
    rmSync(directory, { recursive: true });
  });
  const file = path.join(directory, "evidence.json");
  const envelope = JSON.parse(response.text);
  for (const mutate of [
    (r: typeof record) => {
      r.cardId = "card:mw-c04";
    },
    (r: typeof record) => {
      r.implementation.specPath = "../../private.ts";
    },
    (r: typeof record) => {
      r.implementation.specSHA256 = "0".repeat(64);
    },
    (r: typeof record) => {
      r.unexpected = true;
    },
    (r: typeof record) => {
      r.content.texts.de.rulesText = "Abweichender Inhalt unter altem Hash.";
    },
  ]) {
    const copy = structuredClone(envelope);
    mutate(copy.records[0]);
    writeFileSync(file, JSON.stringify(copy));
    assert.throws(
      () =>
        externalCardEvidence(file, f.sourceRepository, () =>
          evidenceRevision(envelope.records[0]),
        ),
      { code: "CARD_EVIDENCE_INVALID" },
    );
  }
  f.revisionLookup.mock.mockImplementation(() => {
    throw new Error("Benötigte Originalrevision fehlt.");
  });
  const missing = await f.request("/api/card-evidence", {
    cookie: session.cookie,
  });
  assert.equal(missing.status, 422);
  assert.equal(JSON.parse(missing.text).error.code, "CARD_EVIDENCE_INVALID");
});

test("Normale Kartenregistrierung folgt dem aktuellen Projektquellcheckout statt dem Studio-Codecheckout", async (t) => {
  const f = await fixture(t),
    normal = normalImplementationFixture(t);
  const revision = f.store.executionState().revision;
  f.store.bundle.repository = normal.repository;
  t.mock.method(f.store, "snapshot", () => {
    throw new Error(
      "Der Kartenpool benötigt keinen vollständigen Arbeitsstand.",
    );
  });
  t.mock.method(
    f.store.projects,
    "catalog",
    () =>
      [
        {
          project: {
            id: "normal-http-fixture",
            title: { de: "HTTP-Fixture", en: "HTTP fixture" },
          },
          artifacts: [
            normal.revision,
            {
              id: "http-skeleton",
              artifactId: "set-skeleton",
              content: {
                kind: "set_skeleton",
                slots: [
                  {
                    id: "mw-r17",
                    state: "active",
                    side: "runner",
                    cardType: "resource",
                  },
                ],
              },
            },
          ],
        },
      ] as unknown as ReturnType<typeof f.store.projects.catalog>,
  );
  assert.equal((await f.request("/api/card-implementations")).status, 401);
  const session = await f.session(),
    headers = { cookie: session.cookie };
  const first = await f.request("/api/card-implementations", headers);
  assert.equal(first.status, 200);
  assert.equal(first.headers["cache-control"], "no-store");
  const record = JSON.parse(first.text).records[0];
  assert.equal(
    JSON.parse(first.text).schemaVersion,
    "netgrid.set-design-normal-implementations.v2",
  );
  assert.equal(
    JSON.parse(first.text).sets[0].project.id,
    "normal-http-fixture",
  );
  assert.equal(record.cardDefinitionId, 625);
  assert.equal(record.matchesPrintedDraft, true);
  assert.equal(Object.hasOwn(record, "games"), false);
  assert.equal(Object.hasOwn(record, "checks"), false);
  writeFileSync(normal.index, normal.indexText([]));
  const second = await f.request("/api/card-implementations", headers);
  assert.equal(second.status, 200);
  assert.deepEqual(JSON.parse(second.text).records, []);
  assert.equal(f.store.executionState().revision, revision);
  assert.equal(
    (await f.request("/api/card-implementations?repository=private", headers))
      .status,
    400,
  );
});

test("Vorschlagsreadmodel liefert echte gespeicherte Hashes und verweigert Autoren- oder Zieldrift", async (t) => {
  const f = await fixture(t);
  const packet = {
    taskId: randomUUID(),
    roleId: "designer-systems",
    inputHash: "3".repeat(64),
    sessionId: randomUUID(),
  };
  const revision = {
    id: randomUUID(),
    projectId: randomUUID(),
    artifactId: "card:mw-c02",
    hash: "4".repeat(64),
    baseSetRevision: 2,
    author: {
      taskId: packet.taskId,
      roleId: packet.roleId,
      inputHash: packet.inputHash,
      sessionId: packet.sessionId,
    },
    content: evidenceFixture(f.sourceRepository).records[0]!.content,
  };
  const runId = randomUUID();
  const snapshot = f.store.snapshot();
  snapshot.setProject = {
    project: { id: revision.projectId, setRevision: revision.baseSetRevision },
    runId,
    artifacts: [
      {
        content: {
          kind: "set_skeleton",
          slots: [{ id: revision.content.slotId, state: "active" }],
        },
      },
    ],
  } as unknown as NonNullable<typeof snapshot.setProject>;
  snapshot.tasks = [
    {
      id: packet.taskId,
      runId,
      roleId: packet.roleId,
      status: "submitted",
      inputHash: packet.inputHash,
      sessionId: packet.sessionId,
      workflow: {
        projectId: revision.projectId,
        kind: "design",
        proposedRevisionIds: [revision.id],
        targetIds: [revision.artifactId],
      },
    },
  ] as unknown as typeof snapshot.tasks;
  t.mock.method(f.store, "snapshot", () => snapshot);
  t.mock.method(f.store, "projectCardReviews", () => []);
  f.revisionLookup.mock.mockImplementation(
    () => revision as unknown as ArtifactRevision,
  );
  const session = await f.session();
  const headers = { cookie: session.cookie };
  let response = await f.request("/api/card-proposals", headers);
  assert.equal(response.status, 200);
  assert.equal(
    JSON.parse(response.text).proposals[0].revision.hash,
    revision.hash,
  );
  assert.match(
    JSON.parse(response.text).slotHashes[revision.artifactId],
    /^[0-9a-f]{64}$/,
  );
  revision.author.inputHash = "0".repeat(64);
  response = await f.request("/api/card-proposals", headers);
  assert.equal(response.status, 422);
  assert.equal(
    JSON.parse(response.text).error.code,
    "PROPOSAL_EVIDENCE_INVALID",
  );
  revision.author.inputHash = packet.inputHash;
  snapshot.tasks[0]!.workflow!.targetIds = ["card:mw-c04"];
  assert.equal((await f.request("/api/card-proposals", headers)).status, 422);
});

test("Die lokale Sitzung und statische Oberfläche besitzen die benötigten Browsergrenzen", async (t) => {
  const f = await fixture(t);
  const page = await f.request("/");
  assert.equal(page.status, 200);
  assert.match(
    String(page.headers["content-security-policy"]),
    /frame-ancestors 'none'/,
  );
  assert.equal(page.headers["cache-control"], "no-store");
  const session = await f.session();
  assert.match(session.token, /^[0-9a-f]{64}$/);
  assert.match(session.headers["set-cookie"]![0]!, /HttpOnly; SameSite=Strict/);
  assert.equal((await f.request("/api/state")).status, 401);
  assert.equal(
    (await f.request("/api/state", { cookie: session.cookie })).status,
    200,
  );
});

test("Laufakten sind ausschließlich lesend und sitzungsgebunden mit eindeutiger Laufkennung erreichbar", async (t) => {
  const f = await fixture(t);
  f.store.command({
    command: "create_run",
    idempotencyKey: randomUUID(),
    expectedRevision: f.store.snapshot().revision,
    payload: {
      name: "Gebundene Laufakte",
      limits: {
        concurrency: 1,
        maxTasks: 8,
        maxMinutes: 10,
        tokenBudget: null,
      },
    },
  });
  const run = f.store.snapshot().run!;
  assert.equal((await f.request(`/api/runs/${run.id}`)).status, 401);
  const session = await f.session();
  const response = await f.request(`/api/runs/${run.id}`, {
    cookie: session.cookie,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.text), {
    usageCoverage: {
      complete: true,
      activeTasks: 0,
      unmeasuredAttempts: 0,
      partialAttempts: 0,
    },
    run,
    tasks: [],
    setBrief: null,
  });
  assert.equal(
    (await f.request("/api/runs/bad-id", { cookie: session.cookie })).status,
    400,
  );
  assert.equal(
    (await f.request(`/api/runs/${randomUUID()}`, { cookie: session.cookie }))
      .status,
    404,
  );
  assert.equal(
    (
      await f.request(
        `/api/runs/${run.id}`,
        { cookie: session.cookie },
        [],
        "POST",
      )
    ).status,
    404,
  );
});

test("Fremde Origins, Hostnamen und websiteübergreifende Aufrufe werden vor Sitzungsvergabe abgewiesen", async (t) => {
  const f = await fixture(t);
  assert.equal(
    (await f.request("/api/session", { origin: "https://foreign.example" }))
      .status,
    403,
  );
  assert.equal(
    (await f.request("/api/session", { host: "foreign.example" })).status,
    403,
  );
  assert.equal(
    (await f.request("/api/session", { "sec-fetch-site": "cross-site" }))
      .status,
    403,
  );
});

test("Schreibzugriffe benötigen die konkrete Sitzung und ihre CSRF-Kennung", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: randomUUID(),
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name: "Prüflauf",
        limits: {
          concurrency: 1,
          maxTasks: 12,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  assert.equal(
    (
      await f.request(
        "/api/commands",
        { cookie: session.cookie, origin, "content-type": "application/json" },
        [payload],
        "POST",
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request(
        "/api/commands",
        {
          cookie: session.cookie,
          origin,
          "content-type": "application/json",
          "x-csrf-token": "é".repeat(64),
        },
        [payload],
        "POST",
      )
    ).status,
    403,
  );
  assert.equal(f.store.snapshot().run, null);
});

test("Über Chunkgrenzen geteilte Umlaute bleiben beim Speichern unverändert", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const name = "Prüfung für vollständige Übergaben";
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: randomUUID(),
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name,
        limits: {
          concurrency: 1,
          maxTasks: 12,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  const split = payload.indexOf(Buffer.from("ü")) + 1;
  assert.ok(split > 1);
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [payload.subarray(0, split), payload.subarray(split)],
    "POST",
  );
  assert.equal(response.status, 200, response.text);
  assert.equal(f.store.snapshot().run?.name, name);
});

test("Ungültiges UTF-8 scheitert sichtbar statt Zeichen im Auftrag zu ersetzen", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const prefix = Buffer.from(
    '{"command":"create_run","idempotencyKey":"invalid-utf8","expectedRevision":1,"payload":{"name":"',
  );
  const suffix = Buffer.from(
    '","limits":{"concurrency":1,"maxTasks":12,"maxMinutes":10,"tokenBudget":null}}}',
  );
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [Buffer.concat([prefix, Buffer.from([0xff]), suffix])],
    "POST",
  );
  assert.equal(response.status, 400, response.text);
  assert.equal(f.store.snapshot().run, null);
});

test("Ein korrekt autorisierter Befehl bleibt bei Wiederholung idempotent", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: randomUUID(),
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name: "Einmalig",
        limits: {
          concurrency: 1,
          maxTasks: 12,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  const headers = {
    cookie: session.cookie,
    origin,
    "content-type": "application/json",
    "x-csrf-token": session.token,
  };
  const first = await f.request("/api/commands", headers, [payload], "POST");
  const second = await f.request("/api/commands", headers, [payload], "POST");
  assert.equal(first.status, 200, first.text);
  assert.equal(second.status, 200, second.text);
  assert.equal(second.text, first.text);
  const created = f.store.snapshot();
  assert.equal(JSON.parse(first.text).revision, created.revision);
  assert.equal(created.run?.name, "Einmalig");
  const cancelled = await f.request(
    "/api/commands",
    headers,
    [
      Buffer.from(
        JSON.stringify({
          command: "cancel",
          idempotencyKey: randomUUID(),
          expectedRevision: created.revision,
          payload: {},
        }),
      ),
    ],
    "POST",
  );
  assert.equal(cancelled.status, 200, cancelled.text);
  const confirmed = f.store.snapshot();
  assert.equal(confirmed.run?.status, "cancelled");
  assert.ok(confirmed.revision > created.revision);
  const replay = await f.request("/api/commands", headers, [payload], "POST");
  assert.equal(replay.status, 200);
  assert.equal(replay.text, first.text);
  const currentResponse = await f.request("/api/state", headers);
  assert.equal(currentResponse.status, 200);
  const current = JSON.parse(currentResponse.text);
  assert.equal(current.revision, confirmed.revision);
  assert.equal(current.run.id, created.run?.id);
  assert.equal(current.run.status, "cancelled");
  assert.equal(f.store.snapshot().revision, confirmed.revision);
});

test("Überdimensionierte Befehle verändern den gespeicherten Stand nicht", async (t) => {
  const f = await fixture(t);
  const session = await f.session();
  const response = await f.request(
    "/api/commands",
    {
      cookie: session.cookie,
      origin,
      "content-type": "application/json",
      "x-csrf-token": session.token,
    },
    [Buffer.from(JSON.stringify({ excessive: "x".repeat(45000) }))],
    "POST",
  );
  assert.equal(response.status, 413, response.text);
  assert.equal(f.store.snapshot().run, null);
});

test("Expliziter LAN-Zugriff startet ohne Kopplung und behält Host-, Origin- und CSRF-Grenzen", async (t) => {
  const lanHost = `192.168.178.141:${logicalPort}`;
  const lanOrigin = `http://${lanHost}`;
  const f = await fixture(t, {
    network: createStudioNetworkAccess(logicalPort, {
      address: "192.168.178.141",
      prefixLength: 24,
    }),
  });
  assert.equal((await f.request("/api/state", { host: lanHost })).status, 401);
  assert.equal((await f.request("/", { host: lanHost })).status, 200);
  assert.equal((await f.session()).token.length, 64);
  const session = () => f.request("/api/session", { host: lanHost });
  assert.equal(
    (
      await f.request("/api/session", {
        host: lanHost,
        origin: "https://evil.example",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await f.request("/api/session", {
        host: lanHost,
        "sec-fetch-site": "cross-site",
      })
    ).status,
    403,
  );
  const started = await session();
  assert.equal(started.status, 200);
  const cookie = started.headers["set-cookie"]![0]!.split(";")[0]!;
  const token = JSON.parse(started.text).csrfToken;
  assert.match(cookie, /^studio_session=[0-9a-f]{64}$/);
  assert.match(started.headers["set-cookie"]![0]!, /HttpOnly; SameSite=Strict/);
  assert.match(token, /^[0-9a-f]{64}$/);
  const headers = { host: lanHost, origin: lanOrigin, cookie };
  assert.equal((await f.request("/api/state", headers)).status, 200);
  assert.equal(
    JSON.parse((await f.request("/api/session", headers)).text).csrfToken,
    token,
  );
  const payload = Buffer.from(
    JSON.stringify({
      command: "create_run",
      idempotencyKey: "lan-direct-command",
      expectedRevision: f.store.snapshot().revision,
      payload: {
        name: "LAN-Prüfrunde",
        limits: {
          concurrency: 2,
          maxTasks: 10,
          maxMinutes: 10,
          tokenBudget: null,
        },
      },
    }),
  );
  assert.equal(
    (
      await f.request(
        "/api/commands",
        { ...headers, "content-type": "application/json" },
        [payload],
        "POST",
      )
    ).status,
    403,
  );
  const command = await f.request(
    "/api/commands",
    { ...headers, "content-type": "application/json", "x-csrf-token": token },
    [payload],
    "POST",
  );
  assert.equal(command.status, 200, command.text);
  assert.equal(f.store.snapshot().run!.name, "LAN-Prüfrunde");
  assert.equal(
    (await f.request("/api/state", { ...headers, host: "evil.example:4899" }))
      .status,
    403,
  );
  assert.equal(
    (
      await f.request("/api/state", {
        ...headers,
        origin: "https://evil.example",
      })
    ).status,
    403,
  );
});
