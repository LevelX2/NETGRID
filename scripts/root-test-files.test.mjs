import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { needsOwnWorker, inspectTest } from "./lib/root-test-files.mjs";

test("a fixture that replaces modules isolates its tests, others share", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-root-tests-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = path.join(root, "tests");
  mkdirSync(directory);
  const file = (name, code) => {
    writeFileSync(path.join(directory, name), code);
    return path.join(directory, name);
  };
  file("spy.ts", 'import { vi } from "vitest"; vi.spyOn(a, "b");');
  file("environment.ts", "process.env.NETGRID_TEST_MODE = 'changed';");
  const usesProcess = file("env.test.ts", 'import "./environment";');
  assert.equal(
    needsOwnWorker(usesProcess, new Map(), { isolateProcessState: true }),
    true,
  );
  file(
    "namespace.ts",
    "import * as ai from '@netgrid/ai'; vi.spyOn(ai, 'chooseAiAction');",
  );
  const calls = file("calls.test.ts", 'import "./namespace";');
  assert.equal(inspectTest(calls, new Map()).source, true);
  const timers = inspectTest(
    file("clock.test.ts", "vi.useFakeTimers();"),
    new Map(),
  );
  assert.equal(timers.replaces, true);
  assert.equal(timers.source, false);
  const instance = inspectTest(
    file("instance.test.ts", "vi.spyOn(service, 'apply');"),
    new Map(),
  );
  assert.equal(instance.replaces, true);
  assert.equal(instance.source, false);
  file("test-host.ts", "configureLegalActionHostComposition(host);");
  const hostFixture = file("actions.test.ts", 'import "./test-host";');
  assert.equal(inspectTest(hostFixture, new Map()).processState, true);
  assert.equal(
    inspectTest(
      file("damage.test.ts", "configureDamageCoreHost(host);"),
      new Map(),
    ).processState,
    true,
  );
  file("plain.ts", 'import "./cycle"; export const a = 1;');
  file("cycle.ts", 'import "./plain";');
  file("through.ts", 'export * from "./spy";');
  assert.equal(needsOwnWorker(file("a.test.ts", 'import "./through";')), true);
  assert.equal(needsOwnWorker(file("b.test.ts", 'import "./plain";')), false);
  file("loop-a.ts", 'import "./loop-b"; import "./spy";');
  file("loop-b.ts", 'import "./loop-a";');
  const cache = new Map();
  for (const name of ["loop-a", "loop-b"])
    assert.equal(
      needsOwnWorker(file(`${name}.test.ts`, `import "./${name}";`), cache),
      true,
    );
  assert.equal(needsOwnWorker(file("c.test.ts", 'vi.mock("x");')), true);
});
