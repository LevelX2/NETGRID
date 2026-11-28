import { createHash } from "node:crypto";
import { StudioError } from "./validation.ts";

export type EvidenceRef =
  | { kind: "current_input"; field: string }
  | { kind: "object"; hash: string };

export type ReviewEvidence = {
  targets: {
    taskId: string;
    inputHash: string;
    sources: Record<string, EvidenceRef>;
  }[];
  objects: Record<string, unknown>;
};

type TargetInput = {
  taskId: string;
  inputHash: string;
  input: Record<string, unknown>;
};

function failure(code: string, message: string, status = 422): never {
  throw new StudioError(`REVIEW_EVIDENCE_${code}`, message, status);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateJson(
  value: unknown,
  location: string,
  ancestors: Set<object>,
) {
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return;
  if (typeof value === "number" && Number.isFinite(value)) return;
  if (typeof value !== "object")
    failure(
      "INVALID_JSON",
      `${location}: kein verlustfrei darstellbarer JSON-Wert.`,
    );
  if (ancestors.has(value))
    failure(
      "INVALID_JSON",
      `${location}: zyklische Eingabe ist nicht zulässig.`,
    );
  ancestors.add(value);
  if (Array.isArray(value)) {
    if (
      Object.getPrototypeOf(value) !== Array.prototype ||
      Reflect.ownKeys(value).length !== value.length + 1
    )
      failure(
        "INVALID_JSON",
        `${location}: kein vollständiges gewöhnliches JSON-Array.`,
      );
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor))
        failure(
          "INVALID_JSON",
          `${location}[${index}]: Arrayeintrag fehlt oder ist kein Datenwert.`,
        );
      validateJson(descriptor.value, `${location}[${index}]`, ancestors);
    }
  } else {
    if (!isRecord(value))
      failure(
        "INVALID_JSON",
        `${location}: ein gewöhnliches JSON-Objekt ist erforderlich.`,
      );
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string")
        failure(
          "INVALID_JSON",
          `${location}: Symbolschlüssel sind nicht zulässig.`,
        );
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if (!descriptor.enumerable || !("value" in descriptor))
        failure(
          "INVALID_JSON",
          `${location}.${key}: kein sichtbarer Datenwert.`,
        );
      validateJson(descriptor.value, `${location}.${key}`, ancestors);
    }
  }
  ancestors.delete(value);
}

function json(value: unknown, location: string): string {
  try {
    validateJson(value, location, new Set());
    const serialized = JSON.stringify(value);
    if (typeof serialized !== "string")
      failure("INVALID_JSON", `${location}: JSON-Darstellung fehlt.`);
    return serialized;
  } catch (error) {
    if (error instanceof StudioError) throw error;
    failure(
      "INVALID_JSON",
      `${location}: Eingabe kann nicht sicher als JSON gelesen werden.`,
    );
  }
}

function record(value: unknown, location: string): Record<string, unknown> {
  json(value, location);
  if (!isRecord(value))
    failure("INVALID_JSON", `${location}: ein JSON-Objekt ist erforderlich.`);
  return value;
}

function sha256(serialized: string): string {
  return createHash("sha256").update(serialized).digest("hex");
}

