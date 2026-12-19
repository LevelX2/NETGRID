import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkHash,
  checkPermitHead,
  checkPermitIndex,
} from "./corp-g2-fortwahl-gate.mts";
const head = "a".repeat(40),
  next = "b".repeat(40),
  bound = {
    id: "g2-fortwahl",
    manifestSha256: "c".repeat(64),
    controllerCommit: head,
  };
test("corrupt plan digest fails before play", () =>
  assert.throws(
    () => checkHash("bad", "good", "plan_file_hash"),
    /plan_file_hash/,
  ));
test("definition differs after restore", () =>
  assert.throws(
    () => checkHash("new", "original", "definition_changed"),
    /definition_changed/,
  ));
test("missing or advanced remote blocks next prefix", () => {
  assert.throws(
    () => checkPermitHead(undefined, head),
    /missing_remote_permit/,
  );
  assert.throws(() => checkPermitHead(head, next), /remote_advanced/);
  checkPermitHead(head, head);
});
test("only the first origin until a cold restore and matching remote acknowledgments", () => {
  const zero = { ...bound, completedOrigins: 0, firstRestoreVerified: false };
  checkPermitIndex({ index: zero, expected: bound, completed: 0, limit: 1 });
  assert.throws(
    () =>
      checkPermitIndex({
        index: zero,
        expected: bound,
        completed: 0,
        limit: 5,
      }),
    /first_probe_only/,
  );
  assert.throws(
    () =>
      checkPermitIndex({
        index: zero,
        expected: bound,
        completed: 1,
        limit: 5,
      }),
    /remote_prefix_unpublished/,
  );
  const one = { ...zero, completedOrigins: 1 };
  assert.throws(
    () =>
      checkPermitIndex({ index: one, expected: bound, completed: 1, limit: 5 }),
    /first_restore_required/,
  );
  checkPermitIndex({
    index: { ...one, firstRestoreVerified: true },
    expected: bound,
    completed: 1,
    limit: 5,
  });
});
