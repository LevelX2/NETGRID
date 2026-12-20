import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import ts from "typescript";
import {
  authoringCatalogPath,
  parseAuthoringCatalog,
} from "./authoring-sources.ts";
import { registeredSources } from "./normal-card-implementations.ts";
import { catalogFields } from "./reference-cards.ts";
import { hash } from "./sources.ts";
import { ensure, StudioError } from "./validation.ts";
import {
  basicCardTypes,
  type BasicDesignState,
  type BasicTarget,
} from "./basic-design.ts";

type RegisteredSet = { id: string; title: string };
export type CatalogCard = {
  setId: string;
  id: string;
  title: string;
  side: BasicTarget["side"];
  cardType: BasicTarget["cardType"];
  definitionId?: number;
  number?: string;
  file?: string;
  studioId?: string;
  origin: "main" | "production" | "draft";
  digest: string;
  facts: Record<string, unknown>;
};
type Inventory = { sets: RegisteredSet[]; cards: CatalogCard[] };
export type Edition = Inventory & {
  main: string;
  production?: string;
  mode: "main" | "development";
  digest: string;
};
const index = "packages/cards/src/generated/card-spec-import-index.ts";
function valid(ok: unknown, message: string): asserts ok {
  ensure(ok, "CARD_CATALOG_INVALID", message, 422);
}
function git(repository: string, args: string[], input?: string) {
  try {
    return execFileSync("git", ["-C", repository, ...args], {
      windowsHide: true,
      maxBuffer: 96 * 1024 * 1024,
      input,
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch {
    throw new StudioError(
      "CARD_CATALOG_GIT",
      "Kartenstand nicht lesbar. Git-Quelle und lokalen main-Branch prüfen (" +
        args[0] +
        ").",
      409,
    );
  }
}
function objects(repository: string, commit: string, paths: string[]) {
  if (!paths.length) return [];
  const bytes = git(
    repository,
    ["cat-file", "--batch"],
    paths.map((p) => commit + ":" + p + "\n").join(""),
  );
  let offset = 0;
  return paths.map((file) => {
    const end = bytes.indexOf(10, offset),
      head = bytes.toString("ascii", offset, end);
    const size = /^[a-f0-9]+ blob (\d+)$/.exec(head);
    valid(size, "Fehlende registrierte Quelle " + file);
    const start = end + 1;
    offset = start + Number(size[1]) + 1;
    valid(bytes[offset - 1] === 10, "Unvollständige Quelle " + file);
    return new TextDecoder("utf8", { fatal: true }).decode(
      bytes.subarray(start, offset - 1),
    );
  });
}
function inventory(repository: string, commit: string): Inventory {
  const body = objects(repository, commit, [index])[0]!;
  const syntax = ts.createSourceFile(index, body, ts.ScriptTarget.Latest);
  const registered = syntax.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .find(
      (d) => ts.isIdentifier(d.name) && d.name.text === "GENERATED_SET_SPECS",
    );
  let list = registered?.initializer;
  while (list && (ts.isAsExpression(list) || ts.isSatisfiesExpression(list)))
    list = list.expression;
  valid(
    list &&
      ts.isArrayLiteralExpression(list) &&
      list.elements.every(ts.isIdentifier),
    "Setregister fehlt oder ist nicht lesbar.",
  );
  const enabled = new Set(list.elements.map((node) => node.getText(syntax)));
  const setPaths = syntax.statements
    .filter(ts.isImportDeclaration)
    .flatMap((d) => {
      const names = d.importClause?.namedBindings;
      if (
        !names ||
        !ts.isNamedImports(names) ||
        !names.elements.some((n) => enabled.has(n.name.text))
      )
        return [];
      const name = ts.isStringLiteral(d.moduleSpecifier)
        ? d.moduleSpecifier.text
        : "";
      return /^\.\.\/sets\/[a-z0-9-]+\.set-spec$/.test(name)
        ? ["packages/cards/src/" + name.slice(3) + ".ts"]
        : [];
    });
  valid(
    setPaths.length === enabled.size && enabled.size === list.elements.length,
    "Setquellen sind nicht eindeutig gebunden.",
  );
  const refs = registeredSources(repository, body);
  valid(
    refs.every((r) =>
      /^packages\/cards\/src\/specs\/[a-z0-9-]+\/[a-z0-9_-]+\.card-spec\.ts$/.test(
        r.sourcePath,
      ),
    ),
    "Ungültiger registrierter Kartenpfad.",
  );
  const files = objects(repository, commit, [
    ...setPaths,
    ...refs.map((r) => r.sourcePath),
  ]);
  const sets = setPaths.flatMap((file, i) => {
    const entry = catalogFields(files[i]!, file, "setSpec");
    valid(
      entry.kind === "set" &&
        typeof entry.id === "string" &&
        typeof entry.name === "string",
      file,
    );
    return entry.role === "internal" || entry.status !== "active"
      ? []
      : [{ id: entry.id, title: entry.name }];
  });
  valid(
    sets.length && new Set(sets.map((s) => s.id)).size === sets.length,
    "Setregister fehlt oder ist mehrdeutig.",
  );
  const cards: CatalogCard[] = [];
  for (const [i, ref] of refs.entries()) {
    const file = ref.sourcePath,
      src = files[i + setPaths.length]!;
    const entry = catalogFields(src, file, "cardSpec");
    valid(
      entry.kind === "card" &&
        entry.definitionId === ref.cardDefinitionId &&
        Array.isArray(entry.printings) &&
        Array.isArray(entry.references),
      file,
    );
    if (entry.status !== "active") continue;
    for (const printing of entry.printings) {
      const setId = printing.setId;
      if (!sets.some((set) => set.id === setId)) continue;
      const fields = entry.text as {
        rulesText: string;
        localizations?: { de?: { title?: string; rulesText?: string } };
      };
      const de = fields.localizations?.de;
      const title = de?.title ?? entry.title;
      valid(
        typeof title === "string" &&
          typeof fields.rulesText === "string" &&
          (entry.side === "runner" || entry.side === "corp") &&
          basicCardTypes.some((type) => type === entry.cardType),
        "Unbekannte Kartendaten in " + file,
      );
      const bindings = entry.references.flatMap((r) =>
        typeof r.reference === "string" && r.reference.startsWith("studio:")
          ? [r]
          : [],
      );
      const linked =
        bindings.length === 1 && bindings[0].source === "project_ruling"
          ? /^studio:(card:[a-z0-9-]+):[a-f0-9]{64}$/.exec(
              bindings[0].reference,
            )
          : null;
      valid(!bindings.length || linked, "Uneindeutige Studio-ID in " + file);
      // Published MW illustrations already refer to the collector slot before a
      // Studio draft exists. Definition identity remains authoritative across Git.
      const slot =
        setId === "maintenance-window" &&
        /^MW-[CR]\d+$/.test(printing.collectorNumber)
          ? "card:" + printing.collectorNumber.toLowerCase()
          : "card:definition-" + entry.definitionId;
      cards.push({
        setId,
        id: linked?.[1] ?? slot,
        ...(linked ? { studioId: linked[1]! } : {}),
        definitionId: entry.definitionId,
        number: printing.collectorNumber,
        title,
        side: entry.side,
        cardType: entry.cardType as BasicTarget["cardType"],
        file,
        origin: "main",
        digest: hash(src),
        facts: {
          titleEn: entry.title,
          unique: entry.unique,
          printingId: printing.printingId,
          rules: de?.rulesText ?? fields.rulesText,
          rulesEn: fields.rulesText,
          characteristics: entry.characteristics,
          rarity: printing.rarity,
        },
      });
    }
  }
  valid(
    cards.length &&
      new Set(cards.map(key)).size === cards.length &&
      new Set(cards.map((c) => c.setId + ":" + c.id)).size === cards.length,
    "Das Kartenregister ist leer oder enthält mehrdeutige Karten.",
  );
  return { sets, cards };
}
function key(c: CatalogCard) {
  return c.setId + ":" + (c.definitionId ?? c.id);
}
export function mergeProduction(
  main: Inventory,
  base: Inventory,
  production: Inventory,
): Inventory {
  const old = new Map(base.cards.map((c) => [key(c), c])),
    next = new Map(production.cards.map((c) => [key(c), c])),
    merged = new Map(main.cards.map((c) => [key(c), c]));
  for (const id of new Set([...old.keys(), ...next.keys()])) {
    const before = old.get(id),
      after = next.get(id),
      live = merged.get(id);
    if (before?.digest === after?.digest || live?.digest === after?.digest)
      continue;
    ensure(
      live?.digest === before?.digest,
      "CARD_EDITION_CONFLICT",
      "Abweichende Änderungen in main und Produktion an " +
        id +
        ". Vor dem Entwicklungsauftrag abgleichen.",
      409,
    );
    if (after) merged.set(id, { ...after, origin: "production" });
    else merged.delete(id);
  }
  const cards = [...merged.values()];
  ensure(
    new Set(cards.map((c) => c.setId + ":" + c.id)).size === cards.length,
    "CARD_EDITION_CONFLICT",
    "Verschiedene Definitionen beanspruchen dieselbe Karten-ID.",
    409,
  );
  return {
    sets: [
      ...main.sets,
      ...production.sets.filter(
        (s) =>
          !main.sets.some((m) => m.id === s.id) &&
          cards.some((c) => c.setId === s.id),
      ),
    ],
    cards,
  };
}
export function projectSets(data: BasicDesignState, workflowId?: string) {
  const map = new Map<string, string>();
  if (workflowId) map.set(workflowId, "maintenance-window");
  for (const order of data.sessions) {
    const setId = order.set.production?.setId ?? order.production?.setId;
    if (setId) map.set(order.set.id, setId);
  }
  return map;
}
export function withDrafts(
  input: Inventory,
  data: BasicDesignState,
  workflowId?: string,
): Inventory {
  const mapping = projectSets(data, workflowId);
  const sets = [...input.sets],
    cards = new Map(input.cards.map((c) => [c.setId + ":" + c.id, c]));
  const definitions = new Map(input.cards.map((c) => [key(c), c]));
  for (const record of data.cards ?? []) {
    const sketch = record.current?.sketch;
    if (
      !sketch ||
      ["superseded", "implemented"].includes(record.status) ||
      record.production?.results.some((step) => step.stage === "implementation")
    )
      continue;
    const setId = mapping.get(record.setId) ?? record.setId;
    const id = record.targetId;
    const base =
      cards.get(setId + ":" + id) ??
      definitions.get(
        setId +
          ":" +
          (record.target?.definitionId ?? record.production?.definitionId),
      );
    if (!sets.some((s) => s.id === setId))
      sets.push({ id: setId, title: record.setTitle });
    const elaboration = record.elaboration;
    const facts = { sketch, elaboration, status: record.status };
    if (base) cards.delete(setId + ":" + base.id);
    cards.set(setId + ":" + id, {
      ...base,
      setId,
      id,
      title:
        elaboration?.kind === "card"
          ? elaboration.texts.de.title
          : sketch.workingTitle,
      side: sketch.side,
      cardType: sketch.cardType,
      origin: "draft",
      facts,
      digest: hash(JSON.stringify(facts)),
    });
  }
  return { sets, cards: [...cards.values()] };
}
export function reviewSourceCommit(
  file: string,
  main: string,
  production: string | undefined,
  changes: {
    incoming: ReadonlySet<string>;
    local: ReadonlySet<string>;
    different: ReadonlySet<string>;
  },
) {
  if (!production || !changes.incoming.has(file)) return main;
  if (!changes.local.has(file)) return production;
  ensure(
    !changes.different.has(file),
    "CARD_EDITION_CONFLICT",
    "Widersprüchliche Fachquelle in main und Produktion: " + file,
    409,
  );
  return main;
}

type GermanFace = {
  cardId: number;
  printingId: string;
  path: string;
  sha256?: string;
};
function germanFaces(repository: string, commit: string): GermanFace[] {
  const [json] = objects(repository, commit, [
    "data/card-assets/browser-display-assets.json",
  ]);
  type Printing = Pick<GermanFace, "cardId" | "printingId">;
  const manifest: {
    schemaVersion: string;
    localizedDeCardSkinData: {
      cards: (Printing & { rendered: { full: string } })[];
    };
    fullCardImageCollections: {
      data: { cards: (Printing & { de?: { file: string; sha256: string } })[] };
    }[];
  } = JSON.parse(json!);
  valid(
    manifest.schemaVersion === "browser-display-assets-v1",
    "Unbekannter Bildkatalog im Prüfstand.",
  );
  return [
    ...manifest.localizedDeCardSkinData.cards.map(
      ({ cardId, printingId, rendered }) => ({
        cardId,
        printingId,
        path: "data/card-assets/localized/de/" + rendered.full,
      }),
    ),
    ...manifest.fullCardImageCollections.flatMap(({ data }) =>
      data.cards.flatMap(({ cardId, printingId, de }) =>
        de
          ? [
              {
                cardId,
                printingId,
                path: "data/local-assets/card-images/" + de.file,
                sha256: de.sha256,
              },
            ]
          : [],
      ),
    ),
  ];
}

export class CardEditions {
  private faces?: { commit: string; entries: GermanFace[] };
  germanCardImage(edition: Edition, definitionId: number) {
    const matches = edition.cards.filter(
      (c) => c.definitionId === definitionId,
    );
    const card = matches[0];
    ensure(
      card && matches.length === 1 && card.origin !== "draft",
      "REVIEW_IMAGE_UNAVAILABLE",
      "Keine eindeutige gedruckte Karte im Prüfstand.",
      404,
    );
    const commit =
      card.origin === "production" ? edition.production : edition.main;
    valid(
      commit && /^[a-f0-9]{40}$/.test(commit),
      "Bildquelle im Prüfstand fehlt.",
    );
    if (this.faces?.commit !== commit)
      this.faces = { commit, entries: germanFaces(this.repository, commit) };
    const faces = this.faces.entries.filter(
      (f) =>
        f.cardId === definitionId && f.printingId === card.facts.printingId,
    );
    const face = faces[0];
    ensure(
      face && faces.length === 1,
      "REVIEW_IMAGE_UNAVAILABLE",
      "Deutsches Kartenbild dieser Druckfassung fehlt oder ist mehrdeutig.",
      404,
    );
    valid(
      /^data\/(?:card-assets\/localized\/de\/rendered\/full|local-assets\/card-images\/generated-[a-z-]+)\/[a-zA-Z0-9._-]+\.webp$/.test(
        face.path,
      ),
      "Ungültiger Kartenbildpfad im Prüfstand.",
    );
    const bytes = git(this.repository, ["show", commit + ":" + face.path]);
    valid(
      bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP" &&
        (!face.sha256 ||
          createHash("sha256").update(bytes).digest("hex") === face.sha256),
      "Kartenbild stimmt nicht mit dem Prüfstand überein.",
    );
    return bytes;
  }
  repository: string;
  cache = new Map<string, Inventory>();
  constructor(repository: string) {
    this.repository = repository;
  }
  read(commit: string) {
    let value = this.cache.get(commit);
    if (!value) {
      value = inventory(this.repository, commit);
      if (this.cache.size >= 3)
        this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(commit, value);
    }
    return value;
  }
  // Resolve the catalog and its documents against the same immutable commits
  // as the cards. A production checkout may be many main commits behind.
  reviewSources(edition: Edition, setId: string) {
    const { main, production } = edition;
    const base =
      production && production !== main
        ? git(this.repository, ["merge-base", main, production])
            .toString()
            .trim()
        : production;
    const changed = (a: string, b: string) =>
      new Set(
        git(this.repository, [
          "diff",
          "--no-renames",
          "--name-only",
          "-z",
          a,
          b,
          "--",
        ])
          .toString("utf8")
          .split("\0")
          .filter(Boolean),
      );
    const incoming =
      base && production && base !== production
        ? changed(base, production)
        : new Set<string>();
    const local =
      base && base !== main && incoming.size
        ? changed(base, main)
        : new Set<string>();
    const different =
      production && local.size ? changed(main, production) : new Set<string>();
    const changes = { incoming, local, different };
    const revision = (file: string) =>
      reviewSourceCommit(file, main, production, changes);
    const catalogCommit = revision(authoringCatalogPath);
    const catalogBody = objects(this.repository, catalogCommit, [
      authoringCatalogPath,
    ])[0]!;
    const catalog = parseAuthoringCatalog(catalogBody);
    const docs = catalog.documents.filter(
      (d) =>
        d.group !== "set" ||
        d.path.startsWith("docs/set-design/sets/" + setId + "/"),
    );
    const documents = docs.map((d) => ({ ...d, commit: revision(d.path) }));
    const bodies = new Map<string, string>();
    for (const commit of new Set(documents.map((d) => d.commit))) {
      const paths = documents
        .filter((d) => d.commit === commit)
        .map((d) => d.path);
      const values = objects(this.repository, commit, paths);
      paths.forEach((file, i) => bodies.set(file, values[i]!));
    }
    return [
      {
        group: "authoring-catalog",
        sourcePath: authoringCatalogPath,
        body: catalogBody,
        commit: catalogCommit,
      },
      ...documents.map((d) => {
        const body = bodies.get(d.path)!;
        ensure(
          body.trim(),
          "CARD_AUTHORING_SOURCE_EMPTY",
          "Leere Fachquelle: " + d.path,
          422,
        );
        return { group: d.group, sourcePath: d.path, body, commit: d.commit };
      }),
    ];
  }
  current(data?: BasicDesignState, workflowId?: string): Edition {
    const ref = (...args: string[]) =>
      git(this.repository, args).toString().trim();
    const main = ref("rev-parse", "--verify", "refs/heads/main^{commit}");
    const production = data
      ? ref("rev-parse", "--verify", "HEAD^{commit}")
      : undefined;
    let pool = this.read(main);
    if (production && production !== main) {
      const base = ref("merge-base", main, production);
      if (base !== production)
        pool = mergeProduction(pool, this.read(base), this.read(production));
    }
    if (data) pool = withDrafts(pool, data, workflowId);
    const mode = data ? "development" : "main";
    const digest = hash(
      JSON.stringify([
        main,
        production,
        mode,
        pool.cards.map((c) => [key(c), c.digest, c.origin]),
      ]),
    );
    return {
      ...pool,
      mode,
      main,
      ...(production ? { production } : {}),
      digest,
    };
  }
}
