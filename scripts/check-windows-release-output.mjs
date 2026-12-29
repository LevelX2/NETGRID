import { createHash } from "node:crypto";
import {
  lstatSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { jobParent } from "./netgrid-work.mjs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  imagePrefix,
  prepareWindowsCardImages,
  windowsManifestBinding,
} from "./lib/windows-card-images.mjs";
import { matchesPattern } from "./check-release-product-boundary.mjs";

const scriptsRoot = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptsRoot, "..");
const policy = JSON.parse(
  readFileSync(path.join(scriptsRoot, "release-product-boundary.json"), "utf8"),
);

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (process.argv.includes("--self-test")) runSelfTest();
  else {
    const artifactRoot = path.resolve(
      repositoryRoot,
      optionValue("--artifact") ?? "output/windows-release",
    );
    const { images, selection } = await prepareWindowsCardImages(policy);
    const findings = auditArtifact(artifactRoot, policy, images, selection);
    if (findings.length > 0) {
      process.stderr.write(
        `WINDOWS_RELEASE_OUTPUT_FAIL\n${findings.map((entry) => `- ${entry}`).join("\n")}\n`,
      );
      process.exitCode = 1;
    } else process.stdout.write("WINDOWS_RELEASE_OUTPUT_CHECK_OK\n");
  }
}

export function auditArtifact(root, releasePolicy, images, selection) {
  const findings = [];
  const entries = collectEntries(root);
  const files = entries.filter((entry) => !entry.directory);
  for (const entry of entries) {
    if (entry.symbolicLink)
      findings.push(`${entry.path}: symbolischer Link ist nicht eigenständig`);
    if (entry.directory) continue;
    if (
      !(releasePolicy.artifactAllowedPatterns ?? []).some((pattern) =>
        matchesPattern(entry.path, pattern),
      )
    )
      findings.push(`${entry.path}: nicht im positiven Artefaktvertrag`);
    const forbidden = (releasePolicy.forbiddenArtifactPatterns ?? []).find(
      (pattern) => matchesPattern(entry.path, pattern),
    );
    if (forbidden)
      findings.push(`${entry.path}: verletzt Artefaktverbot ${forbidden}`);
  }

  const allowedData = new Set(
    releasePolicy.classifications
      .filter((entry) =>
        ["product_runtime", "product_optional"].includes(entry.id),
      )
      .flatMap((entry) => entry.paths ?? [])
      .filter((entry) => !entry.endsWith(".webp"))
      .map((entry) => `app/${entry}`),
  );
  for (const { path: file } of files) {
    if (file.startsWith("app/data/") && !allowedData.has(file))
      findings.push(`${file}: Datendatei ist nicht positiv freigegeben`);
    if (file.startsWith(imagePrefix) && !images.has(file))
      findings.push(`${file}: nicht registriertes Kartenbild`);
  }

  const requiredFiles = [
    "app/apps/web/server.js",
    "app/server.mjs",
    "app/maintenance-auth.mjs",
    "app/storage-admin.mjs",
    "app/node_modules/sharp/package.json",
    "app/node_modules/@img/sharp-win32-x64/package.json",
    "config/runtime.env.example",
    "product-layout.json",
    "product-manifest.json",
  ];
  const filePaths = new Set(files.map((entry) => entry.path));
  for (const required of requiredFiles)
    if (!filePaths.has(required))
      findings.push(`${required}: Pflichtdatei fehlt`);

  const manifestPath = path.join(root, "product-manifest.json");
  if (filePaths.has("product-manifest.json")) {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (manifest.schemaVersion !== "netgrid-product-manifest-v1")
      findings.push("product-manifest.json: unbekannte Schemaversion");
    const expectedByPath = new Map(
      manifest.files.map((entry) => [entry.path, entry]),
    );
    if (expectedByPath.size !== manifest.files.length)
      findings.push("product-manifest.json: doppelte Pfade");
    for (const [file, image] of images) {
      if (
        !filePaths.has(file) ||
        expectedByPath.get(file)?.sha256 !== image.sha256 ||
        expectedByPath.get(file)?.bytes !== image.byteSize ||
        !sameRecord(
          expectedByPath.get(file)?.cardImage,
          windowsManifestBinding(image),
        )
      )
        findings.push(`${file}: Pflichtbild fehlt oder Prüfsumme falsch`);
    }
    const actual = files.filter(
      (entry) => entry.path !== "product-manifest.json",
    );
    if (
      expectedByPath.size !== actual.length ||
      actual.some((entry) => {
        const expected = expectedByPath.get(entry.path);
        return (
          !expected ||
          (!images.has(entry.path) && Object.hasOwn(expected, "cardImage")) ||
          expected.bytes !== entry.bytes ||
          expected.sha256 !== sha256(entry.absolute)
        );
      })
    )
      findings.push("product-manifest.json: Inventar oder Hashes weichen ab");
  }

  const runtimeExample = path.join(root, "config", "runtime.env.example");
  if (filePaths.has("config/runtime.env.example")) {
    const source = readFileSync(runtimeExample, "utf8");
    if (!source.includes("NETGRID_RUNTIME_PROFILE=release"))
      findings.push("runtime.env.example: Releaseprofil fehlt");
    if (!source.includes("NETGRID_DATA_ROOT="))
      findings.push("runtime.env.example: externer Datenroot fehlt");
    if (!source.includes("NETGRID_ACCOUNT_ACCESS_MODE=simple"))
      findings.push("runtime.env.example: lokaler Kontomodus fehlt");
  }
  const productLayoutPath = path.join(root, "product-layout.json");
  if (filePaths.has("product-layout.json")) {
    const layout = JSON.parse(readFileSync(productLayoutPath, "utf8"));
    if (!sameRecord(layout.cardImages, selection))
      findings.push("product-layout.json: Bildauswahl weicht ab");
    if (layout.schemaVersion !== "netgrid-product-layout-v2")
      findings.push("product-layout.json: unbekannte Schemaversion");
    if (
      layout.product?.displayVersion !== "V1.0" ||
      layout.product?.productVersion !== "1.0" ||
      !/^1\.0\.\d+$/.test(layout.product?.installerVersion ?? "") ||
      !Number.isInteger(layout.product?.buildNumber) ||
      !/^[0-9a-f]{40}$/i.test(layout.product?.commit ?? "") ||
      !/^[0-9a-f]{10}$/i.test(layout.product?.commitShort ?? "") ||
      typeof layout.product?.commitTimestamp !== "string" ||
      typeof layout.product?.sourceDirty !== "boolean"
    )
      findings.push("product-layout.json: Produktidentität ist unvollständig");
  }
  return findings;
}

