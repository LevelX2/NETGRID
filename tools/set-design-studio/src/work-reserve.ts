import { createHash } from "node:crypto";
import type { ArtifactRevision, DesignActor, SetSlot } from "./set-project.ts";
import type { WorkPlanTask } from "./work-plan.ts";
import { ensure } from "./validation.ts";
import { hash } from "./sources.ts";

export const reserveDesigners = [
  "designer-systems",
  "designer-experience",
  "designer-world",
] as const;
export const reserveTemplates = {
  version: 1,
  returnContract:
    " Bei revise liefere ausdrücklich proposal.body als JSON {kind:'design_revision_returns',revisions:[{revisionId,revisionHash,authorInputHash}],reason} für alle geprüften Autorenrevisionen dieses Pakets aus project.proposals. Dies ist die konkrete inhaltliche Rückgabe, wirksam erst nach unabhängiger Annahme deiner Fachprüfung. Bei pass/blocked/not_evaluated bleibt proposal null; fehlende Prüfgrundlagen werden nicht als Autorenfehler umgedeutet.",
  maxOpenPackages: 6,
  maximumPackages: 32,
  taskAllowancePerPackage: 16,
  design: {
    objective:
      "Entwirf ausschließlich die gebundenen freien Kartenplätze aus deiner Designperspektive. Nutze Setbrief, Slotfunktionen, aktuellen Setzusammenhang und die vollständigen gelieferten Vergleichsfakten. Liefere vollständige DE/EN-Karten mit sprachneutralen Headern, Deckbeitrag, Gegenmöglichkeiten und begründeten Kosten. Keine Freigabe oder erfundene Spielevidenz.",
    criteria: [
      "Genau die gebundenen Targets, je vollständige DE/EN-Fassung und einmalige Zahlenheader.",
      "Motiv, Slotfunktion, Rarität und Komplexitätsziel erfüllen; konkrete Altvergleiche, Deckbeitrag und Gegenmöglichkeiten belegen.",
    ],
  },
  reviews: [
    {
      roleId: "rules-editor",
      key: "rules",
      objective:
        "Prüfe die gebundenen vorgeschlagenen Karten unabhängig: Regelklarheit, tatsächliche Kosten/Ziele/Fenster/Dauer, DE/EN-Gleichheit und Slotvorgaben. Benenne konkrete Schwächen mit prüfbarem Überarbeitungsziel; keine Engine- oder Kartenpoolfreigabe.",
    },
    {
      roleId: "naming-editor",
      key: "names",
      objective:
        "Prüfe die gebundenen DE/EN-Titel und geführten Untertitel gegen die gelieferten Titelbestände, Kartentypen und Motive. Benenne Verwechslungen und semantische Schwächen. Kontextuelle globale Befunde nicht als lokale Befunde umdeuten.",
    },
    {
      roleId: "balance-reviewer",
      key: "balance",
      objective:
        "Prüfe die gebundenen Karten theoretisch auf Kosten, Deckbeitrag, verdrängte Plätze, konkrete Einsatzlagen, Gegenmöglichkeiten und Kombinationen anhand der gelieferten Vergleichsfakten. Benenne testbare Hypothesen und Überarbeitungen. Keine Partien oder Balancefreigabe behaupten.",
    },
  ],
} as const;

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  const serialized = JSON.stringify(value);
  ensure(
    typeof serialized === "string",
    "PROJECT_RESERVE_INVALID",
    "Vorratsbindung benötigt vollständige JSON-Daten.",
    422,
  );
  return serialized;
}
export const reserveDigest = (value: unknown): string =>
  createHash("sha256").update(canonical(value)).digest("hex");
