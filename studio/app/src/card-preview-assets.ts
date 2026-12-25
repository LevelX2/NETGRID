import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { validateArtworkPng } from "./png-validation.ts";
import { ensure, StudioError } from "./studio-error.ts";

const schemaVersion = "netgrid.set-design-card-previews.v1";
const digest = /^[0-9a-f]{64}$/;
const families = new Set([
  "agenda",
  "ice",
  "node",
  "upgrade",
  "operation",
  "program",
  "icebreaker",
  "hardware",
  "resource",
  "prep",
]);
const verified = new Map<string, string>();
type Preview = {
  id: string;
  cardId: string;
  artifactRevisionId: string;
  artifactHash: string;
  locale: "de" | "en";
  title: string;
  frameFamily: string;
  file: string;
  sha256: string;
  width: 756;
  height: 1056;
  completeRules: true;
  layout: {
    ruleFont: number;
    printedFontPt: number;
    belowProfileMinimum: boolean;
  };
};
function valid(condition: unknown, message: string): asserts condition {
  ensure(condition, "CARD_PREVIEW_INVALID", message, 422);
}
function object(value: unknown): Record<string, unknown> {
  valid(
    value !== null && typeof value === "object" && !Array.isArray(value),
    "Kartenproben benötigen vollständige Objekte.",
  );
  return value as Record<string, unknown>;
}
function manifest(
  directory: string,
): { setRevision: number; records: Preview[] } | null {
  const file = path.join(directory, "manifest.json");
  // A study has an explicit unrendered state until the renderer creates it.
  // Do not mistake a dangling/redirected manifest for an unrendered study.
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  valid(
    stat.isFile() &&
      !stat.isSymbolicLink() &&
      path.dirname(realpathSync(file)) === realpathSync(directory),
    "Kartenprobenmanifest muss eine reguläre Datei im gebundenen Probenverzeichnis sein.",
  );
  let value: unknown;
  try {
    value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(file)),
    );
  } catch {
    throw new StudioError(
      "CARD_PREVIEW_INVALID",
      "Kartenprobenmanifest ist nicht als UTF-8-JSON lesbar.",
      422,
    );
  }
  const envelope = object(value);
  valid(
    envelope.schemaVersion === schemaVersion &&
      envelope.setId === "maintenance-window",
    "Kartenproben gehören nicht zum aktuellen Setvertrag.",
  );
  valid(
    Number.isSafeInteger(envelope.setRevision) &&
      Number(envelope.setRevision) > 0,
    "Kartenproben benötigen eine konkrete Setfassung.",
  );
  const physical = object(envelope.physicalSizeMm);
  valid(
    physical.width === 63 && physical.height === 88,
    "Kartenproben müssen das vorhandene Format 63 × 88 mm verwenden.",
  );
  valid(
    Array.isArray(envelope.records) && envelope.records.length > 0,
    "Kartenprobenliste ist leer.",
  );
  const ids = new Set<string>();
  const records = envelope.records.map((entry): Preview => {
    const record = object(entry),
      layout = object(record.layout);
    valid(
      typeof record.id === "string" &&
        /^[a-z0-9][a-z0-9-]{0,154}-(de|en)$/.test(record.id) &&
        !ids.has(record.id),
      "Kartenprobe benötigt eine eindeutige Slot-/Sprachbindung.",
    );
    ids.add(record.id);
    valid(
      record.cardId === `card:${record.id.slice(0, -3)}` &&
        record.locale === record.id.slice(-2),
      "Karte, Slot und Sprache der Kartenprobe widersprechen sich.",
    );
    valid(
      typeof record.artifactRevisionId === "string" &&
        record.artifactRevisionId.length > 0 &&
        typeof record.artifactHash === "string" &&
        digest.test(record.artifactHash),
      "Kartenprobe benötigt die konkrete Entwurfsfassung.",
    );
    valid(
      typeof record.title === "string" &&
        record.title.trim().length > 0 &&
        record.title.length <= 200 &&
        typeof record.frameFamily === "string" &&
        families.has(record.frameFamily),
      "Titel oder vorhandene Typvorlage fehlen.",
    );
    valid(
      record.file === `${record.id}-${record.artifactHash.slice(0, 12)}.png` &&
        typeof record.sha256 === "string" &&
        digest.test(record.sha256),
      "Kartenprobe benötigt ihren sicheren PNG-Dateinamen und vollständigen Bildhash.",
    );
    valid(
      record.width === 756 &&
        record.height === 1056 &&
        record.completeRules === true,
      "Nur vollständige Kartenproben in der bestehenden Studiengeometrie werden angezeigt.",
    );
    const usesCompactSetting =
      typeof layout.ruleFont === "number" && layout.ruleFont < 28;
    valid(
      typeof layout.ruleFont === "number" &&
        Number.isFinite(layout.ruleFont) &&
        layout.ruleFont >= 12 &&
        layout.ruleFont <= 36 &&
        typeof layout.printedFontPt === "number" &&
        Math.abs(layout.printedFontPt - ((layout.ruleFont / 12) * 72) / 25.4) <
          0.000001 &&
        layout.belowProfileMinimum === usesCompactSetting,
      "Satzgröße und ausdrücklicher Lesbarkeitsbefund widersprechen sich.",
    );
    return {
      id: record.id,
      cardId: record.cardId,
      artifactRevisionId: record.artifactRevisionId,
      artifactHash: record.artifactHash,
      locale: record.locale as "de" | "en",
      title: record.title,
      frameFamily: record.frameFamily,
      file: record.file as string,
      sha256: record.sha256,
      width: 756,
      height: 1056,
      completeRules: true,
      layout: {
        ruleFont: layout.ruleFont,
        printedFontPt: layout.printedFontPt,
        belowProfileMinimum: layout.belowProfileMinimum as boolean,
      },
    };
  });
  return { setRevision: envelope.setRevision as number, records };
}
function imageFile(directory: string, record: Preview) {
  try {
    const root = realpathSync(directory),
      file = path.join(root, record.file),
      stat = lstatSync(file, { bigint: true });
    valid(
      stat.isFile() &&
        !stat.isSymbolicLink() &&
        path.dirname(realpathSync(file)) === root &&
        stat.size > 0n &&
        stat.size <= 32000000n,
      "Kartenprobe muss eine reguläre PNG-Datei im Probenverzeichnis sein.",
    );
    return {
      file,
      stamp: `${stat.dev}:${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}`,
    };
  } catch (error) {
    if (error instanceof StudioError) throw error;
    throw new StudioError(
      "CARD_PREVIEW_UNAVAILABLE",
      "Eine gebundene Kartenprobe fehlt oder ist nicht lesbar. Kartenproben neu rendern.",
      503,
    );
  }
}
function bytes(directory: string, record: Preview): Buffer {
  const before = imageFile(directory, record),
    result = readFileSync(before.file);
  ensure(
    createHash("sha256").update(result).digest("hex") === record.sha256,
    "CARD_PREVIEW_HASH_MISMATCH",
    "Kartenprobe stimmt nicht mit ihrem Bildhash überein.",
    409,
  );
  validateArtworkPng(result);
  valid(
    result.readUInt32BE(16) === record.width &&
      result.readUInt32BE(20) === record.height,
    "PNG-Abmessungen entsprechen nicht der gebundenen Kartengeometrie.",
  );
  ensure(
    imageFile(directory, record).stamp === before.stamp,
    "CARD_PREVIEW_CHANGED",
    "Kartenprobe wurde während des Lesens verändert.",
    409,
  );
  return result;
}
export function cardPreviewCatalog(directory: string) {
  const source = manifest(directory);
  return {
    schemaVersion,
    setId: "maintenance-window",
    status: source ? "rendered" : "not_rendered",
    setRevision: source?.setRevision ?? null,
    records: (source?.records ?? []).map((record) => {
      const image = imageFile(directory, record),
        key = image.file,
        binding = `${record.sha256}:${image.stamp}`;
      if (verified.get(key) !== binding) {
        bytes(directory, record);
        verified.set(key, binding);
      }
      const { file: _file, ...metadata } = record;
      return {
        ...metadata,
        imageUrl: `/api/card-previews/${record.id}/${record.sha256}.png`,
      };
    }),
  };
}
export function cardPreviewBytes(
  directory: string,
  id: string,
  sha256: string,
): Buffer {
  const record = manifest(directory)?.records.find((item) => item.id === id);
  ensure(
    record,
    "CARD_PREVIEW_NOT_FOUND",
    "Für diese Karte und Sprache liegt keine gerenderte Probe vor.",
    404,
  );
  ensure(
    record.sha256 === sha256,
    "CARD_PREVIEW_HASH_MISMATCH",
    "Bildadresse gehört nicht zur gebundenen Kartenprobe.",
    409,
  );
  return bytes(directory, record);
}
