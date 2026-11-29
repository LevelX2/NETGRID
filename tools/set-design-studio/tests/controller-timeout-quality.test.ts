import assert from "node:assert/strict";
import { test } from "node:test";
import { workerTimeLimitMs } from "../src/controller.ts";

for (const roleId of [
  "balance-reviewer",
  "rules-editor",
  "naming-editor",
  "set-reviewer",
]) {
  test(`${roleId}: vollständiger Setreview erhält das globale Zeitfenster`, () => {
    assert.equal(
      workerTimeLimitMs({
        roleId,
        workflow: { kind: "review", targetIds: [] },
      }),
      45 * 60000,
    );
    assert.equal(
      workerTimeLimitMs({
        roleId,
        workflow: { kind: "review", targetIds: ["set-rules"] },
      }),
      (roleId === "balance-reviewer" || roleId === "rules-editor" ? 45 : 15) *
        60000,
    );
    assert.equal(
      workerTimeLimitMs({
        roleId,
        workflow: { kind: "review", targetIds: ["card:mw-r04"] },
      }),
      15 * 60000,
    );
  });
}

test("Schlussprüfung erhält das volle Setfenster, Autoren- und Metaaufträge werden nicht umklassifiziert", () => {
  assert.equal(
    workerTimeLimitMs({
      roleId: "set-reviewer",
      workflow: { kind: "final_review", targetIds: [] },
    }),
    45 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "designer-world",
      workflow: { kind: "design", targetIds: [] },
    }),
    15 * 60000,
  );
  assert.equal(
    workerTimeLimitMs({
      roleId: "review-acceptance",
      workflow: { kind: "acceptance", targetIds: [] },
    }),
    15 * 60000,
  );
});
