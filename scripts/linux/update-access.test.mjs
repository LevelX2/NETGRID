import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { accessInputs, packageAccess } from "./build-access.mjs";
import {
  checkPublicAccess,
  proxyRevision,
  readAccess,
} from "./update-access.mjs";

const inputs = accessInputs();
const config = inputs["release/contabo.conf"];
const files = new Map(
  ["_netgrid_login.html", "access.js", "access.css"].map((name) => [
    name,
    inputs["private-access/" + name],
  ]),
);
const expected = { files, revision: proxyRevision(config, config) };

test("the Linux package contains exactly the public access files and a separate proxy template", (t) => {
  const root = mkdtempSync(join(tmpdir(), "netgrid-access-test-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  packageAccess(root);
  assert.deepEqual(
    readdirSync(join(root, "private-access")).sort(),
    [...files.keys()].sort(),
  );
  for (const [file, bytes] of files) {
    const source = readFileSync(
      new URL("./private-access/" + file, import.meta.url),
    );
    assert.ok(bytes.equals(source));
    assert.ok(readFileSync(join(root, "private-access", file)).equals(source));
  }
  const installed = join(root, "release/contabo.conf");
  assert.ok(readFileSync(installed).equals(config));
  for (const text of [
    config.toString(),
    readFileSync(
      new URL("./private-access/nginx.conf", import.meta.url),
      "utf8",
    ),
  ]) {
    assert.equal(
      text.match(/root \/opt\/netgrid\/current\/private-access;/g)?.length,
      2,
    );
    assert.ok(!text.includes("root /opt/netgrid/private-access;"));
    assert.ok(text.includes("/api/account/(login|register|"));
  }
  // The actual file owner, POSIX protection and O_NOFOLLOW checks run in Linux CI.
  if (process.platform === "linux") {
    const owner = process.getuid();
    assert.deepEqual(readAccess(root, installed, owner), expected);
    writeFileSync(join(root, "private-access/access.js"), "");
    assert.throws(
      () => readAccess(root, installed, owner),
      /update_access_mismatch access.js/,
    );
  }
});

test("the public HTTPS host accepts local locations and HTTP keeps mail ACME", () => {
  const text = config.toString("utf8");
  const servers = text.match(/^  server \{\n[\s\S]*?^  \}$/gm);
  const local = "include /etc/netgrid/nginx-server.d/*.conf;";
  assert.equal(text.split(local).length, 2);
  const hosts = servers.filter((block) => block.includes(local));
  assert.equal(hosts.length, 1);
  assert.match(hosts[0], /^    server_name netgrid-game\.de;$/m);
  assert.match(hosts[0], /^    listen 443 ssl\b/m);
  assert.match(hosts[0], /^    include \/etc\/netgrid\/nginx-server\.d\/\*\.conf;$/m);
  const virtualHosts = "include /etc/netgrid/nginx-http.d/*.conf;";
  assert.ok(text.includes(virtualHosts));
  assert.ok(servers.every((block) => !block.includes(virtualHosts)));
  const mail = servers.find((block) => block.includes(" mail.netgrid-game.de;"));
  assert.match(mail, /^    listen 80;$/m);
  assert.ok(mail.includes("location ^~ /.well-known/acme-challenge/"));
  assert.ok(mail.includes("root /var/www/netgrid-acme;"));
});

test("a stale registration route or unversioned proxy fails the on-disk check", () => {
  const stale = Buffer.from(
    config.toString().replace("login|register|", "login|"),
  );
  assert.throws(() => proxyRevision(config, stale), /update_proxy_mismatch/);
  const raw = readFileSync(
    new URL("./private-access/contabo.conf", import.meta.url),
  );
  assert.throws(() => proxyRevision(raw, raw), /update_proxy_mismatch/);
});

function serve(change = () => {}) {
  return async (url, options) => {
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    assert.equal(new URL(url).origin, "https://netgrid-game.de");
    const path = new URL(url).pathname;
    const file =
      path === "/" || path === "/account-access"
        ? "_netgrid_login.html"
        : path.slice(1);
    const type = {
      "_netgrid_login.html": "text/html; charset=utf-8",
      "access.js": "application/javascript",
      "access.css": "text/css",
    }[file];
    const page = {
      body: files.get(file),
      status: 200,
      headers: { "content-type": type, "x-netgrid-proxy": expected.revision },
    };
    change(path, page);
    return new Response(page.body, page);
  };
}

test("both login URLs, JavaScript and CSS must match the package byte for byte", async () => {
  const paths = [];
  await checkPublicAccess(
    expected,
    serve((path) => paths.push(path)),
  );
  assert.deepEqual(paths, [
    "/",
    "/account-access",
    "/access.js",
    "/access.css",
  ]);
  for (const stale of paths) {
    await assert.rejects(
      checkPublicAccess(
        expected,
        serve((path, page) => {
          if (path === stale)
            page.body = Buffer.concat([page.body, Buffer.from(" ")]);
        }),
      ),
      { message: "update_access_mismatch " + stale },
    );
  }
});

test("an inactive proxy revision, a truncated body, wrong type, redirect or network failure cannot pass", async () => {
  await assert.rejects(
    checkPublicAccess(
      expected,
      serve((path, page) => {
        if (path === "/account-access")
          page.headers["x-netgrid-proxy"] = "previous";
      }),
    ),
    /update_proxy_mismatch/,
  );
  for (const change of [
    (page) => {
      page.body = page.body.subarray(0, -1);
    },
    (page) => {
      page.headers["content-type"] = "text/html";
    },
    (page) => {
      page.status = 302;
    },
    () => {
      throw Error("untrusted response text");
    },
  ]) {
    await assert.rejects(
      checkPublicAccess(
        expected,
        serve((path, page) => {
          if (path === "/access.js") change(page);
        }),
      ),
      { message: "update_access_mismatch /access.js" },
    );
  }
});
