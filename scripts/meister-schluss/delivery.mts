import assert from "node:assert/strict";
import { once } from "node:events";
import type { Arm, Packed } from "./evidence.mts";

// Sending only queues the bytes. Keep the IPC channel alive until the
// coordinator confirms the verified journal's SQLite commit.
export async function deliver(arm: Arm, record: Packed) {
  const saved = once(process, "message");
  process.send!({ arm, record });
  const [ack] = await saved;
  assert.deepEqual(
    ack,
    { saved: arm, digest: record.digest },
    "meister:journal_ack",
  );
}
