import { readFile } from "node:fs/promises";
import { createPrivateDiagnosticReceiver } from "./private-diagnostic-receiver";

function required(name: string): string {
  const value = process.env[`NETGRID_DIAG_RECEIVER_${name}`];
  if (!value) throw new Error("Missing private receiver configuration");
  return value;
}
function optionalNumber(name: string): number | undefined {
  const value = process.env[`NETGRID_DIAG_RECEIVER_${name}`];
  if (value === undefined) return undefined;
  if (!/^[0-9]+$/.test(value)) throw new Error("Invalid private receiver limits");
  return Number(value);
}
async function main() {
  const port = Number(required("PORT"));
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid receiver port");
  const host = required("HOST");
  const maxBytes = optionalNumber("MAX_BYTES");
  const maxReports = optionalNumber("MAX_REPORTS");
  const requestsPerMinute = optionalNumber("REQUESTS_PER_MINUTE");
  const retentionMinutes = optionalNumber("RETENTION_MINUTES");
  const server = await createPrivateDiagnosticReceiver({
    recipient: required("RECIPIENT"),
    storageDir: required("STORAGE_DIR"),
    writerTokenSha256: required("WRITER_TOKEN_SHA256"),
    analystTokenSha256: required("ANALYST_TOKEN_SHA256"),
    tls: {
      cert: await readFile(required("TLS_CERT_FILE")),
      key: await readFile(required("TLS_KEY_FILE")),
    },
    ...(maxBytes === undefined ? {} : { maxBytes }),
    ...(maxReports === undefined ? {} : { maxReports }),
    ...(requestsPerMinute === undefined ? {} : { requestsPerMinute }),
    ...(retentionMinutes === undefined ? {} : { retentionMs: retentionMinutes * 60_000 }),
  });
  server.on("error", () => {
    console.error("Private diagnostic receiver could not listen");
    process.exitCode = 1;
    server.close();
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => server.close());
  }
  server.listen(port, host, () => console.log("Private diagnostic receiver ready (HTTPS)"));
}
void main().catch(() => {
  // Do not write TLS paths, secrets, report contents, or request details to logs.
  console.error("Private diagnostic receiver configuration or storage failed");
  process.exitCode = 1;
});
