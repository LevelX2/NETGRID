import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Keep operator scripts, tests and proxy configuration out of the web root.
export function accessInputs() {
  const source = (name) =>
    readFileSync(new URL("./private-access/" + name, import.meta.url));
  const template = source("contabo.conf")
    .toString("utf8")
    .replaceAll("\r\n", "\n");
  const marker = "# NETGRID_PROXY_REVISION";
  if (template.split(marker).length !== 2)
    throw Error("linux_proxy_revision_marker_invalid");
  // The response identifies the template actually loaded by nginx, even if
  // an operator has already replaced the file on disk without reloading.
  const revision = createHash("sha256").update(template).digest("hex");
  const config = template.replace(
    marker,
    "add_header X-Netgrid-Proxy " + revision + " always;",
  );
  return {
    "private-access/_netgrid_login.html": source("_netgrid_login.html"),
    "private-access/access.js": source("access.js"),
    "private-access/access.css": source("access.css"),
    "release/contabo.conf": Buffer.from(config),
  };
}

export function packageAccess(root) {
  for (const [name, bytes] of Object.entries(accessInputs())) {
    const file = join(root, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: "wx" });
  }
}