function validHash(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

function exactKeys(
  value: Record<string, unknown>,
  keys: string[],
  location: string,
) {
  const actual = Object.keys(value);
  if (
    actual.length !== keys.length ||
    keys.some((key) => !Object.hasOwn(value, key))
  )
    failure(
      "INVALID_PACKAGE",
      `${location}: unerwartete oder fehlende Felder.`,
    );
}

function targetBinding(
  taskId: unknown,
  inputHash: unknown,
  seen: Set<string>,
): asserts taskId is string {
  if (
    typeof taskId !== "string" ||
    taskId.trim().length === 0 ||
    !validHash(inputHash)
  )
    failure(
      "INVALID_TARGET",
      "Ein Prüfziel benötigt taskId und einen vollständigen SHA-256-Eingabehash.",
    );
  if (seen.has(taskId))
    failure("DUPLICATE_TARGET", `Prüfziel ${taskId} ist mehrfach gebunden.`);
  seen.add(taskId);
}

function verifyInput(
  input: Record<string, unknown>,
  taskId: string,
  inputHash: string,
) {
  const task = record(input.task, `${taskId}.input.task`);
  if (task.id !== taskId)
    failure(
      "TASK_MISMATCH",
      `Prüfziel ${taskId}: ursprüngliche Task-ID stimmt nicht überein.`,
      409,
    );
  if (task.inputHash !== inputHash)
    failure(
      "INPUT_HASH_MISMATCH",
      `Prüfziel ${taskId}: gespeicherte Task- und Zielbindung weichen ab.`,
      409,
    );
  const unbound = { ...input, task: { ...task, inputHash: "" } };
  if (sha256(json(unbound, `${taskId}.input`)) !== inputHash)
    failure(
      "INPUT_HASH_MISMATCH",
      `Prüfziel ${taskId}: ursprüngliche Eingabe wurde verändert oder ist unvollständig.`,
      409,
    );
}

/** Preserves each controller-stored original input without repeating shared sources. */
export function buildReviewEvidence(
  currentInput: Record<string, unknown>,
  targets: TargetInput[],
): ReviewEvidence {
  record(currentInput, "currentInput");
  json(targets, "targets");
  if (!Array.isArray(targets))
    failure(
      "INVALID_TARGET",
      "Die gebundenen Prüfziele müssen eine Liste sein.",
    );
  const evidence: ReviewEvidence = { targets: [], objects: {} };
  const seen = new Set<string>();
  for (const targetValue of targets) {
    const target = record(targetValue, "target");
    exactKeys(target, ["taskId", "inputHash", "input"], "target");
    targetBinding(target.taskId, target.inputHash, seen);
    const taskId = target.taskId;
    const inputHash = target.inputHash as string;
    const input = record(target.input, `${taskId}.input`);
    verifyInput(input, taskId, inputHash);
    const fields: [string, EvidenceRef][] = [];
    for (const [field, value] of Object.entries(input)) {
      const serialized = json(value, `${taskId}.input.${field}`);
      if (
        Object.hasOwn(currentInput, field) &&
        serialized === json(currentInput[field], `currentInput.${field}`)
      ) {
        fields.push([field, { kind: "current_input", field }]);
      } else {
        const hash = sha256(serialized);
        if (
          Object.hasOwn(evidence.objects, hash) &&
          json(evidence.objects[hash], `objects.${hash}`) !== serialized
        )
          failure(
            "HASH_COLLISION",
            `Objekt ${hash}: widersprüchliche Inhaltsbindung.`,
            409,
          );
        if (!Object.hasOwn(evidence.objects, hash))
          evidence.objects[hash] = JSON.parse(serialized) as unknown;
        fields.push([field, { kind: "object", hash }]);
      }
    }
    evidence.targets.push({
      taskId,
      inputHash,
      sources: Object.fromEntries(fields),
    });
  }
  return evidence;
}

/** Verifies the full package and returns the selected original input, without aliases. */
export function resolveReviewEvidence(
  currentInput: Record<string, unknown>,
  evidence: ReviewEvidence,
  taskId: string,
): Record<string, unknown> {
  record(currentInput, "currentInput");
  const packageValue = record(evidence, "reviewEvidence");
  exactKeys(packageValue, ["targets", "objects"], "reviewEvidence");
  if (!Array.isArray(packageValue.targets))
    failure("INVALID_PACKAGE", "reviewEvidence.targets muss eine Liste sein.");
  const objects = record(packageValue.objects, "reviewEvidence.objects");
  for (const [hash, value] of Object.entries(objects)) {
    if (!validHash(hash) || sha256(json(value, `objects.${hash}`)) !== hash)
      failure(
        "OBJECT_HASH_MISMATCH",
        `Reviewobjekt ${hash}: Inhaltsbindung ist ungültig.`,
        409,
      );
  }
  const seen = new Set<string>();
  let selected: Record<string, unknown> | undefined;
  for (const targetValue of packageValue.targets) {
    const target = record(targetValue, "reviewEvidence.target");
    exactKeys(
      target,
      ["taskId", "inputHash", "sources"],
      "reviewEvidence.target",
    );
    targetBinding(target.taskId, target.inputHash, seen);
    const targetId = target.taskId;
    const inputHash = target.inputHash as string;
    const sources = record(target.sources, `${targetId}.sources`);
    const fields: [string, unknown][] = [];
    for (const [field, referenceValue] of Object.entries(sources)) {
      const reference = record(referenceValue, `${targetId}.sources.${field}`);
      let value: unknown;
      if (reference.kind === "current_input") {
        exactKeys(reference, ["kind", "field"], `${targetId}.sources.${field}`);
        if (reference.field !== field || !Object.hasOwn(currentInput, field))
          failure(
            "SOURCE_MISSING",
            `${targetId}.${field}: gebundene Quelle im aktuellen Input fehlt.`,
          );
        value = currentInput[field];
      } else if (reference.kind === "object") {
        exactKeys(reference, ["kind", "hash"], `${targetId}.sources.${field}`);
        if (
          !validHash(reference.hash) ||
          !Object.hasOwn(objects, reference.hash)
        )
          failure(
            "SOURCE_MISSING",
            `${targetId}.${field}: gebundenes ursprüngliches Reviewobjekt fehlt.`,
          );
        value = objects[reference.hash];
      } else {
        failure(
          "INVALID_REFERENCE",
          `${targetId}.${field}: unbekannte Quellenreferenz.`,
        );
      }
      fields.push([
        field,
        JSON.parse(json(value, `${targetId}.${field}`)) as unknown,
      ]);
    }
    const reconstructed = Object.fromEntries(fields);
    verifyInput(reconstructed, targetId, inputHash);
    if (targetId === taskId) selected = reconstructed;
  }
  if (!selected)
    failure(
      "TARGET_NOT_FOUND",
      `Prüfziel ${taskId} ist nicht im Reviewpaket gebunden.`,
      404,
    );
  return selected;
}
