import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { writeCardAssetWorkspaceConfig } from "./card-asset-workspace.mjs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const renderer = path.join(
  repository,
  "studio/app/scripts/render-type-card-previews.mjs",
);
const note =
  "Rezze eine Region bei Installation; nur installieren, wenn du den Rez bezahlen kannst. Nur eine Region pro Fort; ältere Regionen trashen.";
const short =
  "Wenn ein Run auf dieses Fort beginnt, darfst du für 2 Credits ein eigenes gerezztes ICE von einem anderen Fort an die äußerste Position dieses Forts verschieben.";
const long =
  "Wenn ein Run auf dieses Datenfort beginnt, darfst du vor der ersten ICE-Annäherung 2 allgemein verfügbare Credits bezahlen, um 1 eigenes gerezztes ICE von einem anderen eigenen Datenfort an die äußerste Position dieses Forts zu verschieben.\n\nRezze eine Region, wenn du sie installierst. Installiere eine Region nur, wenn du ihre Rezkosten bezahlen kannst. In jedem Datenfort darf nur eine Region installiert sein. Trashe ältere Regionen.";

function render(t, rulesText) {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-standard-frame-"));
  t.after(() => {
    assert.equal(path.dirname(root), path.resolve(tmpdir()));
    assert.ok(path.basename(root).startsWith("netgrid-standard-frame-"));
    rmSync(root, { recursive: true });
  });
  const fixtureRepository = path.join(root, "source");
  for (const relative of ["packages/shared/src/maintenance-window-german-terms.ts", "apps/web/messages/fr.json"]) {
    const target = path.join(fixtureRepository, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(repository, relative), target);
  }
  writeCardAssetWorkspaceConfig({ root: fixtureRepository, mode: "git", profile: "full" });
  const snapshot = path.join(root, "snapshot.json");
  const output = path.join(root, "faces");
  writeFileSync(
    snapshot,
    JSON.stringify({
      sourceRepository: fixtureRepository,
      setProject: {
        project: { id: "layout-fixture", setRevision: 1 },
        artifacts: [
          {
            artifactId: "card:mw-c23",
            id: "layout-fixture",
            hash: "2c10a5e54e0bbc1b06554b99742daeaf626c6e2a0c73e13e4679cb3a14b0fb11",
            content: {
              kind: "card",
              slotId: "mw-c23",
              side: "corp",
              cardType: "upgrade",
              characteristics: {
                subtypes: ["region"],
                unique: false,
                rezCost: 2,
                trashCost: 3,
                strength: null,
                agendaPoints: null,
              },
              texts: {
                de: { title: "Stellwerk", subtitle: null, rulesText },
                en: {
                  title: "Switchyard",
                  subtitle: null,
                  rulesText:
                    "When a run on this fort begins, you may pay 2 credits to move a rezzed piece of ice you control from another fort to this fort's outermost position.\n\nRez a region when installed; install only if you can pay the rez cost. One region per fort; trash older regions.",
                },
              },
            },
          },
          {
            artifactId: "card:unselected-idea",
            id: "unimplemented-fixture",
            hash: "a".repeat(64),
            content: { kind: "card", cardType: "no_printed_frame" },
          },
        ],
      },
    }),
  );
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx",
      renderer,
      "--snapshot",
      snapshot,
      "--output",
      output,
      "--card-id",
      "card:mw-c23",
      "--measure-only",
      "--frames-source",
      path.join(repository, "docs/ui-designsets/maintenance-window/frames.mjs"),
    ],
    { cwd: repository, encoding: "utf8", windowsHide: true, timeout: 60_000 },
  );
  return { result, output };
}

test("the actual single-card renderer rejects oversized Region text instead of enlarging the textbox", (t) => {
  const { result } = render(t, long);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /RULE_TEXT_EXCEEDS_FRAME: mw-c23-de/);
  assert.doesNotMatch(result.stderr, /no_printed_frame/);
});

test("concise bilingual Region rules fit the standard frame while unrelated unimplemented ideas are excluded", (t) => {
  const { result, output } = render(t, `${short}\n\n${note}`);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(
    readFileSync(path.join(output, "layout-plan.json"), "utf8"),
  );
  assert.equal(plan.records.length, 2);
  const frame = plan.templates.find(
    (template) => template.family === "upgrade",
  ).geometry;
  assert.equal(frame.art.h, 528);
  assert.equal(frame.type.y, 659);
  assert.equal(frame.rules.y, 720);
  for (const record of plan.records) {
    assert.ok(record.layout.ruleFont >= 28);
    assert.equal(record.layout.belowProfileMinimum, false);
    assert.equal(record.layout.reminder.kind, "region");
    assert.ok(record.layout.reminder.bottom <= frame.rules.bottom);
  }
});
