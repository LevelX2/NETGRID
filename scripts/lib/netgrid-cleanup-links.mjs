// Read-only link inventory for the PowerShell cleanup. Never follows a link.
import {
  readdirSync,
  readlinkSync,
  existsSync,
  readFileSync,
  lstatSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export function inventoryDependencyLinks(worktrees) {
  const normalize = (value) => path.resolve(value).toLowerCase();
  const roots = worktrees.map((tree) => normalize(tree.worktree));
  const inside = (value, root) =>
    value === root || value.startsWith(root + path.sep);
  const links = [];

  for (const tree of worktrees) {
    const owner = path.resolve(tree.worktree);
    if (!existsSync(owner)) continue;
    const modules = [path.join(owner, "node_modules")];
    for (const area of ["apps", "packages", "tools"]) {
      const directory = path.join(owner, area);
      if (!existsSync(directory)) continue;
      for (const item of readdirSync(directory, { withFileTypes: true })) {
        if (item.isSymbolicLink())
          throw new Error(
            `Linked workspace area: ${path.join(directory, item.name)}`,
          );
        if (item.isDirectory())
          modules.push(path.join(directory, item.name, "node_modules"));
      }
    }
    const pending = modules.filter(existsSync);
    while (pending.length) {
      const directory = pending.pop();
      // Include a node_modules root that is itself a junction.
      if (lstatSync(directory).isSymbolicLink()) {
        const target = path.resolve(
          path.dirname(directory),
          readlinkSync(directory),
        );
        if (
          !inside(normalize(target), normalize(owner)) &&
          roots.some((root) => inside(normalize(target), root))
        ) {
          links.push({ owner, path: directory, target });
        }
        continue;
      }
      for (const item of readdirSync(directory, { withFileTypes: true })) {
        if (item.isDirectory() || item.isSymbolicLink())
          pending.push(path.join(directory, item.name));
      }
    }
  }

  return links;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const inputFile = process.argv[2];
  if (!inputFile) throw new Error("NETGRID_CLEANUP_MISSING_INPUT_FILE");
  const links = inventoryDependencyLinks(
    JSON.parse(readFileSync(inputFile, "utf8")),
  );
  // ASCII JSON also works through Windows PowerShell 5.1's native pipeline.
  process.stdout.write(
    JSON.stringify(links).replace(
      /[^\x00-\x7f]/g,
      (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
    ),
  );
}
