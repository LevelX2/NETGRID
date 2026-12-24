import assert from "node:assert/strict";
import { test } from "node:test";
import { projectTargetFromBrief } from "../src/assignment.ts";

const block = (value: unknown) =>
  "```netgrid-set-assignment\n" + JSON.stringify(value) + "\n```";
test("Der Kartenumfang stammt ausschließlich aus dem exakt gebundenen Setbrief", () => {
  const body =
    "# Setbrief\n\nUnverbindliche ältere Skizze: 250 Karten.\n\n" +
    block({ target: { preferred: 60, min: 50, max: 70 } }) +
    "\n\nErklärung.";
  assert.deepEqual(projectTargetFromBrief({ body, hash: "brief-a" }), {
    preferred: 60,
    min: 50,
    max: 70,
    setBriefHash: "brief-a",
  });
  assert.deepEqual(
    projectTargetFromBrief({
      body: block({
        target: { preferred: 250, min: 220, max: 300 },
      }).replaceAll("\n", "\r\n"),
      hash: "brief-b",
    }),
    { preferred: 250, min: 220, max: 300, setBriefHash: "brief-b" },
  );
});
test("Fehlende, doppelte und widersprüchliche Zielvorgaben werden nicht geraten", () => {
  const first = block({ target: { preferred: 60, min: 50, max: 70 } });
  for (const body of [
    "60 Karten",
    first + "\n" + first,
    first + "\n" + block({ target: { preferred: 250, min: 220, max: 300 } }),
  ]) {
    assert.throws(() => projectTargetFromBrief({ body, hash: "brief" }), {
      code: "SET_ASSIGNMENT_MISSING",
      status: 422,
    });
  }
  for (const body of [
    "```netgrid-set-assignment\n{\n```",
    block({ target: { preferred: 60, min: 70, max: 80 } }),
    block({ target: { preferred: 60, min: 50, max: 70, tokenBudget: 100 } }),
    block({ target: { preferred: 60.5, min: 50, max: 70 } }),
    block({ target: { preferred: 60, min: 0, max: 70 } }),
    block({
      target: { preferred: 60, min: 50, max: 70 },
      allowedKinds: ["implementation"],
    }),
  ]) {
    assert.throws(() => projectTargetFromBrief({ body, hash: "brief" }), {
      code: "SET_ASSIGNMENT_INVALID",
      status: 422,
    });
  }
});
