import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { validateArtworkPng } from "./png-validation.ts";
export { validateArtworkPng } from "./png-validation.ts";
import { isDeepStrictEqual } from "node:util";
import { ensure, StudioError } from "./validation.ts";
import {
  studioArtManifest,
  studioProductionSourcePath,
  type StudioAssetWorkspace,
} from "./asset-workspace.ts";
export type ArtworkSelection = {
  workspace: StudioAssetWorkspace;
  repository: string;
};
function selectedRequest(
  directory: string,
  asset: ArtAsset,
  selection: ArtworkSelection,
) {
  return {
    sourcePath: studioProductionSourcePath(
      selection.workspace,
      selection.repository,
      path.join(directory, asset.file),
    ),
    sha256: asset.sha256,
    role: "art",
    printingId:
      asset.printingId ?? `maintenance_window_${asset.cardId.slice(5)}`,
  };
}
function selectedArtwork(
  directory: string,
  asset: ArtAsset,
  selection?: ArtworkSelection,
): boolean {
  if (!selection || selection.workspace.mode === "git") return true;
  const explicitDraft =
    selection.workspace.mode === "draft" &&
    selection.workspace.draftRoot &&
    path
      .resolve(directory)
      .startsWith(selection.workspace.draftRoot + path.sep);
  return Boolean(
    explicitDraft ||
    selection.workspace.hasProductionBinding(
      selectedRequest(directory, asset, selection),
    ),
  );
}
import {
  validateSetArtifactContent,
  type ArtifactRevision,
  type SetArtifactContent,
} from "./set-project.ts";
import { readPrintedCardSpecBinding } from "./reference-cards.ts";
import {
  readNativeCardEvidenceBinding,
  type NativeEvidenceBinding,
} from "./native-card-evidence.ts";

type ArtAsset = {
  source?: "card-spec";
  printingId?: string;
  id: string;
  cardId: string;
  title: { de: string; en: string };
  artifactHash: string;
  status: "draft";
  file: string;
  sha256: string;
  promptFile: string;
  brief: string;
  framePlacement?: {
    topInset: number;
    fit: "xMidYMin slice" | "xMidYMid slice" | "xMidYMax slice";
  };
};
export type Artwork = Omit<ArtAsset, "file" | "promptFile"> & {
  imageUrl: string;
};
const schemaVersion = "netgrid.set-design-art-assets.v1";
const digest = /^[0-9a-f]{64}$/;
const assetId = /^[a-z0-9][a-z0-9-]{0,127}$/;
const verifiedAssets = new Map<string, { binding: string; stamp: string }>();