export type ReservePackage = {
  key: string;
  roleId: (typeof reserveDesigners)[number];
  targetIds: string[];
};
export type WorkReserveProgram = {
  kind: "design_work_reserve";
  binding: {
    projectId: string;
    setBriefHash: string;
    sourceRevision: string;
    skeletonRevisionId: string;
    skeletonHash: string;
    templateHash: string;
    slotHashes: Record<string, string>;
  };
  packages: ReservePackage[];
};
export type WorkReserveState = {
  authorTaskId: string;
  status: "preparing" | "approved";
  program: WorkReserveProgram | null;
  programHash: string | null;
  approval: {
    author: DesignActor;
    reviewer: DesignActor;
    reason: string;
  } | null;
  dispatches: { packageKey: string; runId: string; taskIds: string[] }[];
  /** An already started global review keeps its exact original card population. */
  releaseAfterRunId: string | null;
  holds?: Record<string, string>;
};
export function reserveCandidate(
  projectId: string,
  setBriefHash: string,
  sourceRevision: string,
  skeleton: ArtifactRevision,
  unavailable: ReadonlySet<string>,
): WorkReserveProgram | null {
  ensure(
    skeleton.content.kind === "set_skeleton",
    "PROJECT_RESERVE_SOURCE",
    "Arbeitsvorrat benötigt das angenommene Setgerüst.",
    409,
  );
  const slots = skeleton.content.slots.filter(
    (slot) => slot.state === "active" && !unavailable.has(`card:${slot.id}`),
  );
  if (!slots.length) return null;
  const groups = new Map<string, SetSlot[]>();
  for (const slot of [...slots].sort((a, b) => a.id.localeCompare(b.id))) {
    const key = `${slot.side}:${slot.cardType}`;
    groups.set(key, [...(groups.get(key) ?? []), slot]);
  }
  const packages: ReservePackage[] = [];
  for (const [, group] of [...groups].sort(([a], [b]) => a.localeCompare(b)))
    for (let offset = 0; offset < group.length; offset += 3) {
      const index = packages.length;
      packages.push({
        key: `reserve-${String(index + 1).padStart(3, "0")}`,
        roleId: reserveDesigners[index % reserveDesigners.length]!,
        targetIds: group
          .slice(offset, offset + 3)
          .map((slot) => `card:${slot.id}`),
      });
    }
  ensure(
    packages.length <= 32,
    "PROJECT_RESERVE_SIZE",
    "Arbeitsvorrat überschreitet die begrenzte Zahl von 32 expliziten Kartenpaketen.",
    422,
  );
  return {
    kind: "design_work_reserve",
    binding: {
      projectId,
      setBriefHash,
      sourceRevision,
      skeletonRevisionId: skeleton.id,
      skeletonHash: skeleton.hash,
      templateHash: reserveDigest(reserveTemplates),
      slotHashes: Object.fromEntries(
        slots.map((slot) => [`card:${slot.id}`, hash(JSON.stringify(slot))]),
      ),
    },
    packages,
  };
}
export function assessReserveProgram(
  value: unknown,
  candidate: WorkReserveProgram,
  skeleton: ArtifactRevision,
): WorkReserveProgram {
  const invalid: (condition: unknown, message: string) => asserts condition = (
    condition,
    message,
  ) => ensure(condition, "PROJECT_RESERVE_INVALID", message, 422);
  invalid(
    value && typeof value === "object" && !Array.isArray(value),
    "Vorratsprogramm muss ein JSON-Objekt sein.",
  );
  const program = value as WorkReserveProgram;
  invalid(
    Object.keys(program).sort().join("|") === "binding|kind|packages" &&
      program.kind === "design_work_reserve",
    "Unbekannte oder fehlende Felder im Vorratsprogramm.",
  );
  ensure(
    reserveDigest(program.binding) === reserveDigest(candidate.binding),
    "PROJECT_RESERVE_BINDING",
    "Vorratsprogramm gehört nicht zur gebundenen Quellen-/Slot-/Templatefassung.",
    409,
  );
  invalid(
    Array.isArray(program.packages) &&
      program.packages.length >= 1 &&
      program.packages.length <= 32,
    "Ein Vorrat benötigt 1 bis 32 explizite Kartenpakete.",
  );
  invalid(skeleton.content.kind === "set_skeleton", "Setgerüst fehlt.");
  const slots = new Map(
    skeleton.content.slots.map((slot) => [`card:${slot.id}`, slot]),
  );
  const keys = new Set<string>();
  const targets = new Set<string>();
  const normalized: ReservePackage[] = [];
  for (const pack of program.packages) {
    invalid(
      pack &&
        typeof pack === "object" &&
        Object.keys(pack).sort().join("|") === "key|roleId|targetIds",
      "Kartenpaket besitzt unzulässige Felder.",
    );
    invalid(
      typeof pack.key === "string" &&
        /^[a-z][a-z0-9_-]{0,63}$/.test(pack.key) &&
        !keys.has(pack.key),
      "Paketkennung muss sicher und eindeutig sein.",
    );
    keys.add(pack.key);
    invalid(
      reserveDesigners.includes(pack.roleId),
      "Unbekannte Designerperspektive.",
    );
    invalid(
      Array.isArray(pack.targetIds) &&
        pack.targetIds.length >= 1 &&
        pack.targetIds.length <= 3,
      "Jeder Autorenjob benötigt 1 bis 3 explizite Targets.",
    );
    const groups = new Set<string>();
    for (const id of pack.targetIds) {
      const slot = slots.get(id);
      invalid(
        typeof id === "string" &&
          !targets.has(id) &&
          Object.hasOwn(candidate.binding.slotHashes, id) &&
          slot?.state === "active",
        "Fremdes, doppeltes oder nicht freies Kartenziel im Vorrat.",
      );
      targets.add(id);
      groups.add(`${slot.side}:${slot.cardType}`);
    }
    invalid(
      groups.size === 1,
      "Ein Kartenpaket muss dieselbe Seite und denselben technischen Kartentyp führen.",
    );
    normalized.push({
      key: pack.key,
      roleId: pack.roleId,
      targetIds: [...pack.targetIds].sort(),
    });
  }
  invalid(
    targets.size === Object.keys(candidate.binding.slotHashes).length,
    "Das Programm muss alle explizit bereitgestellten freien Ziele genau einmal abdecken.",
  );
  invalid(
    normalized.length < 3 ||
      reserveDesigners.every((role) =>
        normalized.some((pack) => pack.roleId === role),
      ),
    "Bei mindestens drei Paketen müssen alle drei Designerperspektiven echte Arbeit erhalten.",
  );
  return {
    kind: "design_work_reserve",
    binding: structuredClone(candidate.binding),
    packages: normalized,
  };
}
export function reservePackageTasks(pack: ReservePackage): WorkPlanTask[] {
  return [
    {
      key: "design",
      roleId: pack.roleId,
      targetIds: pack.targetIds,
      kind: "theory",
      objective: reserveTemplates.design.objective,
      acceptanceCriteria: reserveTemplates.design.criteria,
      dependsOn: [],
    },
    ...reserveTemplates.reviews.map((review) => ({
      key: review.key,
      roleId: review.roleId,
      targetIds: pack.targetIds,
      kind: "theory" as const,
      objective: review.objective + reserveTemplates.returnContract,
      acceptanceCriteria: [
        "Prüfe genau die gebundene aktuelle Autorenfassung und alle expliziten Targets.",
        "Konkrete Befunde, Quellen und prüfbare Überarbeitungsziele statt pauschaler Annahme.",
      ],
      dependsOn: ["design"],
    })),
  ];
}
