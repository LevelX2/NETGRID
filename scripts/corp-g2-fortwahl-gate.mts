import assert from "node:assert/strict";
export function checkHash(actual: string, expected: string, label: string) {
  assert.equal(actual, expected, `fortwahl:${label}`);
}
export function checkPermitHead(
  expected: string | undefined,
  observed: string | undefined,
) {
  assert(
    expected && /^[a-f0-9]{40}$/.test(expected),
    "fortwahl:missing_remote_permit",
  );
  assert.equal(observed, expected, "fortwahl:remote_advanced_or_unavailable");
}
type Bound = { id: string; manifestSha256: string; controllerCommit: string };
export function checkPermitIndex({
  index,
  expected,
  completed,
  limit,
}: {
  index: Partial<Bound> & {
    completedOrigins?: number;
    firstRestoreVerified?: boolean;
  };
  expected: Bound;
  completed: number;
  limit: number;
}) {
  assert(index && typeof index === "object", "fortwahl:remote_index");
  for (const field of ["id", "manifestSha256", "controllerCommit"] as const)
    assert.equal(
      index[field],
      expected[field],
      "fortwahl:remote_index_binding",
    );
  assert.equal(
    index.completedOrigins,
    completed,
    "fortwahl:remote_prefix_unpublished",
  );
  assert(
    Number.isInteger(limit) && limit > completed && limit <= 80,
    "fortwahl:bad_prefix",
  );
  if (completed === 0) assert.equal(limit, 1, "fortwahl:first_probe_only");
  else {
    assert.equal(
      index.firstRestoreVerified,
      true,
      "fortwahl:first_restore_required",
    );
    assert(
      limit - completed <= 5 && limit % 5 === 0,
      "fortwahl:batch_exceeds_checkpoint",
    );
  }
}
