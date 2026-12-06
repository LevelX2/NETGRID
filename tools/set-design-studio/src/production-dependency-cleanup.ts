import { lstatSync, readdirSync, unlinkSync } from "node:fs";
import path from "node:path";
import { ensure } from "./validation.ts";

/** A failed checkout may contain only part of its package manifests.
 * Detach actual temporary links without traversing their shared targets. */
export function removeTemporaryProductionDependencies(production: {
  workspace: string;
}): void {
  const workspace = path.resolve(production.workspace);
  const directories = [
    path.join(workspace, "node_modules"),
    path.join(workspace, "tools/set-design-studio/node_modules"),
  ];
  for (const area of ["apps", "packages"]) {
    const directory = path.join(workspace, area);
    const stat = lstatSync(directory, { throwIfNoEntry: false });
    if (!stat) continue;
    ensure(
      stat.isDirectory() && !stat.isSymbolicLink(),
      "PRODUCTION_DEPENDENCIES_CLEANUP_PATH",
      "Temporäre Paketquellen liegen nicht in einer eigenen Arbeitskopie.",
      409,
    );
    for (const entry of readdirSync(directory, { withFileTypes: true }))
      if (entry.isDirectory() && !entry.isSymbolicLink())
        directories.push(path.join(directory, entry.name, "node_modules"));
  }
  const detach = (file: string): boolean => {
    ensure(
      path.resolve(file).startsWith(workspace + path.sep),
      "PRODUCTION_DEPENDENCIES_CLEANUP_PATH",
      "Abhängigkeiten-Verknüpfung liegt außerhalb der temporären Arbeitskopie.",
      409,
    );
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (stat?.isSymbolicLink()) {
      unlinkSync(file);
      return true;
    }
    return false;
  };
  for (const directory of directories) {
    if (detach(directory)) continue;
    if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory())
      continue;
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (detach(file)) continue;
      if (entry.name.startsWith("@") && entry.isDirectory())
        for (const dependency of readdirSync(file))
          detach(path.join(file, dependency));
    }
  }
}
