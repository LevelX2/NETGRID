import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  basicProtocol,
  basicRoleFocus,
  type BasicTask,
} from "../src/basic-design.ts";

test("the actual production protocol and its implementation brief carry the common extension contract", () => {
  const task: BasicTask = {
    sessionId: "contract",
    iteration: 1,
    kind: "production",
    productionStage: "implementation",
    targetIds: [],
    draftHash: null,
  };
  const protocol = basicProtocol(task);
  const source =
    "docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig";
  assert.ok(protocol.includes(source));
  assert.ok(basicRoleFocus("implementation").includes(source));
  const skill = readFileSync(
    new URL(
      "../../../.agents/skills/netgrid-set-implementation/SKILL.md",
      import.meta.url,
    ),
    "utf8",
  );
  assert.ok(skill.includes(source));
  // The execution path must request counterexamples and domain-owned choices,
  // not merely confirm a role name or a successful serialization.
  assert.match(protocol, /Parameter- und Gegenfall/);
  assert.match(protocol, /unabhängiger Parameter/);
  assert.match(protocol, /neu abgeleitete Engine-Fakten/);
  assert.match(protocol, /Mutationsowner/);
  assert.match(protocol, /Verzicht trotz ausreichenden Guthabens/);
  assert.match(protocol, /Fachowners/);
  assert.match(protocol, /Verlust passiver Handkapazität/);
  assert.match(protocol, /keine eigene Stärkeformel/);
  assert.match(protocol, /Plan-Kopf durch Kostenprüfung und Zugrestsuche/);
  assert.match(protocol, /nummerierten und DE\/EN\/FR-Präsentation/);
  assert.match(protocol, /Vorbereitungskopf vor Installation/);
  assert.match(protocol, /Generat und gemeinsames Semantikprofil/);
  assert.match(protocol, /zweckgebundene Mittel aus gemeinsamen Engine-Fakten/);
  assert.match(protocol, /Choice-Preis auch in der aktuellen Zugprojektion/);
  assert.match(protocol, /relativer ICE-Abhängigkeiten/);
  assert.match(protocol, /vollständige Kostenunion/);
  assert.match(protocol, /Wiederverwendung und Reparierbarkeit getrennt/);
  assert.match(protocol, /checks:/);
  assert.match(protocol, /Dateien aus sourceIntegration\.files/);
  assert.match(
    protocol,
    /Zusammenführungsfehler in anderen bereits gebundenen Dateien/,
  );
  assert.match(
    protocol,
    /Unabhängige Quellen außerhalb dieses Umfangs bleiben unverändert/,
  );
});
