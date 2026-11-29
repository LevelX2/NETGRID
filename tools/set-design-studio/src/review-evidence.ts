import { createHash } from "node:crypto";
import { StudioError } from "./validation.ts";

export type EvidenceRef =
  | { kind: "current_input"; field: string }
  | { kind: "object"; hash: string }
  | { kind: "table"; hash: string }
  | { kind: "current_path"; path: (string | number)[] }
  | { kind: "record"; fields: Record<string, EvidenceRef> }
  | { kind: "array"; items: EvidenceRef[] }
  | {
      kind: "text";
      path: (string | number)[];
      prefix: number;
      suffix: number;
      middle: EvidenceRef;
    };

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

type TableShape =
  | { kind: "constant"; value: unknown }
  | { kind: "column"; index: number }
  | { kind: "record"; fields: [string, TableShape][] };

/** Shares only exact field structure and constant JSON values, never facts. */
function recordTable(value: unknown, serialized: string) {
  if (!Array.isArray(value) || value.length < 2 || !value.every(isRecord))
    return null;
  const columns: unknown[][] = [];
  function shape(values: unknown[]): TableShape {
    const first = JSON.stringify(values[0]);
    if (values.every((entry) => JSON.stringify(entry) === first))
      return { kind: "constant", value: values[0] };
    if (
      values.every(isRecord) &&
      values.every(
        (entry) =>
          JSON.stringify(Object.keys(entry)) ===
          JSON.stringify(Object.keys(values[0] as Record<string, unknown>)),
      )
    )
      return {
        kind: "record",
        fields: Object.keys(values[0] as Record<string, unknown>).map((key) => [
          key,
          shape(values.map((entry) => (entry as Record<string, unknown>)[key])),
        ]),
      };
    const index = columns.length;
    columns.push(values);
    return { kind: "column", index };
  }
  const structure = shape(value);
  const table = {
    arrayHash: sha256(serialized),
    shape: structure,
    rows: value.map((_, index) => columns.map((column) => column[index])),
  };
  return Buffer.byteLength(JSON.stringify(table)) <
    Buffer.byteLength(serialized)
    ? table
    : null;
}

