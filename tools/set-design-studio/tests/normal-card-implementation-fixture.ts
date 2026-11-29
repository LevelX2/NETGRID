import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import type { TestContext } from "node:test";
import { readPrintedCardSpecBinding } from "../src/reference-cards.ts";

const sourceRepository = fileURLToPath(new URL("../../..", import.meta.url));
export function normalImplementationFixture(t: TestContext) {
  const repository = mkdtempSync(
    path.join(tmpdir(), "netgrid-normal-registration-"),
  );
  t.after(() => {
    assert.equal(
      path.dirname(path.resolve(repository)),
      path.resolve(tmpdir()),
    );
    rmSync(repository, { recursive: true });
  });
  const sourcePath =
    "packages/cards/src/specs/maintenance-window/mw_r17_service-retainer.card-spec.ts";
  const file = path.join(repository, sourcePath);
  mkdirSync(path.dirname(file), { recursive: true });
  const body = readFileSync(path.join(sourceRepository, sourcePath), "utf8");
  writeFileSync(file, body);
  const printed = readPrintedCardSpecBinding(
    body,
    sourcePath,
    "maintenance-window",
  );
  assert.ok(printed.cardType === "resource");
  const studioReference = printed.studioReferences.find((ref) =>
    ref.startsWith("studio:card:mw-r17:"),
  );
  assert.ok(studioReference);
  const revision = {
    id: randomUUID(),
    artifactId: "card:mw-r17",
    hash: studioReference.split(":").at(-1)!,
    content: {
      kind: "card" as const,
      slotId: "mw-r17",
      side: printed.side,
      cardType: printed.cardType,
      characteristics: structuredClone(printed.characteristics),
      texts: structuredClone(printed.texts),
      designNotes:
        "Isolierte Readmodel-Fixture; kein technischer oder spielerischer Nachweis.",
    },
  };
  const index = path.join(
    repository,
    "packages/cards/src/generated/card-spec-import-index.ts",
  );
  mkdirSync(path.dirname(index), { recursive: true });
  function indexText(refs = [{ cardDefinitionId: 625, sourcePath }]) {
    return `export const GENERATED_CARD_SPEC_SOURCE_REFS = ${JSON.stringify(refs)} as const;`;
  }
  writeFileSync(index, indexText());
  return { repository, revision, file, body, index, indexText, sourcePath };
}
