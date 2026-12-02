import { createHash } from "node:crypto";
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { parse } from "smol-toml";
import ts from "typescript";
import type { Card, Role } from "./contracts.ts";
import { readExecutionDefaults } from "./execution.ts";
import { ensure } from "./validation.ts";
import {
  authoringCatalogPath,
  AUTHORING_SOURCE_INSTRUCTION,
  loadAuthoringSources,
  type AuthoringDocument,
} from "./authoring-sources.ts";

export const roleIds = [
  "coordinator",
  "designer-systems",
  "designer-experience",
  "designer-world",
  "rules-editor",
  "balance-reviewer",
  "playtest-analyst",
  "naming-editor",
  "art-director",
  "implementation",
  "set-reviewer",
  "studio-quality",
  "review-acceptance",
] as const;
const roleLabels: Record<(typeof roleIds)[number], string> = {
  coordinator: "Studioleitung",
  "designer-systems": "Design: Systeme und Deckbau",
  "designer-experience": "Design: Spielerlebnis",
  "designer-world": "Design: Welt und Setlinie",
  "rules-editor": "Regelredaktion",
  "balance-reviewer": "Balanceprüfung",
  "playtest-analyst": "Playtest und Auswertung",
  "naming-editor": "Namensredaktion",
  "art-director": "Art Direction",
  implementation: "Experimentelle Implementierung",
  "set-reviewer": "Unabhängige Setprüfung",
  "studio-quality": "Studioqualität",
  "review-acceptance": "Unabhängige Review-Abnahme",
};
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const documentPaths = [
  "docs/architecture/card-rules/wartungsfenster-pilot-card-designs.md",
  "docs/architecture/card-rules/maintenance-window-redline-failsafe-card-concepts.md",
] as const;
export type SourceBundle = {
  cards: Card[];
  setBrief: { title: string; body: string; hash: string; sourcePath: string };
  framework: string;
  authoringSources: (Omit<AuthoringDocument, "group"> & {
    group: AuthoringDocument["group"] | "authoring-catalog";
  })[];
  titles: { title: string; sourcePath: string }[];
  manifest: { path: string; hash: string }[];
  repository: string;
};
export function importSources(repository: string): SourceBundle {
  const root = realpathSync(repository);
  const authoring = loadAuthoringSources(root);
  const manifest: SourceBundle["manifest"] = [...authoring.manifest];
  const authoringSources: SourceBundle["authoringSources"] = [
    {
      group: "authoring-catalog",
      sourcePath: authoringCatalogPath,
      body: authoring.catalogBody,
      hash: hash(authoring.catalogBody),
    },
    ...authoring.documents,
  ];
  const read = (relative: string) => {
    const body = readFileSync(path.join(root, relative), "utf8").replace(
      /\r\n/g,
      "\n",
    );
    manifest.push({ path: relative, hash: hash(body) });
    return body;
  };
  const framework = read(
    "docs/architecture/card-rules/custom-expansion-design-framework.md",
  );
  const briefPath = path.join(
    root,
    "docs/set-design/sets/maintenance-window/brief.md",
  );
  const briefSource = authoring.documents.find(
    (entry) =>
      entry.sourcePath === "docs/set-design/sets/maintenance-window/brief.md",
  );
  ensure(
    briefSource,
    "SET_BRIEF_MISSING",
    "Der gemeinsame Setbrief fehlt im Quellenkatalog.",
    422,
  );
  const briefBody = briefSource.body;
  ensure(
    briefBody.length > 200,
    "SET_BRIEF_MISSING",
    "Gemeinsamer Setbrief fehlt oder ist unvollständig.",
  );
  const setBrief = {
    title: "Maintenance Window",
    body: briefBody,
    hash: hash(briefBody),
    sourcePath: briefPath,
  };
  const cards: Card[] = [];
  for (const [index, sourcePath] of documentPaths.entries()) {
    const body = read(sourcePath);
    const headings = [
      ...body.matchAll(/^## ((?:K|R)[1-6]|(?:OV-C|RL-R)[1-6]) (.+)$/gm),
    ];
    ensure(
      headings.length === 12,
      "SOURCE_CARD_COUNT",
      `${sourcePath}: genau zwölf vollständige Kandidaten erwartet, gefunden ${headings.length}.`,
    );
    const context = body.slice(0, headings[0]!.index);
    for (const [i, heading] of headings.entries()) {
      const start = heading.index!;
      const rest = body.slice(start + heading[0].length);
      const nextSection = rest.search(/^## /m);
      const end =
        nextSection === -1
          ? body.length
          : start + heading[0].length + nextSection;
      const cardBody = body.slice(start, end).trim();
      const sourceId = heading[1]!;
      let rulesText: string;
      if (index === 0) {
        const marker = "### Regeltext\n";
        const rulesStart = cardBody.indexOf(marker);
        ensure(
          rulesStart >= 0,
          "RULE_TEXT_MISSING",
          `${sourceId}: deutscher Regeltextabschnitt fehlt.`,
        );
        const rulesEnd = cardBody.indexOf("\n### ", rulesStart + marker.length);
        ensure(
          rulesEnd > rulesStart,
          "RULE_TEXT_BOUNDARY_MISSING",
          `${sourceId}: Regeltextgrenze fehlt.`,
        );
        rulesText = cardBody
          .slice(rulesStart + marker.length, rulesEnd)
          .replace(/^> ?/gm, "")
          .trim();
      } else {
        const rulesStart = cardBody.indexOf("**Grundfunktion:**");
        const rulesEnd = cardBody.indexOf("**Entscheidung:**");
        ensure(
          rulesStart >= 0 && rulesEnd > rulesStart,
          "RULE_TEXT_MISSING",
          `${sourceId}: vollständiger Funktionsregeltext fehlt.`,
        );
        rulesText = cardBody.slice(rulesStart, rulesEnd).trim();
      }
      ensure(
        cardBody.length > 120,
        "INCOMPLETE_CARD",
        `${sourceId}: Kartenbeschreibung fehlt.`,
      );
      cards.push({
        texts: {
          de: { title: heading[2]!.trim(), subtitle: null, rulesText },
          en: null,
        },
        id: sourceId,
        title: heading[2]!.trim(),
        side: /^(K|OV-C)/.test(sourceId) ? "corp" : "runner",
        group: index === 0 ? "pilot" : "redline-override",
        body: cardBody,
        context,
        revision: 1,
        hash: hash(context + "\n" + cardBody),
        sourcePath,
        sourceHash: hash(body),
        sourceLine: body.slice(0, start).split("\n").length,
        gates: {
          rules: "Nicht geprüft",
          names: "Nicht geprüft",
          balance: "Keine Spielevidence",
          implementation: "Nicht implementiert",
          ai: "Nicht geprüft",
          art:
            index === 0
              ? "Bestehende Studie · nicht erneut geprüft"
              : "Nicht beauftragt",
        },
      });
    }
  }
  ensure(
    new Set(cards.map((c) => c.id)).size === 24,
    "DUPLICATE_CARD_ID",
    "Kandidatenkennungen sind nicht eindeutig.",
  );
  const titles: SourceBundle["titles"] = [];
  function scan(directory: string): void {
    for (const entry of readdirSync(path.join(root, directory), {
      withFileTypes: true,
    })) {
      const relative = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        if (!["system", "testset"].includes(entry.name)) scan(relative);
      } else if (entry.name.endsWith(".card-spec.ts")) {
        const body = read(relative);
        const syntax = ts.createSourceFile(
          relative,
          body,
          ts.ScriptTarget.Latest,
          true,
        );
        let title: string | undefined;
        function visit(node: ts.Node): void {
          if (
            ts.isPropertyAssignment(node) &&
            node.name.getText(syntax) === "identity" &&
            ts.isObjectLiteralExpression(node.initializer)
          ) {
            const property = node.initializer.properties.find(
              (p) =>
                ts.isPropertyAssignment(p) &&
                p.name.getText(syntax) === "title",
            );
            if (
              property &&
              ts.isPropertyAssignment(property) &&
              ts.isStringLiteralLike(property.initializer)
            )
              title = property.initializer.text;
          }
          ts.forEachChild(node, visit);
        }
        visit(syntax);
        ensure(
          title,
          "CARD_TITLE_MISSING",
          `${relative}: CardSpec-Identitätstitel fehlt.`,
        );
        titles.push({ title, sourcePath: relative });
      }
    }
  }
  scan("packages/cards/src/specs");
  ensure(
    titles.length > 0,
    "EMPTY_TITLE_REGISTRY",
    "Keine CardSpec-Titel für die Namensprüfung gefunden.",
  );
  return {
    cards,
    setBrief,
    framework,
    authoringSources,
    titles,
    manifest,
    repository: root,
  };
}
export function loadRoles(
  repository: string,
  options: { codexHome?: string; sourceRepository?: string } = {},
): Role[] {
  return roleIds.map((id) => {
    const profilePath = `.codex/agents/netgrid-set-${id}.toml`;
    const profileText = readFileSync(
      path.join(repository, profilePath),
      "utf8",
    );
    const profile = parse(profileText);
    ensure(
      profile.name === `netgrid-set-${id}` &&
        typeof profile.description === "string" &&
        typeof profile.developer_instructions === "string",
      "INVALID_ROLE",
      `${profilePath}: Rollenvertrag ungültig.`,
    );
    for (const field of ["model", "model_reasoning_effort"] as const)
      if (Object.hasOwn(profile, field)) {
        const value = profile[field];
        ensure(
          typeof value === "string" &&
            value.trim().length > 0 &&
            value === value.trim(),
          "INVALID_ROLE_EXECUTION",
          `${profilePath}: ${field} muss ausdrücklich ein nicht leerer String sein.`,
          422,
        );
      }
    const defaults =
      profile.model === undefined ||
      profile.model_reasoning_effort === undefined
        ? readExecutionDefaults(repository, options)
        : null;
    const execution = {
      model:
        typeof profile.model === "string" ? profile.model : defaults!.model,
      reasoningEffort:
        typeof profile.model_reasoning_effort === "string"
          ? profile.model_reasoning_effort
          : defaults!.reasoningEffort,
      source: `model: ${profile.model !== undefined ? path.join(repository, profilePath) + "#model" : `Defaults (${defaults!.source})`}; reasoningEffort: ${profile.model_reasoning_effort !== undefined ? path.join(repository, profilePath) + "#model_reasoning_effort" : `Defaults (${defaults!.source})`}`,
    };
    const skillPath = `.agents/skills/netgrid-set-${id}/SKILL.md`;
    const skill = readFileSync(path.join(repository, skillPath), "utf8");
    const common = readFileSync(
      path.join(
        options.sourceRepository ?? repository,
        "docs/set-design/studio-contract.md",
      ),
      "utf8",
    );
    const knowledgeDirectory = path.join(
      options.sourceRepository ?? repository,
      "docs/set-design/knowledge",
    );
    const knowledge = readdirSync(knowledgeDirectory)
      .filter((name) => name.endsWith(".md"))
      .sort()
      .map((name) => readFileSync(path.join(knowledgeDirectory, name), "utf8"))
      .join("\n\n");
    return {
      id,
      name: roleLabels[id],
      description: profile.description,
      instructions: `${common}\n\n${profile.developer_instructions}\n\n${skill}\n\n${knowledge}\n\n${AUTHORING_SOURCE_INSTRUCTION}`,
      skillPath,
      execution,
      revision: hash(
        profileText +
          skill +
          common +
          knowledge +
          AUTHORING_SOURCE_INSTRUCTION +
          JSON.stringify(execution),
      ),
      executable: true,
    };
  });
}
export function runtimeRevision(repository: string): string {
  const base = "tools/set-design-studio";
  const paths = [
    `${base}/package-lock.json`,
    ...readdirSync(path.join(repository, base, "src"))
      .filter((name) => name.endsWith(".ts") || name.endsWith(".mjs"))
      .map((name) => `${base}/src/${name}`),
  ].sort();
  return hash(
    JSON.stringify(
      paths.map((relative) => ({
        path: relative,
        hash: hash(readFileSync(path.join(repository, relative), "utf8")),
      })),
    ),
  );
}
