import path from "node:path";
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { artworkCatalog } from "./art-assets.ts";
import {
  studioAssetWorkspace,
  studioGeneratedFile,
  studioLocalTextPath,
} from "./asset-workspace.ts";
import { ensure } from "./validation.ts";
import type { CardProduction } from "./production-contract.ts";

const relative = "docs/ui-designsets/maintenance-window-studio/art";
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");

/** Adopt generated originals into the selected local draft without Git integration. */
export function publishDraftIllustration(
  p: CardProduction,
  assetId: string,
): string[] {
  const workspace = studioAssetWorkspace(p.sourceRepository);
  ensure(
    workspace.mode === "draft",
    "STUDIO_ASSET_DRAFT_REQUIRED",
    "Illustrationsproduktion benötigt eine gewählte lokale Arbeitsfassung.",
    409,
  );
  ensure(
    path.resolve(p.workspace) === path.resolve(p.jobDirectory, "illustration"),
    "PRODUCTION_ART_WORKSPACE",
    "Illustrationsauftrag ist nicht an seinen eigenen Ordner gebunden.",
    409,
  );
  const source = path.join(p.workspace, relative);
  const catalog = artworkCatalog(source);
  const art = catalog.assets.find((a) => a.id === assetId);
  const content = p.artifact.content;
  ensure(
    content.kind === "card" &&
      art &&
      art.cardId === p.artifact.artifactId &&
      art.artifactHash === p.artifact.hash &&
      art.title.de === content.texts.de.title &&
      art.title.en === content.texts.en.title,
    "PRODUCTION_ART_BINDING",
    "Illustration gehört nicht zur freigegebenen Kartenrevision.",
    409,
  );
  const writes: { file: string; bytes: Buffer }[] = [];
  const manifests: { file: string; bytes: Buffer }[] = [];
  for (const suffix of ["", "type-variants"]) {
    const input = path.join(source, suffix, "manifest.json");
    if (!existsSync(input)) continue;
    const collection = JSON.parse(readFileSync(input, "utf8"));
    const entries = collection.assets.filter(
      (a: { id: string; cardId: string; artifactHash: string }) =>
        suffix
          ? a.cardId === art.cardId && a.artifactHash === art.artifactHash
          : a.id === art.id,
    );
    if (!entries.length) continue;
    const directory = workspace.draftOutputPath(
      path.posix.join(relative, suffix),
    );
    const destination = studioGeneratedFile(
      workspace,
      directory,
      "manifest.json",
    );
    const original = studioLocalTextPath(
      p.sourceRepository,
      path.posix.join(relative, suffix, "manifest.json"),
    );
    const target = existsSync(destination)
      ? JSON.parse(readFileSync(destination, "utf8"))
      : JSON.parse(readFileSync(original, "utf8"));
    // Existing selected originals retain their local prompt metadata. The
    // illustration bytes continue to be resolved from the immutable selection.
    if (!existsSync(destination))
      for (const existing of target.assets) {
        const file = studioGeneratedFile(
          workspace,
          directory,
          existing.promptFile,
        );
        const originalPrompt = studioLocalTextPath(
          p.sourceRepository,
          path.posix.join(relative, suffix, existing.promptFile),
        );
        const bytes = readFileSync(originalPrompt);
        writes.push({ file, bytes });
      }
    for (const entry of entries) {
      ensure(
        !target.assets.some(
          (a: { id: string; cardId: string }) =>
            a.id === entry.id && a.cardId !== entry.cardId,
        ),
        "PRODUCTION_ART_COLLISION",
        "Bildkennung gehört bereits zu einer anderen Karte.",
        409,
      );
      for (const name of [entry.file, entry.promptFile]) {
        ensure(
          typeof name === "string" && path.basename(name) === name,
          "PRODUCTION_ART_PATH",
          "Ungültiger Illustrationspfad.",
          422,
        );
        const file = studioGeneratedFile(workspace, directory, name);
        const bytes = readFileSync(path.join(source, suffix, name));
        ensure(
          !existsSync(file) || hash(readFileSync(file)) === hash(bytes),
          "PRODUCTION_ART_COLLISION",
          "Vorhandenes Motiv darf nicht überschrieben werden.",
          409,
        );
        writes.push({ file, bytes });
      }
    }
    target.assets = [
      ...target.assets.filter(
        (a: { id: string }) =>
          !entries.some((e: { id: string }) => e.id === a.id),
      ),
      ...entries,
    ];
    manifests.push({
      file: destination,
      bytes: Buffer.from(JSON.stringify(target, null, 2) + "\n"),
    });
  }
  ensure(
    manifests.length > 0,
    "PRODUCTION_ART_MISSING",
    "Primäre Illustration fehlt.",
    422,
  );
  const planned = new Map<string, Buffer>();
  for (const { file, bytes } of writes) {
    const prior = planned.get(file);
    ensure(
      !prior || prior.equals(bytes),
      "PRODUCTION_ART_COLLISION",
      "Motivdateien verschiedener Bindungen kollidieren.",
      409,
    );
    planned.set(file, bytes);
  }
  // All bindings and destinations are validated before the first write.
  for (const { file, bytes } of [...writes, ...manifests]) {
    mkdirSync(path.dirname(file), { recursive: true });
    const temporary = studioGeneratedFile(
      workspace,
      path.dirname(file),
      path.basename(file) + "." + randomUUID() + ".tmp",
    );
    writeFileSync(temporary, bytes, { flag: "wx" });
    renameSync(temporary, file);
  }
  return [...writes, ...manifests].map((x) =>
    path.relative(p.sourceRepository, x.file).split(path.sep).join("/"),
  );
}