function valid(condition: unknown, message: string): asserts condition {
  ensure(condition, "ART_MANIFEST_INVALID", message, 422);
}
function object(value: unknown, keys: string[]): Record<string, unknown> {
  valid(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "Bildmanifest benötigt ein Objekt.",
  );
  valid(
    Object.keys(value).sort().join("|") === [...keys].sort().join("|"),
    "Bildmanifest enthält fehlende oder unbekannte Felder.",
  );
  return value as Record<string, unknown>;
}
function text(value: unknown, limit: number): asserts value is string {
  valid(
    typeof value === "string" &&
      value.trim().length > 0 &&
      value.length <= limit,
    "Bildmanifest enthält ungültigen Text.",
  );
}
function fileBytes(directory: string, name: string, maximum: number): Buffer {
  try {
    const root = realpathSync(directory);
    const file = path.join(root, name);
    const stat = lstatSync(file);
    ensure(
      stat.isFile() &&
        !stat.isSymbolicLink() &&
        path.dirname(realpathSync(file)) === root,
      "ART_FILE_UNSAFE",
      "Bildquelle muss eine reguläre Datei im Manifestverzeichnis sein.",
      422,
    );
    ensure(
      stat.size > 0 && stat.size <= maximum,
      "ART_FILE_SIZE",
      "Bildquelle hat eine unzulässige Größe.",
      422,
    );
    const bytes = readFileSync(file);
    ensure(
      bytes.length === stat.size,
      "ART_FILE_CHANGED",
      "Bildquelle wurde während des Lesens verändert.",
      409,
    );
    return bytes;
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "ART_FILE_UNAVAILABLE",
      "Eine gebundene Bildquelle ist nicht lesbar. Manifest und Dateien prüfen.",
      503,
    );
  }
}
function manifest(directory: string, selection?: ArtworkSelection): ArtAsset[] {
  let value: unknown;
  try {
    if (selection)
      studioArtManifest(
        selection.workspace,
        selection.repository,
        directory,
        "manifest.json",
      );
    value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        fileBytes(directory, "manifest.json", 256000),
      ),
    );
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "ART_MANIFEST_INVALID",
      "Bildmanifest enthält kein gültiges UTF-8-JSON.",
      422,
    );
  }
  const envelope = object(value, ["schemaVersion", "setId", "assets"]);
  valid(
    envelope.schemaVersion === schemaVersion &&
      envelope.setId === "maintenance-window",
    "Bildmanifest gehört nicht zu diesem Setvertrag.",
  );
  valid(
    Array.isArray(envelope.assets) && envelope.assets.length <= 200,
    "Bildmanifest benötigt eine begrenzte Assetliste.",
  );
  const ids = new Set<string>();
  return envelope.assets.map((entry) => {
    const directlyBound =
      entry !== null &&
      typeof entry === "object" &&
      Object.hasOwn(entry, "source");
    const asset = object(entry, [
      ...(directlyBound ? ["source", "printingId"] : []),
      "id",
      "cardId",
      "title",
      "artifactHash",
      "status",
      "file",
      "sha256",
      "promptFile",
      "brief",
      ...(entry !== null &&
      typeof entry === "object" &&
      Object.hasOwn(entry, "framePlacement")
        ? ["framePlacement"]
        : []),
    ]);
    text(asset.id, 128);
    valid(
      assetId.test(asset.id) && !ids.has(asset.id),
      "Bildkennungen müssen sicher und eindeutig sein.",
    );
    ids.add(asset.id);
    text(asset.cardId, 128);
    valid(
      /^card:[a-z0-9][a-z0-9-]{0,100}$/.test(asset.cardId),
      "Gültige Kartenbindung für das Bild erforderlich.",
    );
    if (directlyBound)
      valid(
        asset.source === "card-spec" &&
          asset.printingId === "maintenance_window_" + asset.cardId.slice(5),
        "Die Druckfassung stimmt nicht mit der Kartenbindung des Bildes überein.",
      );
    const title = object(asset.title, ["de", "en"]);
    text(title.de, 200);
    text(title.en, 200);
    text(asset.artifactHash, 64);
    text(asset.sha256, 64);
    valid(
      digest.test(asset.artifactHash) && digest.test(asset.sha256),
      "Bild und Kartenfassung benötigen vollständige SHA256-Bindungen.",
    );
    valid(
      asset.status === "draft",
      "Nur ausdrücklich als Entwurf bezeichnete Bilder sind in diesem Manifest vorgesehen.",
    );
    text(asset.file, 160);
    text(asset.promptFile, 180);
    valid(
      /^[a-z0-9][a-z0-9_-]*\.png$/.test(asset.file) &&
        /^[a-z0-9][a-z0-9_-]*\.prompt\.txt$/.test(asset.promptFile),
      "Nur sichere relative PNG- und Promptdateinamen sind erlaubt.",
    );
    text(asset.brief, 12000);
    if (Object.hasOwn(asset, "framePlacement")) {
      const placement = object(asset.framePlacement, ["topInset", "fit"]);
      valid(
        typeof placement.topInset === "number" &&
          Number.isSafeInteger(placement.topInset) &&
          placement.topInset >= 0 &&
          placement.topInset < 528 &&
          ["xMidYMin slice", "xMidYMid slice", "xMidYMax slice"].includes(
            String(placement.fit),
          ),
        "Bildplatzierung benötigt einen gültigen oberen Abstand und Bildanker.",
      );
    }
    return asset as ArtAsset;
  });
}
function verifiedBytes(
  directory: string,
  asset: ArtAsset,
  selection?: ArtworkSelection,
): Buffer {
  const bytes =
    selection && selection.workspace.mode !== "git"
      ? selection.workspace.resolveProductionImage(
          selectedRequest(directory, asset, selection),
        ).bytes
      : fileBytes(directory, asset.file, 32000000);
  ensure(
    createHash("sha256").update(bytes).digest("hex") === asset.sha256,
    "ART_HASH_MISMATCH",
    "Bilddatei stimmt nicht mit ihrem Manifesthash überein.",
    409,
  );
  ensure(
    bytes.length <= 32000000,
    "ART_FILE_INVALID",
    "Gebundene Bilddatei überschreitet die zulässige Größe.",
    422,
  );
  validateArtworkPng(bytes);
  try {
    const prompt = new TextDecoder("utf-8", { fatal: true }).decode(
      fileBytes(directory, asset.promptFile, 64000),
    );
    ensure(
      prompt.trim().length > 0,
      "ART_PROMPT_INVALID",
      "Gebundener Bildprompt ist leer.",
      422,
    );
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "ART_PROMPT_INVALID",
      "Gebundener Bildprompt ist kein gültiger UTF-8-Text.",
      422,
    );
  }
  return bytes;
}
function verifyCatalogAsset(
  directory: string,
  asset: ArtAsset,
  selection?: ArtworkSelection,
): void {
  if (selection && selection.workspace.mode !== "git") {
    // The chosen copy must still verify, even if a different legacy file exists.
    verifiedBytes(directory, asset, selection);
    return;
  }
  // Metadata refreshes inspect file identities, not megabytes of unchanged PNG data.
  // Image responses still verify their complete bytes against the addressed hash.
  const root = realpathSync(directory);
  const identity = (name: string) => {
    try {
      const file = path.join(root, name);
      const stat = lstatSync(file, { bigint: true });
      ensure(
        stat.isFile() &&
          !stat.isSymbolicLink() &&
          path.dirname(realpathSync(file)) === root,
        "ART_FILE_UNSAFE",
        "Bildquelle muss im Manifestverzeichnis bleiben.",
        422,
      );
      return `${stat.dev}:${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}`;
    } catch (error) {
      if (error instanceof StudioError) throw error;
      throw new StudioError(
        "ART_FILE_UNAVAILABLE",
        "Eine gebundene Bildquelle ist nicht lesbar. Manifest und Dateien prüfen.",
        503,
      );
    }
  };
  const stamp = () => `${identity(asset.file)}|${identity(asset.promptFile)}`;
  const before = stamp();
  const key = `${root}|${asset.id}`;
  const binding = createHash("sha256")
    .update(JSON.stringify(asset))
    .digest("hex");
  const cached = verifiedAssets.get(key);
  if (cached?.binding === binding && cached.stamp === before) return;
  verifiedBytes(root, asset);
  ensure(
    stamp() === before,
    "ART_FILE_CHANGED",
    "Bildquelle wurde während der Manifestprüfung verändert.",
    409,
  );
  verifiedAssets.set(key, { binding, stamp: before });
}
function artworkCollections(directory: string): string[] {
  const variants = path.join(directory, "type-variants");
  return existsSync(path.join(variants, "manifest.json"))
    ? [directory, variants]
    : [directory];
}
export function artworkCatalog(
  directory: string,
  selection?: ArtworkSelection,
) {
  const ids = new Set<string>();
  let unavailable = 0;
  const assets = artworkCollections(directory).flatMap((collection) =>
    manifest(collection, selection)
      .filter((asset) => {
        if (selectedArtwork(collection, asset, selection)) return true;
        unavailable++;
        return false;
      })
      .map((asset): Artwork => {
        valid(
          !ids.has(asset.id),
          "Bildkennung ist über die vorhandenen Bildsammlungen nicht eindeutig.",
        );
        ids.add(asset.id);
        verifyCatalogAsset(collection, asset, selection);
        const { file: _file, promptFile: _prompt, ...metadata } = asset;
        return {
          ...metadata,
          imageUrl: `/api/artworks/${asset.id}/${asset.sha256}.png`,
        };
      }),
  );
  return {
    schemaVersion,
    setId: "maintenance-window",
    assets,
    ...(selection && selection.workspace.mode !== "git" ? { unavailable } : {}),
  };
}
export function artworkBytes(
  directory: string,
  id: string,
  hash: string,
  selection?: ArtworkSelection,
): Buffer {
  ensure(
    assetId.test(id) && digest.test(hash),
    "ART_ROUTE_INVALID",
    "Bildkennung und vollständiger Bildhash erforderlich.",
    400,
  );
  const matches = artworkCollections(directory).flatMap((collection) =>
    manifest(collection, selection)
      .filter((entry) => entry.id === id)
      .map((asset) => ({ collection, asset })),
  );
  valid(
    matches.length <= 1,
    "Bildkennung ist über die vorhandenen Bildsammlungen nicht eindeutig.",
  );
  const asset = matches[0]?.asset;
  ensure(
    asset,
    "ART_NOT_FOUND",
    "Bildkennung ist nicht im Manifest enthalten.",
    404,
  );
  ensure(
    asset.sha256 === hash,
    "ART_HASH_MISMATCH",
    "Bildadresse gehört nicht zur gebundenen Manifestfassung.",
    409,
  );
  ensure(
    selectedArtwork(matches[0]!.collection, asset, selection),
    "ART_SOURCE_NOT_SELECTED",
    "Diese Illustration gehört nicht zur ausdrücklich ausgewählten Produktionsfassung.",
    409,
  );
  return verifiedBytes(matches[0]!.collection, asset, selection);
}

