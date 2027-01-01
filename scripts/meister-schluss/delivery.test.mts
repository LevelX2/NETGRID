import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";

test("the worker waits for the matching durable receipt before closing IPC", async () => {
  for (const digest of ["wrong", "expected"]) {
    const child = spawn(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "-e",
        `
      import { deliver } from "./scripts/meister-schluss/delivery.mts";
      await deliver("reference", {digest:"expected",payload:Buffer.alloc(4194304)});
      process.disconnect();
    `,
      ],
      {
        serialization: "advanced",
        windowsHide: true,
        stdio: ["ignore", "ignore", "pipe", "ipc"],
      },
    );
    let stderr = "";
    child.stderr!.on("data", (chunk) => {
      stderr += chunk;
    });
    const closed = once(child, "close");
    const [message] = await Promise.race([once(child, "message"), closed]);
    assert.equal(message?.record?.payload.length, 4194304);
    child.send({ saved: "reference", digest });
    const [code] = await closed;
    if (digest === "expected") assert.equal(code, 0, stderr);
    else {
      assert.notEqual(code, 0);
      assert.match(stderr, /journal_ack/);
    }
  }
});
