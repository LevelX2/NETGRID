import { ensure, StudioError } from "./validation.ts";

/** Machine-readable, set-specific scope lives in the same bound brief as its
 * explanation. Neither a worker nor a browser request may change this target. */
export function projectTargetFromBrief(brief: { body: string; hash: string }): {
  preferred: number;
  min: number;
  max: number;
  setBriefHash: string;
} {
  const blocks = [
    ...brief.body.matchAll(
      /^```netgrid-set-assignment\r?\n([\s\S]*?)^```\s*$/gm,
    ),
  ];
  ensure(
    blocks.length === 1,
    "SET_ASSIGNMENT_MISSING",
    "Der Setbrief benötigt genau einen netgrid-set-assignment-Block mit seiner Zielvorgabe.",
    422,
  );
  let value: unknown;
  try {
    value = JSON.parse(blocks[0]![1]!);
  } catch {
    throw new StudioError(
      "SET_ASSIGNMENT_INVALID",
      "Die strukturierte Zielvorgabe im Setbrief ist kein gültiges JSON.",
      422,
    );
  }
  ensure(
    value !== null &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === 1 &&
      Object.hasOwn(value, "target"),
    "SET_ASSIGNMENT_INVALID",
    "Die Zielvorgabe benötigt ausschließlich target.",
    422,
  );
  const target = (value as { target: unknown }).target;
  ensure(
    target !== null &&
      typeof target === "object" &&
      !Array.isArray(target) &&
      Object.keys(target).length === 3 &&
      ["preferred", "min", "max"].every((key) => Object.hasOwn(target, key)),
    "SET_ASSIGNMENT_INVALID",
    "target benötigt preferred, min und max.",
    422,
  );
  const data = target as { preferred: number; min: number; max: number };
  ensure(
    [data.preferred, data.min, data.max].every(
      (number) => Number.isSafeInteger(number) && number > 0,
    ) &&
      data.min <= data.preferred &&
      data.preferred <= data.max,
    "SET_ASSIGNMENT_INVALID",
    "Der Kartenumfang benötigt positive ganze Zahlen mit min ≤ preferred ≤ max.",
    422,
  );
  return { ...data, setBriefHash: brief.hash };
}
