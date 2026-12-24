import assert from "node:assert/strict";
import { test } from "node:test";
import type { ArtifactRevision, SetSlot } from "../src/set-project.ts";
import {
  reserveCandidate,
  assessReserveProgram,
  reserveDigest,
  reservePackageTasks,
  reserveTemplates,
} from "../src/work-reserve.ts";
import { hash } from "../src/sources.ts";

function skeleton(count = 24): ArtifactRevision {
  return {
    id: "skeleton-revision",
    projectId: "project",
    artifactId: "set-skeleton",
    predecessorRevisionId: null,
    baseRevisionId: null,
    baseSetRevision: 0,
    binding: {
      setBriefHash: hash("brief"),
      defaultsHash: hash("defaults"),
      sourceRevision: hash("sources"),
    },
    author: {
      taskId: "author",
      inputHash: hash("author"),
      roleId: "coordinator",
      sessionId: "author-session",
    },
    content: {
      kind: "set_skeleton",
      slots: Array.from(
        { length: count },
        (_, index): SetSlot => ({
          id: `s${String(index + 1).padStart(2, "0")}`,
          state: "active",
          side: index < count / 2 ? "corp" : "runner",
          cardType: index < count / 2 ? "ice" : "program",
          rarity: "common",
          function: "Klarer Deckbeitrag.",
          complexityTarget: "Einfach",
          deckIdeas: ["Wiederaufbau"],
        }),
      ),
    },
    hash: hash("skeleton"),
  };
}
function candidate() {
  const source = skeleton();
  return {
    source,
    program: reserveCandidate(
      "project",
      hash("brief"),
      hash("sources"),
      source,
      new Set(["card:s01"]),
    )!,
  };
}
test("Der Vorrat nennt alle freien Ziele genau einmal, bindet Slots und verteilt echte Pakete auf drei Perspektiven", () => {
  const { source, program } = candidate();
  assert.equal(program.packages.flatMap((pack) => pack.targetIds).length, 23);
  assert.ok(
    program.packages.every(
      (pack) => pack.targetIds.length >= 1 && pack.targetIds.length <= 3,
    ),
  );
  assert.deepEqual(
    new Set(program.packages.map((pack) => pack.roleId)),
    new Set(["designer-systems", "designer-experience", "designer-world"]),
  );
  assert.equal(program.binding.templateHash, reserveDigest(reserveTemplates));
  assert.equal(source.content.kind, "set_skeleton");
  if (source.content.kind !== "set_skeleton")
    throw new Error("Expected skeleton");
  const freeSlots = source.content.slots.filter(
    (slot) => slot.state === "active" && slot.id !== "s01",
  );
  const freeIds = freeSlots.map((slot) => `card:${slot.id}`).sort();
  assert.deepEqual(
    program.packages.flatMap((pack) => pack.targetIds).sort(),
    freeIds,
  );
  assert.deepEqual(Object.keys(program.binding.slotHashes).sort(), freeIds);
  assert.equal(
    new Set(program.packages.map((pack) => pack.key)).size,
    program.packages.length,
  );
  for (const pack of program.packages) {
    const slots = pack.targetIds.map(
      (id) => freeSlots.find((slot) => `card:${slot.id}` === id)!,
    );
    assert.equal(
      new Set(slots.map((slot) => `${slot.side}:${slot.cardType}`)).size,
      1,
    );
  }
  for (const slot of freeSlots)
    assert.equal(
      program.binding.slotHashes[`card:${slot.id}`],
      hash(JSON.stringify(slot)),
    );
  assert.deepEqual(assessReserveProgram(program, program, source), program);
});
test("Programme können keine fremden Quellen-, Gerüst-, Slot- oder Templatebindungen einschleusen", () => {
  const { source, program } = candidate();
  for (const key of [
    "sourceRevision",
    "setBriefHash",
    "skeletonHash",
    "templateHash",
  ] as const) {
    const value = structuredClone(program);
    value.binding[key] = hash("fremd");
    assert.throws(() => assessReserveProgram(value, program, source), {
      code: "PROJECT_RESERVE_BINDING",
    });
  }
});
test("Doppelte/fremde Targets, Auslassungen, gemischte Pakete und fehlende Perspektiven werden abgewiesen", () => {
  const { source, program } = candidate();
  const invalid = [
    (p: typeof program) => {
      p.packages[1]!.targetIds[0] = p.packages[0]!.targetIds[0]!;
    },
    (p: typeof program) => {
      p.packages[0]!.targetIds[0] = "card:fremd";
    },
    (p: typeof program) => {
      p.packages.pop();
    },
    (p: typeof program) => {
      const a = p.packages[0]!.targetIds[0]!;
      const b = p.packages.at(-1)!.targetIds[0]!;
      p.packages[0]!.targetIds[0] = b;
      p.packages.at(-1)!.targetIds[0] = a;
    },
    (p: typeof program) => {
      p.packages.forEach((pack) => {
        pack.roleId = "designer-systems";
      });
    },
  ];
  for (const mutate of invalid) {
    const value = structuredClone(program);
    mutate(value);
    assert.throws(() => assessReserveProgram(value, program, source), {
      code: "PROJECT_RESERVE_INVALID",
    });
  }
});
test("Jedes Paket expandiert ausschließlich in den Autorenjob und drei explizit abhängige Fachprüfungen", () => {
  const { program } = candidate();
  for (const pack of program.packages) {
    const tasks = reservePackageTasks(pack);
    assert.equal(tasks.length, 4);
    assert.equal(new Set(tasks.map((task) => task.key)).size, tasks.length);
    const author = tasks.find((task) => task.key === "design")!;
    assert.equal(author.roleId, pack.roleId);
    assert.deepEqual(author.dependsOn, []);
    for (const task of tasks) {
      assert.deepEqual([...task.targetIds].sort(), [...pack.targetIds].sort());
      assert.equal(task.kind, "theory");
    }
    const reviews = tasks.filter((task) => task.key !== author.key);
    assert.deepEqual(reviews.map((task) => task.roleId).sort(), [
      "balance-reviewer",
      "naming-editor",
      "rules-editor",
    ]);
    for (const review of reviews)
      assert.deepEqual(review.dependsOn, [author.key]);
    assert.ok(!tasks.some((task) => task.roleId === "review-acceptance"));
  }
});
test("Bereits belegte und stillgelegte Slots werden nicht erneut als freie Vorratsziele angeboten", () => {
  const source = skeleton();
  if (source.content.kind !== "set_skeleton")
    throw new Error("Expected skeleton");
  source.content.slots[1]!.state = "retired";
  const program = reserveCandidate(
    "project",
    hash("brief"),
    hash("sources"),
    source,
    new Set(["card:s01"]),
  )!;
  assert.ok(!Object.hasOwn(program.binding.slotHashes, "card:s01"));
  assert.ok(!Object.hasOwn(program.binding.slotHashes, "card:s02"));
  const expected = source.content.slots
    .filter((slot) => slot.state === "active" && slot.id !== "s01")
    .map((slot) => `card:${slot.id}`)
    .sort();
  assert.deepEqual(
    program.packages.flatMap((pack) => pack.targetIds).sort(),
    expected,
  );
  assert.deepEqual(Object.keys(program.binding.slotHashes).sort(), expected);
  assert.equal(
    reserveCandidate(
      "project",
      hash("brief"),
      hash("sources"),
      source,
      new Set(source.content.slots.map((slot) => `card:${slot.id}`)),
    ),
    null,
  );
});
