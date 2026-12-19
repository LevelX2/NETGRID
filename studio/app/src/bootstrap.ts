import { homedir } from "node:os";
import path from "node:path";
import { StudioStore } from "./store.ts";
import { importSources, loadRoles, runtimeRevision } from "./sources.ts";
import { loadCardReferences } from "./reference-cards.ts";
import { projectTargetFromBrief } from "./assignment.ts";
import { ensure } from "./validation.ts";
import type { resolveStudioPaths } from "./paths.ts";

export function openStudioStore(
  repository: string,
  sourceRepository: string,
  storage: ReturnType<typeof resolveStudioPaths>,
) {
  const bundle = importSources(sourceRepository);
  const roles = loadRoles(repository, { sourceRepository });
  const sourcePath = "docs/set-design/knowledge/set-design-defaults.md";
  const defaults = bundle.authoringSources.find(
    (entry) => entry.sourcePath === sourcePath,
  );
  ensure(
    defaults,
    "CARD_AUTHORING_SOURCE_MISSING",
    "Gemeinsame Designvorgaben fehlen im gebundenen Quellenkatalog.",
    422,
  );
  const store = new StudioStore(storage.database, bundle, roles, {
    runtimeRevision: runtimeRevision(repository),
    editionRepository: sourceRepository,
    production: {
      runtimeRepository: repository,
      workspaceRoot: storage.workspaceRoot,
      sharedWorkspace: true,
      workerRoot:
        process.platform === "win32" &&
        path.resolve(repository) ===
          path.join(storage.root, "runtime", "active")
          ? path.join(homedir(), ".codex", "worktrees")
          : storage.workspaceRoot,
    },
    cardReferences: loadCardReferences(bundle),
    projectTarget: projectTargetFromBrief(bundle.setBrief),
    designDefaults: { sourcePath, body: defaults.body, hash: defaults.hash },
  });
  return { store, bundle, roles };
}