export type CardEvidenceGames = {
  status: "completed";
  controlGames: number;
  candidateGames: number;
  regularResults: number;
  replayPassed: number;
  illegalActions: number;
  sourceHash: string;
  pairingIds: string[];
  reportDirectory: string;
};
export type ExternalCardEvidenceRecord = {
  cardId: string;
  artifactRevisionId: string;
  artifactHash: string;
  content: Extract<SetArtifactContent, { kind: "card" }>;
  implementation: {
    cardDefinitionId: number;
    specPath: string;
    specSHA256: string;
    scope: "experimental_testset";
    nativeBinding?: NativeEvidenceBinding;
  };
  checks: {
    kind: "engine" | "ai";
    status: "pass";
    count: number;
    command: string;
  }[];
  /** null means no games are claimed. Native checks remain independently visible. */
  games: CardEvidenceGames | null;
  limitations: string[];
};
export type ExternalCardEvidence = {
  schemaVersion: "netgrid.set-design-external-evidence.v2";
  records: ExternalCardEvidenceRecord[];
};

export function externalCardEvidence(
  file: string,
  repository: string,
  revisionForId: (id: string) => ArtifactRevision,
): ExternalCardEvidence {
  try {
    const value: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        fileBytes(path.dirname(file), path.basename(file), 1000000),
      ),
    );
    const envelope = object(value, ["schemaVersion", "records"]);
    valid(
      envelope.schemaVersion === "netgrid.set-design-external-evidence.v2" &&
        Array.isArray(envelope.records) &&
        envelope.records.length <= 200,
      "Unbekannter Vertrag für externe Kartennachweise.",
    );
    const ids = new Set<string>();
    for (const entry of envelope.records) {
      const record = object(entry, [
        "cardId",
        "artifactRevisionId",
        "artifactHash",
        "content",
        "implementation",
        "checks",
        "games",
        "limitations",
      ]);
      text(record.cardId, 128);
      text(record.artifactRevisionId, 128);
      text(record.artifactHash, 64);
      valid(
        digest.test(record.artifactHash),
        "Kartennachweis benötigt einen vollständigen Fassungshash.",
      );
      const key = `${record.cardId}:${record.artifactRevisionId}`;
      valid(!ids.has(key), "Kartennachweis ist doppelt enthalten.");
      ids.add(key);
      const content = validateSetArtifactContent(record.content);
      valid(
        content.kind === "card" && record.cardId === `card:${content.slotId}`,
        "Nachweis und vollständiger Kartentext gehören nicht zum selben Slot.",
      );
      const revision = revisionForId(record.artifactRevisionId);
      valid(
        revision.id === record.artifactRevisionId &&
          revision.artifactId === record.cardId &&
          revision.hash === record.artifactHash &&
          isDeepStrictEqual(revision.content, record.content),
        "Getestete Entwurfsfassung stimmt nicht mit der gespeicherten unveränderlichen Revision überein.",
      );
      const native =
        record.implementation !== null &&
        typeof record.implementation === "object" &&
        Object.hasOwn(record.implementation, "nativeBinding");
      const implementation = object(record.implementation, [
        "cardDefinitionId",
        "specPath",
        "specSHA256",
        "scope",
        ...(native ? ["nativeBinding"] : []),
      ]);
      valid(
        Number.isSafeInteger(implementation.cardDefinitionId) &&
          Number(implementation.cardDefinitionId) > 0 &&
          implementation.scope === "experimental_testset",
        "Nur ausdrücklich experimentelle Testsetumsetzungen sind hier vorgesehen.",
      );
      text(implementation.specPath, 250);
      text(implementation.specSHA256, 64);
      let printed;
      if (native) {
        valid(
          digest.test(implementation.specSHA256),
          "Native CardSpec benötigt einen vollständigen Quellenhash.",
        );
        printed = readNativeCardEvidenceBinding(
          path.dirname(file),
          implementation.nativeBinding,
          record as unknown as ExternalCardEvidenceRecord,
        );
      } else {
        valid(
          /^packages\/cards\/src\/specs\/testset\/[a-z0-9_-]+\.card-spec\.ts$/.test(
            implementation.specPath,
          ) && digest.test(implementation.specSHA256),
          "Unsichere oder ungebundene Testsetquelle.",
        );
        const spec = fileBytes(
          path.join(repository, "packages/cards/src/specs/testset"),
          path.basename(implementation.specPath),
          1000000,
        );
        valid(
          createHash("sha256").update(spec).digest("hex") ===
            implementation.specSHA256,
          "Testsetquelle hat sich gegenüber dem Nachweis verändert.",
        );
        printed = readPrintedCardSpecBinding(
          new TextDecoder("utf-8", { fatal: true }).decode(spec),
          implementation.specPath,
        );
      }
      valid(
        printed.cardDefinitionId === implementation.cardDefinitionId &&
          printed.side === content.side &&
          printed.cardType === content.cardType,
        "Definition-ID, Seite oder Kartentyp der CardSpec gehören nicht zum Entwurf.",
      );
      valid(
        isDeepStrictEqual(printed.characteristics, content.characteristics),
        "Gedruckter CardSpec-Header stimmt nicht mit der Entwurfsfassung überein.",
      );
      valid(
        isDeepStrictEqual(printed.texts, content.texts),
        "DE/EN-Namen oder Spieltexte der CardSpec stimmen nicht mit der Entwurfsfassung überein.",
      );
      valid(
        printed.studioReferences.includes(
          `studio:${record.cardId}:${record.artifactHash}`,
        ),
        "Studio-Provenienz der CardSpec bindet nicht diese Karte und Entwurfsfassung.",
      );
      valid(
        Array.isArray(record.checks) &&
          record.checks.length > 0 &&
          record.checks.length <= 20,
        "Konkrete Prüfungen im Kartennachweis fehlen.",
      );
      for (const entry of record.checks) {
        const check = object(entry, ["kind", "status", "count", "command"]);
        valid(
          ["engine", "ai"].includes(String(check.kind)) &&
            check.status === "pass" &&
            Number.isSafeInteger(check.count) &&
            Number(check.count) > 0,
          "Ungültiger technischer Prüfnachweis.",
        );
        text(check.command, 2000);
      }
      if (record.games !== null) {
        const games = object(record.games, [
          "status",
          "controlGames",
          "candidateGames",
          "regularResults",
          "replayPassed",
          "illegalActions",
          "sourceHash",
          "pairingIds",
          "reportDirectory",
        ]);
        valid(
          games.status === "completed",
          "Nicht abgeschlossener Spielnachweis.",
        );
        for (const key of [
          "controlGames",
          "candidateGames",
          "regularResults",
          "replayPassed",
          "illegalActions",
        ])
          valid(
            Number.isSafeInteger(games[key]) && Number(games[key]) >= 0,
            "Spielnachweis enthält ungültige Zählwerte.",
          );
        const total = Number(games.controlGames) + Number(games.candidateGames);
        valid(
          Number(games.candidateGames) > 0 &&
            Number(games.regularResults) <= total &&
            Number(games.replayPassed) <= total,
          "Spielnachweis enthält widersprüchliche Summen.",
        );
        text(games.sourceHash, 64);
        valid(
          digest.test(games.sourceHash) &&
            Array.isArray(games.pairingIds) &&
            games.pairingIds.length > 0 &&
            new Set(games.pairingIds).size === games.pairingIds.length &&
            games.pairingIds.every(
              (id) => typeof id === "string" && /^\d+$/.test(id),
            ),
          "Spielnachweis benötigt gebundene Paarungen und Quellenhash.",
        );
        text(games.reportDirectory, 400);
        valid(
          /^docs\/Berichte\/[^\\:]+$/.test(games.reportDirectory) &&
            !games.reportDirectory.split("/").includes(".."),
          "Unsicherer Berichtspfad im Nachweis.",
        );
      }
      valid(
        Array.isArray(record.limitations) &&
          record.limitations.length > 0 &&
          record.limitations.length <= 30,
        "Einschränkungen der Kartennachweise fehlen.",
      );
      for (const limitation of record.limitations) text(limitation, 4000);
    }
    return envelope as unknown as ExternalCardEvidence;
  } catch (error) {
    throw new StudioError(
      "CARD_EVIDENCE_INVALID",
      `Externe Kartennachweise sind nicht prüfbar: ${error instanceof Error ? error.message : "unbekannter Quellfehler"}`,
      422,
    );
  }
}
