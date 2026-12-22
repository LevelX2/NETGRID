import { execFile } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { boundedFile, protectedDirectory } from "./update-stage.mjs";

const nginxConfig = "/etc/netgrid/nginx.conf";
const routes = [
  ["/", "_netgrid_login.html", "text/html"],
  ["/account-access", "_netgrid_login.html", "text/html"],
  ["/access.js", "access.js", "application/javascript"],
  ["/access.css", "access.css", "text/css"],
];

export class AccessError extends Error {
  constructor(code, path) {
    super(code + " " + path);
    this.code = code;
  }
}

export function proxyRevision(expected, installed) {
  const marker = expected
    .toString("utf8")
    .match(/^\s*add_header X-Netgrid-Proxy ([a-f0-9]{64}) always;$/m);
  if (!marker || !expected.equals(installed))
    throw new AccessError("update_proxy_mismatch", nginxConfig);
  return marker[1];
}

// Only inspect the release as data. Never load a candidate's nginx config
// or execute its updater as root.
export function readAccess(dir, config = nginxConfig, owner = 0) {
  const files = new Map();
  let revision;
  try {
    protectedDirectory(join(dir, "release"), owner);
    revision = proxyRevision(
      boundedFile(join(dir, "release/contabo.conf"), 262144, owner),
      boundedFile(config, 262144, owner),
    );
  } catch {
    throw new AccessError("update_proxy_mismatch", nginxConfig);
  }
  const root = join(dir, "private-access");
  try {
    protectedDirectory(root, owner);
  } catch {
    throw new AccessError("update_access_mismatch", "private-access");
  }
  for (const [, file] of routes) {
    if (files.has(file)) continue;
    try {
      files.set(file, boundedFile(join(root, file), 1048576, owner));
    } catch {
      throw new AccessError("update_access_mismatch", file);
    }
  }
  return { files, revision };
}

async function matches(response, expected) {
  let offset = 0;
  for await (const chunk of response.body) {
    if (!expected.subarray(offset, offset + chunk.length).equals(chunk))
      return false;
    offset += chunk.length;
  }
  return offset === expected.length;
}

export async function checkPublicAccess({ files, revision }, request = fetch) {
  const signal = AbortSignal.timeout(10000);
  for (const [path, file, type] of routes) {
    try {
      const response = await request("https://netgrid-game.de" + path, {
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        signal,
      });
      if (
        response.status !== 200 ||
        response.headers.get("content-type")?.split(";")[0] !== type
      ) {
        await response.body?.cancel();
        throw new AccessError("update_access_mismatch", path);
      }
      if (
        type === "text/html" &&
        response.headers.get("x-netgrid-proxy") !== revision
      ) {
        await response.body?.cancel();
        throw new AccessError("update_proxy_mismatch", path);
      }
      if (!(await matches(response, files.get(file))))
        throw new AccessError("update_access_mismatch", path);
    } catch (error) {
      if (error instanceof AccessError) throw error;
      throw new AccessError("update_access_mismatch", path);
    }
  }
}

export async function verifyAccess(dir) {
  const access = readAccess(dir);
  try {
    await promisify(execFile)("/usr/sbin/nginx", ["-t", "-c", nginxConfig], {
      timeout: 15000,
    });
  } catch {
    throw new AccessError("update_proxy_mismatch", nginxConfig);
  }
  await checkPublicAccess(access);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await verifyAccess(realpathSync("/opt/netgrid/current"));
  console.log("NETGRID_ACCESS_OK");
}
