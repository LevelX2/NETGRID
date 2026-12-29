import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";
import { afterAll, expect, it } from "vitest";
import {
  captureSourceSnapshot,
  PLAYTEST_NATIVE_HINT_BUILDER_SOURCE,
  PLAYTEST_SOURCE_ROOTS,
  verifySourceArchive,
  verifySourceManifest,
} from "./set-design-playtest-source";

const temporary = mkdtempSync(
  join(tmpdir(), "netgrid-runtime-source-closure-"),
);
afterAll(() => {
  const target = resolve(temporary),
    parent = resolve(tmpdir());
  if (
    !target.startsWith(parent + sep) ||
    !target.includes("netgrid-runtime-source-closure-")
  )
    throw new Error("unsafe test cleanup target");
  rmSync(target, { recursive: true });
});
function fixture(name: string) {
  const repo = join(temporary, name);
  mkdirSync(repo);
  const write = (path: string, value: string) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), value);
  };
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: repo, stdio: "pipe" });
  git("init");
  write("source/main.ts", "export const main = 1;\n");
  write(PLAYTEST_NATIVE_HINT_BUILDER_SOURCE, "export const hint = 1;\n");
  git("add", ".");
  git(
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "commit",
    "-m",
    "fixture",
  );
  return { repo, write };
}

it("includes the native hint producer in default execution roots", () => {
  const repository = resolve(import.meta.dirname, "../..");
  const generator = join(repository, "scripts/generate-card-spec-ai-hints.mts");
  const source = ts.createSourceFile(
    generator,
    readFileSync(generator, "utf8"),
    ts.ScriptTarget.Latest,
  );
  const imports = source.statements.flatMap((statement) => {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      return [];
    const named = statement.importClause?.namedBindings;
    return named &&
      ts.isNamedImports(named) &&
      named.elements.some(
        (entry) =>
          (entry.propertyName ?? entry.name).text ===
          "buildCardSpecAiHintArtifact",
      )
      ? [statement.moduleSpecifier.text]
      : [];
  });
  expect(imports).toHaveLength(1);
  const producer = ts.resolveModuleName(
    imports[0]!,
    generator,
    {
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    },
    ts.sys,
  ).resolvedModule?.resolvedFileName;
  expect(producer).toBeDefined();
  const actual = relative(repository, producer!).split(sep).join("/");
  expect([
    PLAYTEST_NATIVE_HINT_BUILDER_SOURCE,
    PLAYTEST_SOURCE_ROOTS.includes(actual),
  ]).toEqual([actual, true]);
});
it("keeps ordinary subset snapshots valid and fails closed for an omitted required runtime source", async () => {
  const { repo } = fixture("omitted");
  const ref = await captureSourceSnapshot(
    repo,
    join(repo, "evidence"),
    [],
    ["source"],
  );
  expect(
    verifySourceManifest(repo, ref).files.map((file) => file.path),
  ).toEqual(["source/main.ts"]);
  expect(() =>
    verifySourceManifest(repo, ref, [PLAYTEST_NATIVE_HINT_BUILDER_SOURCE]),
  ).toThrow("SOURCE_REQUIRED_RUNTIME_FILE_MISSING");
  expect(() => verifySourceManifest(repo, ref, ["../outside.ts"])).toThrow(
    "UNSAFE_PATH",
  );
});
it("binds actual runtime bytes in the physical archive and rejects later producer drift", async () => {
  const { repo, write } = fixture("included");
  const ref = await captureSourceSnapshot(
    repo,
    join(repo, "evidence"),
    [PLAYTEST_NATIVE_HINT_BUILDER_SOURCE],
    ["source"],
  );
  const manifest = verifySourceManifest(repo, ref, [
    PLAYTEST_NATIVE_HINT_BUILDER_SOURCE,
  ]);
  expect(manifest.files).toHaveLength(2);
  await verifySourceArchive(
    join(repo, "evidence/source-snapshot.tar.gz"),
    manifest.files,
  );
  const producer = manifest.files.find(
    (file) => file.path === PLAYTEST_NATIVE_HINT_BUILDER_SOURCE,
  )!;
  expect(producer.bytes).toBe(readFileSync(join(repo, producer.path)).length);
  write(PLAYTEST_NATIVE_HINT_BUILDER_SOURCE, "export const hint = 2;\n");
  expect(() =>
    verifySourceManifest(repo, ref, [PLAYTEST_NATIVE_HINT_BUILDER_SOURCE]),
  ).toThrow("SOURCE_DRIFT");
});
it("retains dirty/untracked source, physical archive integrity and ordinary hash-drift checks", async () => {
  const { repo, write } = fixture("dirty");
  write("source/main.ts", "export const main = 2;\n");
  write("source/new.ts", "// untracked\n");
  const ref = await captureSourceSnapshot(
    repo,
    join(repo, "evidence"),
    [],
    ["source"],
  );
  const manifest = verifySourceManifest(repo, ref);
  expect(manifest.files.map((file) => file.path)).toEqual([
    "source/main.ts",
    "source/new.ts",
  ]);
  const corrupted = structuredClone(manifest.files);
  corrupted[0]!.sha256 = "0".repeat(64);
  await expect(
    verifySourceArchive(
      join(repo, "evidence/source-snapshot.tar.gz"),
      corrupted,
    ),
  ).rejects.toThrow("SNAPSHOT_HASH_MISMATCH");
  write("source/main.ts", "changed");
  expect(() => verifySourceManifest(repo, ref)).toThrow("SOURCE_DRIFT");
});
