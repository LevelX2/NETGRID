import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { ensure } from "./validation.ts";
import type { ExternalCardEvidenceRecord } from "./art-assets.ts";
import type { PrintedCardSpecBinding } from "./reference-cards.ts";

export type NativeEvidenceBinding = {
  snapshotFile: string;
  snapshotSHA256: string;
  peerFile: string;
  peerSHA256: string;
};

const digest = /^[0-9a-f]{64}$/;
const fingerprint = /^fnv1a64x2:card-rules-v1:[0-9a-f]{16}$/;
const sha = (bytes: string | Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
function valid(value: unknown, message: string): asserts value {
  ensure(value, "NATIVE_CARD_EVIDENCE_INVALID", message, 422);
}
function object(value: unknown): Record<string, unknown> {
  valid(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "Nativer Nachweis benötigt ein Objekt.",
  );
  return value as Record<string, unknown>;
}
function keys(value: unknown, names: string[]): Record<string, unknown> {
  const result = object(value);
  valid(
    isDeepStrictEqual(Object.keys(result).sort(), [...names].sort()),
    "Nativer Nachweis enthält fehlende oder unbekannte Vertragsfelder.",
  );
  return result;
}
function sealedFile(
  directory: string,
  descriptor: unknown,
  maximum: number,
): Buffer {
  const ref = keys(descriptor, ["file", "sha256"]);
  valid(
    typeof ref.file === "string" &&
      /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/.test(ref.file),
    "Native Nachweisdatei benötigt einen einfachen Dateinamen.",
  );
  valid(
    typeof ref.sha256 === "string" && digest.test(ref.sha256),
    "Native Nachweisdatei benötigt einen vollständigen SHA256.",
  );
  const root = realpathSync(directory);
  const file = path.join(root, ref.file);
  const stat = lstatSync(file);
  valid(
    stat.isFile() &&
      !stat.isSymbolicLink() &&
      path.dirname(realpathSync(file)) === root,
    "Native Nachweisdatei muss regulär im Nachweisverzeichnis liegen.",
  );
  valid(
    stat.size > 0 && stat.size <= maximum,
    "Native Nachweisdatei überschreitet ihre Vertragsgröße.",
  );
  const bytes = readFileSync(file);
  valid(
    bytes.length === stat.size && sha(bytes) === ref.sha256,
    `Native Nachweisdatei stimmt nicht mit ihrer Bindung überein: ${ref.file}.`,
  );
  return bytes;
}
function json(bytes: Buffer): unknown {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

/** Import a separately reviewed native export, never execute its source graph.
 * The peer binds the exact export INCLUDING checks, games and limitations.
 * Native execution and archive review remain the independent peer's authority;
 * this reader proves local bytes, source membership and printed-field equality.
 */
export function readNativeCardEvidenceBinding(
  directory: string,
  value: unknown,
  evidence: ExternalCardEvidenceRecord,
): PrintedCardSpecBinding {
  const binding = keys(value, [
    "snapshotFile",
    "snapshotSHA256",
    "peerFile",
    "peerSHA256",
  ]);
  const snapshot = keys(
    json(
      sealedFile(
        directory,
        { file: binding.snapshotFile, sha256: binding.snapshotSHA256 },
        1000000,
      ),
    ),
    [
      "schemaVersion",
      "record",
      "sourceManifest",
      "sourceModule",
      "producer",
      "resolvedSpec",
      "publicCardView",
      "cardRulesFingerprint",
      "mechanicsSHA256",
    ],
  );
  valid(
    snapshot.schemaVersion === "netgrid.native-card-binding.v1",
    "Unbekannter nativer Kartenexport.",
  );
  const { nativeBinding: _native, ...implementation } = evidence.implementation;
  valid(
    isDeepStrictEqual(snapshot.record, { ...evidence, implementation }),
    "Nativer Export bindet nicht exakt diese Karte, Prüfungen, Partien und Einschränkungen.",
  );

  const manifestRef = keys(snapshot.sourceManifest, ["file", "sha256"]);
  const manifest = object(json(sealedFile(directory, manifestRef, 10000000)));
  valid(
    manifest.schemaVersion === "netgrid.set-design-playtest-source.v1" &&
      typeof manifest.commit === "string" &&
      /^[0-9a-f]{40}$/.test(manifest.commit),
    "Native Quelle benötigt den vollständigen eingefrorenen Spielquellenvertrag.",
  );
  valid(
    Array.isArray(manifest.files) &&
      manifest.files.length > 0 &&
      manifest.files.length <= 20000,
    "Native Quellenliste fehlt oder überschreitet die Grenze.",
  );
  const paths = new Set<string>();
  let source: Record<string, unknown> | undefined;
  for (const entry of manifest.files) {
    const row = keys(entry, ["path", "sha256", "bytes"]);
    valid(
      typeof row.path === "string" &&
        row.path.length <= 500 &&
        !row.path.includes("\\") &&
        !row.path.startsWith("/") &&
        !row.path.includes(":") &&
        !row.path
          .split("/")
          .some((part) => part === ".." || part === "." || part === ""),
      "Unsicherer Pfad im nativen Quellenmanifest.",
    );
    valid(
      !paths.has(row.path) &&
        typeof row.sha256 === "string" &&
        digest.test(row.sha256) &&
        Number.isSafeInteger(row.bytes) &&
        Number(row.bytes) >= 0,
      "Doppelte oder ungültige native Quellenbindung.",
    );
    paths.add(row.path);
    if (row.path === implementation.specPath) source = row;
  }
  valid(
    source && source.sha256 === implementation.specSHA256,
    "Die echte CardSpec fehlt mit ihrem exakten Hash im eingefrorenen Quellenmanifest.",
  );
  valid(
    /^packages\/cards\/src\/experimental\/[a-z0-9_/-]+\.card-spec\.ts$/.test(
      implementation.specPath,
    ),
    "Native Kartenquelle liegt nicht im experimentellen Autorenbereich.",
  );
  const sourceBytes = sealedFile(directory, snapshot.sourceModule, 1000000);
  valid(
    sha(sourceBytes) === implementation.specSHA256 &&
      sourceBytes.length === source.bytes,
    "Physische native CardSpec stimmt nicht mit dem Originalquellenmanifest überein.",
  );
  sealedFile(directory, snapshot.producer, 1000000);
  const archive = object(manifest.archive);
  valid(
    typeof archive.sha256 === "string" &&
      digest.test(archive.sha256) &&
      Number.isSafeInteger(archive.bytes) &&
      Number(archive.bytes) > 0,
    "Archivbindung im nativen Quellenmanifest fehlt.",
  );

  const peer = keys(
    json(
      sealedFile(
        directory,
        { file: binding.peerFile, sha256: binding.peerSHA256 },
        64000,
      ),
    ),
    [
      "schemaVersion",
      "verdict",
      "authorId",
      "reviewerId",
      "snapshotSHA256",
      "sourceManifestSHA256",
      "sourceArchiveSHA256",
      "sourceCommit",
      "cardRulesFingerprint",
      "mechanicsSHA256",
    ],
  );
  valid(
    peer.schemaVersion === "netgrid.native-card-binding-peer.v1" &&
      peer.verdict === "accepted",
    "Unabhängige Abnahme des nativen Exports fehlt.",
  );
  valid(
    typeof peer.authorId === "string" &&
      peer.authorId.trim().length > 0 &&
      peer.authorId === peer.authorId.trim() &&
      typeof peer.reviewerId === "string" &&
      peer.reviewerId.trim().length > 0 &&
      peer.reviewerId === peer.reviewerId.trim() &&
      peer.authorId !== peer.reviewerId,
    "Native Quelle und Abnahme benötigen verschiedene gebundene Autoren.",
  );
  valid(
    peer.snapshotSHA256 === binding.snapshotSHA256 &&
      peer.sourceManifestSHA256 === manifestRef.sha256 &&
      peer.sourceArchiveSHA256 === archive.sha256 &&
      peer.sourceCommit === manifest.commit,
    "Native Abnahme gehört nicht zu diesem Export und Originalquellenpaket.",
  );

  const spec = object(snapshot.resolvedSpec);
  const identity = object(spec.identity);
  const engine = object(spec.engine);
  const header = object(engine.characteristics);
  const text = object(spec.text);
  const view = object(snapshot.publicCardView);
  const content = evidence.content;
  valid(
    spec.schemaVersion === "card-spec-v1" &&
      view.schemaVersion === "public-card-view-v1" &&
      engine.schemaVersion === "card-mechanical-spec-v1" &&
      text.schemaVersion === "canonical-card-text-v1",
    "Unbekannte echte CardSpec-/PublicView-Verträge.",
  );
  valid(
    identity.cardDefinitionId === implementation.cardDefinitionId &&
      view.cardDefinitionId === identity.cardDefinitionId &&
      identity.side === content.side &&
      view.side === identity.side &&
      identity.cardType === content.cardType &&
      view.cardType === identity.cardType,
    "Native Definition, PublicView und Kartenentwurf gehören nicht zusammen.",
  );
  for (const field of ["numeric", "playCost", "strength", "subtypes"])
    valid(
      isDeepStrictEqual(view[field], header[field]),
      `Native PublicView stimmt für ${field} nicht mit ihrer aufgelösten CardSpec überein.`,
    );
  valid(
    identity.title === view.title && text.rulesText === view.rulesText,
    "Kanonisches Englisch der nativen PublicView stimmt nicht mit der CardSpec überein.",
  );
  const locales = object(view.localizations);
  const de = object(locales.de);
  const en = object(locales.en);
  const specLocales = object(text.localizations);
  valid(
    !Object.hasOwn(specLocales, "en") && isDeepStrictEqual(specLocales.de, de),
    "Native deutsche PublicView oder kanonisches Englisch ist nicht quellenidentisch.",
  );
  const texts = {
    de: {
      title: de.title,
      subtitle: de.subtitle ?? null,
      rulesText: de.rulesText,
    },
    en: {
      title: en.title,
      subtitle: en.subtitle ?? null,
      rulesText: en.rulesText,
    },
  };
  valid(
    en.title === identity.title &&
      en.rulesText === text.rulesText &&
      (en.subtitle ?? null) === (text.subtitle ?? null) &&
      isDeepStrictEqual(texts, content.texts),
    "Native DE-/EN-Titel, Untertitel oder Regeln weichen vom Kartenentwurf ab.",
  );
  const play = header.playCost === null ? null : object(header.playCost);
  valid(
    play === null || (play.kind === "fixed" && Object.keys(play).length === 2),
    "Variable native Ausspielkosten benötigen einen eigenen Entwurfsvertrag.",
  );
  const strength = object(header.strength);
  valid(
    (strength.kind === "not_applicable" &&
      Object.keys(strength).length === 1) ||
      (strength.kind === "fixed" && Object.keys(strength).length === 2),
    "Variable native Stärke benötigt einen eigenen Entwurfsvertrag.",
  );
  const unique = engine.unique === undefined ? null : object(engine.unique);
  valid(
    unique === null ||
      (unique.kind === "unique_by_title" &&
        unique.controller === identity.side &&
        Object.keys(unique).length === 2),
    "Unbekannte native Einzigartigkeitsbindung.",
  );
  const characteristics = {
    ...object(view.numeric),
    playCost: play === null ? null : play.credits,
    strength:
      strength.kind === "fixed"
        ? { kind: "fixed", value: strength.value }
        : null,
    subtypes: view.subtypes,
    unique: unique !== null,
  };
  valid(
    isDeepStrictEqual(characteristics, content.characteristics),
    "Gedruckter nativer Header weicht vom Entwurf ab.",
  );
  const rules = object(spec.rules);
  valid(
    rules.schemaVersion === "card-rules-v1" && Array.isArray(rules.references),
    "Native CardSpec-Provenienz fehlt.",
  );
  const studioReferences = rules.references
    .map(object)
    .filter((ref) => ref.source === "project_ruling")
    .map((ref) => ref.reference);
  valid(
    rules.references.every((entry) => {
      const ref = object(entry);
      return (
        typeof ref.source === "string" && typeof ref.reference === "string"
      );
    }),
    "Ungültige native Quellenreferenz.",
  );
  valid(
    studioReferences.includes(
      `studio:${evidence.cardId}:${evidence.artifactHash}`,
    ),
    "Native CardSpec bindet nicht diese Studiofassung.",
  );
  const publication = object(spec.publication);
  valid(
    publication.schemaVersion === "card-publication-v1" &&
      publication.status === "active" &&
      Array.isArray(spec.printings) &&
      spec.printings.length > 0 &&
      spec.printings.every((entry) => object(entry).setId === "testset") &&
      Array.isArray(view.printings) &&
      view.printings.length > 0 &&
      view.printings.every((entry) => object(entry).setId === "testset"),
    "Native Projektion benötigt die ausdrücklich lokale Testsetaktivierung.",
  );
  valid(
    typeof snapshot.cardRulesFingerprint === "string" &&
      fingerprint.test(snapshot.cardRulesFingerprint) &&
      snapshot.cardRulesFingerprint === peer.cardRulesFingerprint,
    "Echter mechanischer Fingerprint ist nicht unabhängig gebunden.",
  );
  valid(
    snapshot.mechanicsSHA256 === sha(JSON.stringify(engine)) &&
      snapshot.mechanicsSHA256 === peer.mechanicsSHA256,
    "Native Mechanikbytes stimmen nicht mit dem abgenommenen Export überein.",
  );
  return {
    cardDefinitionId: implementation.cardDefinitionId,
    side: content.side,
    cardType: content.cardType,
    characteristics: structuredClone(content.characteristics),
    texts: structuredClone(content.texts),
    studioReferences: studioReferences as string[],
  };
}
