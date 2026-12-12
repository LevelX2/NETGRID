import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

// Do not mix package internals with another copy of their public exports.
// Propagate source-only execution through fixtures, including cyclic imports.
export function aiTestImports(root) {
  const imports = new Set();
  const tests = [];
  const sources = new Set();
  const parents = new Map();
  for (const relative of globSync("src/**/*.ts", { cwd: root })) {
    const file = path.resolve(root, relative);
    if (file.endsWith(".test.ts")) tests.push(file);
    const code = readFileSync(file, "utf8");
    if (/\bvi\b|\bspyOn\b/.test(code)) sources.add(file);
    for (const { fileName } of ts.preProcessFile(code, true, true)
      .importedFiles) {
      if (fileName.startsWith("@netgrid/")) imports.add(fileName);
      if (!fileName.startsWith(".") || fileName.endsWith(".json")) continue;
      const target = path.resolve(path.dirname(file), fileName);
      if (!target.startsWith(path.join(root, "src") + path.sep)) {
        sources.add(file);
        continue;
      }
      const base = target.replace(/\.[jt]s$/, "");
      for (const key of [base + ".ts", path.join(base, "index.ts")]) {
        if (!parents.has(key)) parents.set(key, []);
        parents.get(key).push(file);
      }
    }
  }
  for (const file of sources) {
    for (const parent of parents.get(file) ?? []) sources.add(parent);
  }
  const bundled = tests
    .filter((file) => !sources.has(file))
    .map((file) => path.relative(root, file).replaceAll("\\", "/"));
  return { bundled, imports: [...imports].sort() };
}
