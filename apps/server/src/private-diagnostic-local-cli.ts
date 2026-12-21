import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { TextDecoder } from "node:util";
import { validatePrivateDiagnostic } from "./private-diagnostic-local-import";

const maxBytes = 32 * 1024 * 1024;
async function readEnvelope(path: string): Promise<unknown> {
  const file = await open(
    path,
    constants.O_RDONLY |
      (constants.O_NOFOLLOW ?? 0) |
      (constants.O_NONBLOCK ?? 0),
  );
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size === 0 || stat.size > maxBytes)
      throw Error();
    const buffer = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(
        buffer,
        offset,
        buffer.length - offset,
        offset,
      );
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset !== stat.size) throw Error();
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        buffer.subarray(0, offset),
      ),
    ) as unknown;
  } finally {
    await file.close();
  }
}

try {
  const [file, recipient, ...extra] = process.argv.slice(2);
  if (!file || !recipient || extra.length > 0) throw Error();
  const envelope = await readEnvelope(file);
  const scopeOrProvisionalResult = validatePrivateDiagnostic(
    envelope,
    recipient,
  );
  const result =
    scopeOrProvisionalResult.status === "incomplete" &&
    scopeOrProvisionalResult.code === "build_unavailable_or_mismatch"
      ? validatePrivateDiagnostic(
          envelope,
          recipient,
          await import("./server-build-info").then(
            ({ SERVER_BUILD_INFO }) => SERVER_BUILD_INFO,
            () => undefined,
          ),
        )
      : scopeOrProvisionalResult;
  console.log(JSON.stringify(result));
  if (result.status === "rejected") process.exitCode = 1;
  else if (result.status === "incomplete") process.exitCode = 2;
} catch {
  // Avoid echoing raw JSON, private paths or engine debug output.
  console.log(
    JSON.stringify({ status: "rejected", code: "cannot_read_local_envelope" }),
  );
  process.exitCode = 1;
}