function sameRecord(a, b) {
  return (
    a != null &&
    b != null &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(b).every((key) => a[key] === b[key])
  );
}

function collectEntries(root) {
  const result = [];
  visit(root);
  return result.sort((left, right) => left.path.localeCompare(right.path));

  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      const relative = slash(path.relative(root, absolute));
      const stats = lstatSync(absolute);
      result.push({
        absolute,
        path: relative,
        directory: stats.isDirectory(),
        symbolicLink: stats.isSymbolicLink(),
        bytes: stats.isFile() ? stats.size : undefined,
      });
      if (stats.isDirectory()) visit(absolute);
    }
  }
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function runSelfTest() {
  const root = mkdtempSync(
    path.join(jobParent("Releases") ?? tmpdir(), "netgrid-release-audit-"),
  );
  try {
    const image = "app/netgrid-images/generated-sample/test-en.webp";
    const selection = { releaseTag: "synthetic", bindings: 1, byteSize: 23 };
    const imageEntry = {
      id: 1,
      printingId: "sample",
      bindingLanguage: "en",
      family: "sample",
      logicalPath: "generated-sample/test-en.webp",
      byteSize: 23,
    };
    const minimalFiles = {
      [image]: "synthetic image content",
      "app/apps/web/server.js": "web\n",
      "app/server.mjs": "server\n",
      "app/maintenance-auth.mjs": "maintenance auth\n",
      "app/storage-admin.mjs": "storage admin\n",
      "app/node_modules/sharp/package.json": "{}\n",
      "app/node_modules/@img/sharp-win32-x64/package.json": "{}\n",
      "config/runtime.env.example":
        "NETGRID_RUNTIME_PROFILE=release\nNETGRID_DATA_ROOT=C:\\\\ProgramData\\\\NETGRID\nNETGRID_ACCOUNT_ACCESS_MODE=simple\n",
      "product-layout.json": `${JSON.stringify({
        schemaVersion: "netgrid-product-layout-v2",
        cardImages: selection,
        product: {
          displayVersion: "V1.0",
          productVersion: "1.0",
          installerVersion: "1.0.123",
          buildNumber: 123,
          commit: "0123456789abcdef0123456789abcdef01234567",
          commitShort: "0123456789",
          commitTimestamp: "2026-09-04T12:00:00+02:00",
          sourceDirty: false,
        },
      })}\n`,
    };
    for (const [relative, content] of Object.entries(minimalFiles)) {
      const target = path.join(root, relative);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, content, "utf8");
    }
    const files = Object.keys(minimalFiles)
      .sort((left, right) => left.localeCompare(right))
      .map((relative) => {
        const absolute = path.join(root, relative);
        return {
          path: relative,
          ...(relative === image
            ? { cardImage: windowsManifestBinding(imageEntry) }
            : {}),
          bytes: readFileSync(absolute).byteLength,
          sha256: sha256(absolute),
        };
      });
    writeFileSync(
      path.join(root, "product-manifest.json"),
      JSON.stringify({
        schemaVersion: "netgrid-product-manifest-v1",
        hashAlgorithm: "sha256",
        files,
      }),
      "utf8",
    );
    const images = new Map([
      [image, { ...imageEntry, sha256: sha256(path.join(root, image)) }],
    ]);
    if (auditArtifact(root, policy, images, selection).length !== 0)
      throw new Error("release_output_selftest_positive_failed");
    // Even a self-consistent product manifest cannot omit, swap or add images.
    const missing = imagePrefix + "de/rendered/full/missing.webp";
    for (const [expected, diagnostic] of [
      [
        new Map([...images, [missing, { sha256: "0".repeat(64) }]]),
        missing + ": Pflichtbild",
      ],
      [new Map([[image, { sha256: "0".repeat(64) }]]), image + ": Pflichtbild"],
      [new Map(), image + ": nicht registriertes Kartenbild"],
    ]) {
      if (
        !auditArtifact(root, policy, expected, selection).some((message) =>
          message.startsWith(diagnostic),
        )
      )
        throw new Error(
          "release_output_selftest_card_images_failed:" + diagnostic,
        );
    }
    const altered = JSON.parse(
      readFileSync(path.join(root, "product-manifest.json"), "utf8"),
    );
    altered.files.find((row) => row.path === image).cardImage.printingId =
      "wrong";
    writeFileSync(
      path.join(root, "product-manifest.json"),
      JSON.stringify(altered),
    );
    if (
      !auditArtifact(root, policy, images, selection).some((v) =>
        v.startsWith(image + ": Pflichtbild"),
      )
    )
      throw new Error("release_output_selftest_binding_failed");
    altered.files.find((row) => row.path === image).cardImage =
      windowsManifestBinding(imageEntry);
    writeFileSync(
      path.join(root, "product-manifest.json"),
      JSON.stringify(altered),
    );
    if (
      !auditArtifact(root, policy, images, {
        ...selection,
        releaseTag: "wrong",
      }).some((v) => v.startsWith("product-layout.json: Bildauswahl"))
    )
      throw new Error("release_output_selftest_selection_failed");
    const forbidden = path.join(root, "app", "data", "runtime", "test.sqlite");
    mkdirSync(path.dirname(forbidden), { recursive: true });
    writeFileSync(forbidden, "sqlite", "utf8");
    const forbiddenFindings = auditArtifact(root, policy, images, selection);
    if (
      !forbiddenFindings.includes(
        `${slash(path.relative(root, forbidden))}: verletzt Artefaktverbot **/*.sqlite`,
      )
    )
      throw new Error("release_output_selftest_negative_failed");
    rmSync(path.join(root, "app", "data", "runtime"), {
      recursive: true,
      force: true,
    });
    const developmentArtifact = path.join(
      root,
      "app",
      "apps",
      "web",
      "node_modules",
      "example",
      "docs",
      "guide.md",
    );
    mkdirSync(path.dirname(developmentArtifact), { recursive: true });
    writeFileSync(developmentArtifact, "development documentation", "utf8");
    const developmentFindings = auditArtifact(root, policy, images, selection);
    if (
      !developmentFindings.includes(
        `${slash(path.relative(root, developmentArtifact))}: verletzt Artefaktverbot app/**/node_modules/**/docs/**`,
      )
    )
      throw new Error("release_output_selftest_development_artifact_failed");
    process.stdout.write("WINDOWS_RELEASE_OUTPUT_SELFTEST_OK\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function optionValue(name) {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

function slash(value) {
  return value.replaceAll(path.sep, "/");
}