function resolveTable(value: unknown, location: string): unknown[] {
  const table = record(value, location);
  exactKeys(table, ["arrayHash", "shape", "rows"], location);
  if (!validHash(table.arrayHash) || !Array.isArray(table.rows))
    failure("INVALID_TABLE", `${location}: Arraybindung oder Zeilen fehlen.`);
  const columns = new Set<number>();
  function inspect(value: unknown, where: string): TableShape {
    const node = record(value, where);
    if (node.kind === "constant") {
      exactKeys(node, ["kind", "value"], where);
      return { kind: "constant", value: node.value };
    }
    if (node.kind === "column") {
      exactKeys(node, ["kind", "index"], where);
      if (
        !Number.isSafeInteger(node.index) ||
        (node.index as number) < 0 ||
        columns.has(node.index as number)
      )
        failure("INVALID_TABLE", `${where}: Spaltenbindung ist ungültig.`);
      columns.add(node.index as number);
      return { kind: "column", index: node.index as number };
    }
    if (node.kind === "record") {
      exactKeys(node, ["kind", "fields"], where);
      if (!Array.isArray(node.fields))
        failure("INVALID_TABLE", `${where}: geordnete Feldbindungen fehlen.`);
      const keys = new Set<string>();
      return {
        kind: "record",
        fields: node.fields.map((entry, index) => {
          if (
            !Array.isArray(entry) ||
            entry.length !== 2 ||
            typeof entry[0] !== "string" ||
            keys.has(entry[0])
          )
            failure("INVALID_TABLE", `${where}: Feldbindung ist ungültig.`);
          keys.add(entry[0]);
          return [entry[0], inspect(entry[1], `${where}.fields[${index}]`)];
        }),
      };
    }
    failure("INVALID_TABLE", `${where}: unbekannte Feldbindung.`);
  }
  const structure = inspect(table.shape, `${location}.shape`);
  if ([...columns].some((index) => index >= columns.size))
    failure("INVALID_TABLE", `${location}: Spalten sind nicht vollständig.`);
  function expand(node: TableShape, row: unknown[]): unknown {
    if (node.kind === "constant") return node.value;
    if (node.kind === "column") return row[node.index];
    return Object.fromEntries(
      node.fields.map(([key, child]) => [key, expand(child, row)]),
    );
  }
  const restored = table.rows.map((row, index) => {
    if (!Array.isArray(row) || row.length !== columns.size)
      failure(
        "INVALID_TABLE",
        `${location}.rows[${index}]: Zellen fehlen oder sind überzählig.`,
      );
    return expand(structure, row);
  });
  if (sha256(json(restored, location)) !== table.arrayHash)
    failure(
      "TABLE_HASH_MISMATCH",
      `${location}: ursprüngliches Array wurde verändert.`,
      409,
    );
  return restored;
}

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
  granularFields: readonly string[] = [],
): ReviewEvidence {
  record(currentInput, "currentInput");
  json(targets, "targets");
  if (!Array.isArray(targets))
    failure(
      "INVALID_TARGET",
      "Die gebundenen Prüfziele müssen eine Liste sein.",
    );
  const evidence: ReviewEvidence = { targets: [], objects: {} };
  const granular = new Set(granularFields);
  // Only exact JSON subtrees qualify. Paths never read prototypes, and their
  // values are checked again through the reconstructed original input hash.
  const currentTrees = new Map<string, (string | number)[]>();
  function indexCurrent(value: unknown, path: (string | number)[]): void {
    const serialized = json(value, `currentInput.${path.join(".")}`);
    if (path.length && !currentTrees.has(serialized))
      currentTrees.set(serialized, path);
    if (value === null || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value))
      indexCurrent(child, [...path, Array.isArray(value) ? Number(key) : key]);
  }
  if (granular.size) indexCurrent(currentInput, []);
  // Identical original arrays stay whole only when none of their entries is
  // already present in the current input. A changed/appended current list can
  // still provide nearly every original entry without copying the old list.
  for (const field of granular) {
    const arrays = targets.map((target) =>
      isRecord(target) && isRecord(target.input)
        ? target.input[field]
        : undefined,
    );
    if (
      arrays.length &&
      arrays.every(Array.isArray) &&
      new Set(arrays.map((value) => json(value, `targets.${field}`))).size ===
        1 &&
      !arrays[0]!.some((entry: unknown) =>
        currentTrees.has(json(entry, `targets.${field}[]`)),
      )
    )
      granular.delete(field);
  }
  const arrayEntryUses = new Map<string, number>();
  function countArrayEntries(value: unknown): void {
    if (Array.isArray(value)) {
      for (const entry of value) {
        const serialized = json(entry, "array entry");
        arrayEntryUses.set(
          serialized,
          (arrayEntryUses.get(serialized) ?? 0) + 1,
        );
        countArrayEntries(entry);
      }
    } else if (isRecord(value)) {
      for (const child of Object.values(value)) countArrayEntries(child);
    }
  }
  for (const target of targets) {
    const entry = record(target, "target");
    exactKeys(entry, ["taskId", "inputHash", "input"], "target");
    const input = record(entry.input, "target.input");
    for (const field of granular) countArrayEntries(input[field]);
  }
  function objectRef(
    value: unknown,
    location: string,
  ): Extract<EvidenceRef, { kind: "object" | "table" }> {
    const serialized = json(value, location);
    const table = recordTable(value, serialized);
    const payload = table ? json(table, location) : serialized;
    const hash = sha256(payload);
    if (
      Object.hasOwn(evidence.objects, hash) &&
      json(evidence.objects[hash], `objects.${hash}`) !== payload
    )
      failure(
        "HASH_COLLISION",
        `Objekt ${hash}: widersprüchliche Inhaltsbindung.`,
        409,
      );
    if (!Object.hasOwn(evidence.objects, hash))
      evidence.objects[hash] = JSON.parse(payload) as unknown;
    return { kind: table ? "table" : "object", hash };
  }
  function wholeRef(value: unknown, location: string): EvidenceRef {
    const path = currentTrees.get(json(value, location));
    return path
      ? { kind: "current_path", path: [...path] }
      : objectRef(value, location);
  }
  function textRef(value: string, location: string): EvidenceRef {
    const marker = { kind: "object" as const, hash: "0".repeat(64) };
    let best:
      | {
          path: string[];
          prefix: number;
          suffix: number;
          middle: string;
          cost: number;
        }
      | undefined;
    const literalCost =
      json(value, location).length + JSON.stringify(marker).length + 69;
    for (const [field, source] of Object.entries(currentInput)) {
      if (typeof source !== "string") continue;
      const limit = Math.min(source.length, value.length);
      let prefix = 0;
      while (prefix < limit && source[prefix] === value[prefix]) prefix++;
      let suffix = 0;
      while (
        suffix < limit - prefix &&
        source[source.length - 1 - suffix] === value[value.length - 1 - suffix]
      )
        suffix++;
      if (!prefix && !suffix) continue;
      const middle = value.slice(prefix, value.length - suffix);
      const candidate = {
        kind: "text" as const,
        path: [field],
        prefix,
        suffix,
        middle: marker,
      };
      const cost =
        JSON.stringify(candidate).length + json(middle, location).length + 69;
      if (cost < literalCost && (!best || cost < best.cost))
        best = { path: [field], prefix, suffix, middle, cost };
    }
    return best
      ? {
          kind: "text",
          path: best.path,
          prefix: best.prefix,
          suffix: best.suffix,
          middle: objectRef(best.middle, `${location}.middle`),
        }
      : objectRef(value, location);
  }
  function usesHash(ref: EvidenceRef, hash: string): boolean {
    if ("hash" in ref) return ref.hash === hash;
    if (ref.kind === "record")
      return Object.values(ref.fields).some((child) => usesHash(child, hash));
    if (ref.kind === "array")
      return ref.items.some((child) => usesHash(child, hash));
    return ref.kind === "text" && usesHash(ref.middle, hash);
  }
  function costBoundedRef(
    value: unknown,
    location: string,
    divide: () => EvidenceRef,
  ): EvidenceRef {
    const previous = new Set(Object.keys(evidence.objects));
    const divided = divide();
    const whole = objectRef(value, location);
    const wholeCost =
      Buffer.byteLength(JSON.stringify(whole)) +
      (previous.has(whole.hash)
        ? 0
        : Buffer.byteLength(
            JSON.stringify({ [whole.hash]: evidence.objects[whole.hash] }),
          ) -
          2 +
          (previous.size ? 1 : 0));
    // This lower bound excludes every new child payload. A whole value that
    // already beats the bare reference tree is strictly smaller.
    if (wholeCost < Buffer.byteLength(JSON.stringify(divided))) {
      for (const key of Object.keys(evidence.objects))
        if (!previous.has(key) && key !== whole.hash)
          delete evidence.objects[key];
      return whole;
    }
    if (!previous.has(whole.hash) && !usesHash(divided, whole.hash))
      delete evidence.objects[whole.hash];
    return divided;
  }
  function granularRef(value: unknown, location: string): EvidenceRef {
    const path = currentTrees.get(json(value, location));
    if (path) return { kind: "current_path", path: [...path] };
    // Array elements remain whole evidence objects. In particular a printed
    // card is stored once even when it occurs in several different type packs.
    if (Array.isArray(value)) {
      // Preserve shared atomic entries, but avoid expanding a unique small
      // title/metadata list into a larger hash dictionary and item list.
      const sharedEntries = value.some((entry) => {
        const serialized = json(entry, location);
        return (
          currentTrees.has(serialized) ||
          (arrayEntryUses.get(serialized) ?? 0) > 1 ||
          Object.hasOwn(evidence.objects, sha256(serialized))
        );
      });
      if (!sharedEntries) return objectRef(value, location);
      return costBoundedRef(value, location, () => ({
        kind: "array",
        items: value.map((entry, index) =>
          wholeRef(entry, `${location}[${index}]`),
        ),
      }));
    }
    if (isRecord(value))
      return costBoundedRef(value, location, () => ({
        kind: "record",
        fields: Object.fromEntries(
          Object.entries(value).map(([key, entry]) => [
            key,
            granularRef(entry, `${location}.${key}`),
          ]),
        ),
      }));
    return typeof value === "string"
      ? textRef(value, location)
      : objectRef(value, location);
  }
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
      } else
        fields.push([
          field,
          granular.has(field)
            ? granularRef(value, `${taskId}.input.${field}`)
            : objectRef(value, `${taskId}.input.${field}`),
        ]);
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
  function resolve(
    referenceValue: unknown,
    field: string,
    location: string,
  ): unknown {
    const reference = record(referenceValue, location);
    if (reference.kind === "current_input") {
      exactKeys(reference, ["kind", "field"], location);
      if (reference.field !== field || !Object.hasOwn(currentInput, field))
        failure(
          "SOURCE_MISSING",
          `${location}: gebundene Quelle im aktuellen Input fehlt.`,
        );
      return currentInput[field];
    }
    if (reference.kind === "current_path" || reference.kind === "text") {
      exactKeys(
        reference,
        reference.kind === "text"
          ? ["kind", "path", "prefix", "suffix", "middle"]
          : ["kind", "path"],
        location,
      );
      if (
        !Array.isArray(reference.path) ||
        !reference.path.length ||
        reference.path.some(
          (part) =>
            typeof part !== "string" &&
            !(Number.isSafeInteger(part) && (part as number) >= 0),
        )
      )
        failure("INVALID_REFERENCE", `${location}: ungültiger Quellenpfad.`);
      let value: unknown = currentInput;
      for (const part of reference.path as (string | number)[]) {
        if (
          value === null ||
          typeof value !== "object" ||
          !Object.hasOwn(value, part)
        )
          failure(
            "SOURCE_MISSING",
            `${location}: gebundener Teilbaum im aktuellen Input fehlt.`,
          );
        value = (value as Record<string | number, unknown>)[part];
      }
      if (reference.kind === "current_path") return value;
      if (
        typeof value !== "string" ||
        !Number.isSafeInteger(reference.prefix) ||
        !Number.isSafeInteger(reference.suffix) ||
        (reference.prefix as number) < 0 ||
        (reference.suffix as number) < 0 ||
        (reference.prefix as number) + (reference.suffix as number) >
          value.length
      )
        failure(
          "INVALID_REFERENCE",
          `${location}: ungültige gebundene Textgrenzen.`,
        );
      const middle = resolve(reference.middle, field, `${location}.middle`);
      if (typeof middle !== "string")
        failure(
          "INVALID_REFERENCE",
          `${location}: Textmittelstück ist kein String.`,
        );
      return (
        value.slice(0, reference.prefix as number) +
        middle +
        value.slice(value.length - (reference.suffix as number))
      );
    }
    if (reference.kind === "object" || reference.kind === "table") {
      exactKeys(reference, ["kind", "hash"], location);
      if (!validHash(reference.hash) || !Object.hasOwn(objects, reference.hash))
        failure(
          "SOURCE_MISSING",
          `${location}: gebundenes ursprüngliches Reviewobjekt fehlt.`,
        );
      return reference.kind === "table"
        ? resolveTable(objects[reference.hash], `${location}.table`)
        : objects[reference.hash];
    }
    if (reference.kind === "array") {
      exactKeys(reference, ["kind", "items"], location);
      if (!Array.isArray(reference.items))
        failure("INVALID_REFERENCE", `${location}: Elementreferenzen fehlen.`);
      return reference.items.map((entry, index) =>
        resolve(entry, field, `${location}[${index}]`),
      );
    }
    if (reference.kind === "record") {
      exactKeys(reference, ["kind", "fields"], location);
      return Object.fromEntries(
        Object.entries(record(reference.fields, `${location}.fields`)).map(
          ([key, entry]) => [key, resolve(entry, field, `${location}.${key}`)],
        ),
      );
    }
    failure("INVALID_REFERENCE", `${location}: unbekannte Quellenreferenz.`);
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
      const value = resolve(
        referenceValue,
        field,
        `${targetId}.sources.${field}`,
      );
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
