import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

// vi.fn and vi.restoreAllMocks touch no module, so their files can use the
// bundle. Every other vi call keeps the original sources.
export function replacesModules(code) {
  return /\bspyOn\b|\bvi\b(?!\s*\.\s*(?:fn|restoreAllMocks)\b)/.test(
    code.replace(/import\s*\{[^}]*\}\s*from\s*["']vitest["'];?/g, ""),
  );
}

// Do not mix package internals with another copy of their public exports.
// Propagate source-only execution through fixtures, including cyclic imports.
export function aiTestImports(root) {
  const imports = new Set();
  const tests = [];
  const entries = new Map();
  const engine = path.resolve(root, "../engine/src") + path.sep;
  const shared = path.resolve(root, "../shared/src") + path.sep;
  const engineFixtures = path.join(engine, "test-fixtures") + path.sep;
  const workspaceTests = path.resolve(root, "../../tests") + path.sep;
  const isFixture = (file) =>
    file.startsWith(engineFixtures) || file.startsWith(workspaceTests);
  const local = path.join(root, "src") + path.sep;
  const sources = new Set();
  const parents = new Map();
  const files = new Set(
    globSync("src/**/*.ts", { cwd: root }).map((relative) =>
      path.resolve(root, relative),
    ),
  );
  // Visit imported helpers too. The Set schedules each dependency only once.
  for (const file of files) {
    const isTestModule =
      isFixture(file) || /\.test(?:-support)?\.ts$/.test(file);
    if (file.startsWith(local) && file.endsWith(".test.ts")) tests.push(file);
    const code = readFileSync(file, "utf8");
    if (
      replacesModules(code) ||
      (!isTestModule && /import\.meta|__dirname|__filename/.test(code))
    )
      sources.add(file);
    for (const { fileName } of ts.preProcessFile(code, true, true)
      .importedFiles) {
      if (fileName.startsWith("@netgrid/")) imports.add(fileName);
      if (!fileName.startsWith(".") || fileName.endsWith(".json")) continue;
      const target = path.resolve(path.dirname(file), fileName);
      const base = target.replace(/\.[jt]s$/, "");
      const external =
        target.startsWith(engine) ||
        target.startsWith(shared) ||
        target.startsWith(workspaceTests);
      if (!target.startsWith(local) && !external) {
        sources.add(file);
        continue;
      }
      const entry = [base + ".ts", path.join(base, "index.ts")].find(
        (candidate) =>
          external ? existsSync(candidate) : files.has(candidate),
      );
      if (!entry || /\.(test|spec)\.ts$/.test(entry)) {
        sources.add(file);
        continue;
      }
      if (!parents.has(entry)) parents.set(entry, []);
      parents.get(entry).push(file);

      // Keep tests and support code in Vitest, including fixture-relative URLs.
      if (isFixture(entry)) {
        files.add(entry);
      } else if (isTestModule && !/\.test(?:-support)?\.ts$/.test(entry)) {
        if (!entries.has(file)) entries.set(file, []);
        entries.get(file).push(entry);
      }
    }
  }
  for (const file of sources) {
    for (const parent of parents.get(file) ?? []) sources.add(parent);
  }
  for (const [file, dependencies] of entries) {
    if (!sources.has(file)) {
      for (const entry of dependencies)
        imports.add(entry.replaceAll("\\", "/"));
    }
  }
  const bundled = tests
    .filter((file) => !sources.has(file))
    .map((file) => path.relative(root, file).replaceAll("\\", "/"));
  return { bundled, imports: [...imports].sort() };
}
