import type { WorkerResult } from "./contracts.ts";
import type { PrintedCardReference } from "./reference-cards.ts";
import type {
  OriginalCardSource,
  SourceSetProduction,
} from "./source-set-production.ts";
import {
  productionProtocol,
  type CardProduction,
  type ProductionStage,
} from "./production-contract.ts";
import {
  CARD_TYPES,
  validateSetArtifactContent,
  type ArtifactRevision,
  type SetArtifactContent,
  type SetDesignCardType,
} from "./set-project.ts";
import { hash } from "./sources.ts";
import { ensure, StudioError, textValue } from "./validation.ts";

export const basicDesignRoles = [
  "designer-systems",
  "designer-experience",
  "designer-world",
] as const;
export const basicCardTypes = [
  "agenda",
  "ice",
  "asset",
  "upgrade",
  "operation",
  "program",
  "hardware",
  "resource",
  "event",
] as const;
export type BasicSelection =
  | { kind: "cards"; targetIds: string[] }
  | { kind: "type"; cardType: string }
  | { kind: "all" }
  | {
      kind: "additions";
      count: number;
      sideCounts: { runner: number; corp: number };
    }
  | { kind: "seeds" };
export type BasicTarget = {
  definitionId?: number;
  id: string;
  title: string;
  side: "corp" | "runner" | null;
  cardType: SetDesignCardType | null;
  seed: string;
  sourceHash: string | null;
};
export type BasicSketch = {
  targetId: string;
  side: "corp" | "runner";
  cardType: SetDesignCardType;
  workingTitle: string;
  workingTitleEn?: string;
  nameRationale?: string;
  comparisons?: BasicComparison[];
  proposedRulesText?: string;
  originalSource?: OriginalCardSource;
  subtypeDesign?: { ids: string[]; rationale: string; interactions: string };
  effect: string;
  workingValues: string;
  function: string;
  strengths: string;
  weaknesses: string;
};
function basicSubtypeDesign(
  value: unknown,
  cardType: SetDesignCardType,
  targetId: string,
): Pick<BasicSketch, "subtypeDesign"> {
  if (value === undefined && cardType !== "agenda") return {};
  ensure(
    value && typeof value === "object" && !Array.isArray(value),
    "BASIC_DESIGN_SUBTYPE_REQUIRED",
    `${targetId}: Subtypwahl, Begründung und Wechselwirkungen angeben. Eine begründete leere Liste ist möglich.`,
    422,
  );
  const { ids, rationale, interactions } = value as Record<string, unknown>;
  ensure(
    Array.isArray(ids) &&
      ids.every(
        (id) => typeof id === "string" && /^[a-z][a-z0-9_]*$/.test(id),
      ) &&
      new Set(ids).size === ids.length,
    "BASIC_DESIGN_SUBTYPE_INVALID",
    `${targetId}: eindeutige technische Subtyp-IDs angeben.`,
    422,
  );
  return {
    subtypeDesign: {
      ids,
      rationale: textValue(rationale, "Begründung der Subtypwahl", 1000),
      interactions: textValue(
        interactions,
        "Wechselwirkungen der Subtypwahl",
        1500,
      ),
    },
  };
}

export type BasicComparison = Pick<
  PrintedCardReference,
  "refId" | "title" | "side" | "cardType" | "source"
> & {
  rulesText: PrintedCardReference["english"]["rulesText"];
  similarity: string;
  difference: string;
};

function basicProposedRulesText(
  value: unknown,
): Pick<BasicSketch, "proposedRulesText"> {
  return value === undefined
    ? {}
    : {
        proposedRulesText: textValue(
          value,
          "Voraussichtlicher Kartentext",
          8000,
        ),
      };
}

/** Source text and identity come from the bound pool, never from annotations. */
export function basicPlanningDetails(
  raw: Record<string, unknown>,
  references: readonly PrintedCardReference[],
) {
  const workingTitleEn = textValue(
    raw.workingTitleEn,
    "Englischer Arbeitstitel",
    160,
  );
  ensure(
    Array.isArray(raw.comparisons) &&
      raw.comparisons.length >= 2 &&
      raw.comparisons.length <= 3 &&
      new Set(raw.comparisons.map((item) => item?.refId)).size ===
        raw.comparisons.length,
    "BASIC_DESIGN_COMPARISONS_INVALID",
    "Zwei oder drei unterschiedliche Vergleichskarten mit Gemeinsamkeit und Unterschied angeben.",
    422,
  );
  const comparisons: BasicComparison[] = raw.comparisons.map((item) => {
    const reference = references.find((card) => card.refId === item?.refId);
    ensure(
      reference,
      "BASIC_DESIGN_COMPARISON_UNBOUND",
      "Vergleichskarte ist im gebundenen Kartenbestand nicht belegt.",
      422,
    );
    return {
      refId: reference.refId,
      title: reference.title,
      side: reference.side,
      cardType: reference.cardType,
      source: structuredClone(reference.source),
      rulesText: structuredClone(reference.english.rulesText),
      similarity: textValue(item.similarity, "Gemeinsamer Effekt", 1500),
      difference: textValue(item.difference, "Wichtiger Unterschied", 1500),
    };
  });
  return {
    workingTitleEn,
    comparisons,
    ...basicProposedRulesText(raw.proposedRulesText),
    ...(raw.nameRationale === undefined
      ? {}
      : {
          nameRationale: textValue(
            raw.nameRationale,
            "Herleitung des Namens",
            3000,
          ),
        }),
  };
}
export type BasicDraft = {
  iteration: number;
  hash: string;
  summary: string;
  cards: BasicSketch[];
};
export type BasicApproval = {
  draftHash: string;
  /** Human correction is part of this decision, without rewriting the source sketch. */
  note?: string;
  decisionHash?: string;
  /** Original human decision when an unchanged subset remains in this order. */
  sourceDraftHash?: string;
  targetIds: string[];
  activeTargetIds: string[];
  approvedAt: string;
};
export type BasicTask = {
  sessionId: string;
  iteration: number;
  kind:
    | "perspective"
    | "integration"
    | "elaboration"
    | "specialist"
    | "production";
  productionStage?: ProductionStage;
  targetIds: string[];
  draftHash: string | null;
  approvalHash?: string;
};
export type BasicIteration = {
  number: number;
  directives: string;
  taskIds: string[];
  perspectives: {
    roleId: string;
    taskId: string;
    summary: string;
    cards: BasicSketch[];
  }[];
  draft: BasicDraft | null;
  decision: "iterate" | "ready_for_human" | null;
  inputDraft?: BasicDraft | null;
};
export type BasicDesignSession = {
  edition?: string;
  editionSet?: string;
  id: string;
  purpose?: "card_elaboration";
  sourceOrderId?: string;
  production?: CardProduction;
  title?: string;
  /** All cards affected by this work request, including cards now worked elsewhere. */
  linkedTargetIds?: string[];
  needsIteration?: boolean;
  needsElaboration?: boolean;
  /** Explicit resumption requested while another work block is still active. */
  resumeRequested?: boolean;
  runId: string;
  set: {
    kind: "existing" | "new";
    id: string;
    title: string;
    brief: string;
    production?: SourceSetProduction;
    originalImport?: { repository: string };
  };
  scope: {
    selector: BasicSelection;
    targetIds: string[];
    targets: BasicTarget[];
  };
  status:
    | "designing"
    | "design_queued"
    | "awaiting_approval"
    | "queued"
    | "elaborating"
    | "elaborated"
    | "producing"
    | "implemented"
    | "paused"
    | "attention"
    | "superseded";
  directives: string;
  iteration: number;
  latestDraft: BasicDraft | null;
  iterations: BasicIteration[];
  approval: BasicApproval | null;
  approvalHistory: BasicApproval[];
  reason: string | null;
  elaborations: {
    taskId: string;
    draftHash: string;
    sourceDraftHash?: string;
    cards: SetArtifactContent[];
  }[];
  specialistReports: {
    taskId: string;
    roleId: string;
    draftHash: string;
    result: WorkerResult;
  }[];
  returnToBasic: string | null;
};
export function isProductionOrder(order: BasicDesignSession) {
  return (
    (order.purpose === "card_elaboration" || !!order.production) &&
    ["elaborating", "producing", "paused", "attention", "queued"].includes(
      order.status,
    )
  );
}

export type BasicDesignState = {
  productionPaused?: boolean;
  currentId: string | null;
  sessions: BasicDesignSession[];
  /** Missing only in a pre-registry database; explicit reconciliation is required. */
  cards?: BasicDesignCard[];
};
export type BasicDesignSessionView = BasicDesignSession & {
  controlHash: string;
};
/** Human work scope; worker activity and technical status are not revisions
 * of the intent to start, pause or select this exact order. */
export function basicDesignControlHash(session: BasicDesignSession): string {
  return hash(
    JSON.stringify({
      id: session.id,
      runId: session.runId,
      set: session.set,
      scope: session.scope,
      purpose: session.purpose ?? null,
      directives: session.directives,
      rounds: session.iterations.length,
      draftHash: session.latestDraft?.hash ?? null,
      approval: session.approval,
      artifactHash: session.production?.artifact.hash ?? null,
    }),
  );
}
export type BasicCardVersion = {
  number: number;
  hash: string;
  sketch: BasicSketch;
  orderId: string;
  iteration: number;
  at: string;
  reason: string;
};
/** One working card per set and target, independent of the number of work requests. */
export type BasicDesignCard = {
  setId: string;
  setTitle: string;
  targetId: string;
  target: BasicTarget;
  orderIds: string[];
  currentOrderId: string;
  status: BasicDesignSession["status"];
  current: BasicCardVersion | null;
  history: BasicCardVersion[];
  approval: {
    versionHash: string;
    orderId: string;
    approvedAt: string;
    note?: string;
    decisionHash?: string;
  } | null;
  elaboration: SetArtifactContent | null;
  production?: CardProduction;
};
export type BasicAgentContext = {
  sessionId: string;
  iteration: number;
  stage: BasicTask["kind"];
  set: BasicDesignSession["set"];
  scope: BasicDesignSession["scope"];
  targetIds: string[];
  directives: string;
  previousDraft: BasicDraft | null;
  approvedDraft: BasicDraft | null;
  /** Exact approved targets that still need a new slot in the existing set. */
  newSlotTargets?: string[];
  newSlotProposal?: ArtifactRevision;
  approval?: BasicApproval | null;
  production?: CardProduction & {
    stage: ProductionStage;
    layoutCommand: string[];
  };
  elaborations: BasicDesignSession["elaborations"];
  protocol: string;
  relatedOrders?: {
    id: string;
    title: string;
    directives: string;
    targetIds: string[];
  }[];
};

export const BASIC_DESIGN_DIRECTION =
  "Zuerst grobes iteratives Basisdesign: attraktive, starke und schwächere Karten mit eigener Funktion, Arbeitswerten und begründeten Gegenmöglichkeiten. Keine automatische Abschwächung, theoretische Perfektion oder Einstimmigkeit. Noch keine fertigen Regeltexte, DE/EN-Fassungen, endgültigen Namen, Bilder oder Implementierungen. Die drei Perspektiven beginnen unabhängig; danach integriert der Koordinator. Jede Karte hat einen gemeinsamen aktuellen Stand. Bei jeder inhaltlichen Überarbeitung prüfst du deutsche und englische Arbeitsnamen und die Namensherleitung erneut gegen die aktuelle Wirkung. Frühere Namen sind keine Designvorgabe. Behalte sie bei, wenn sie weiterhin passen, und erkläre den aktuellen Zusammenhang; sonst passe Namen und Herleitung gemeinsam an. Diese Prüfung gehört in dieselbe Designrunde. basicDesign.relatedOrders nennt verknüpfte Arbeitsanlässe und ihre Vorgaben in zeitlicher Reihenfolge; berücksichtige vereinbare Vorgaben gemeinsam. Neuere ausdrückliche Änderungen ersetzen widersprechende ältere Vorgaben. Benenne verbleibende Widersprüche bei der Zusammenführung. Nur eine ausdrückliche menschliche Freigabe des exakten integrierten Entwurfs erlaubt die Ausarbeitung. Dieser konkrete Phasenauftrag ersetzt ältere vollständige DE/EN-, Planabnahme- und Fachreviewpflichten für das Basisdesign.";

export function basicRoleFocus(roleId: string): string {
  const directions: Record<string, string> = {
    "designer-systems":
      "Systemperspektive: eigene Deckplätze, grobe Kosten und Erträge, Kombinationen mit dem bestehenden Pool, tragende Strategien, Unterstützung und konkrete Antworten. Attraktive und bewusst starke Karten erhalten; Vorteile, Voraussetzungen und schwächere Einsatzlagen abwägen, nicht automatisch abschwächen.",
    "designer-experience":
      "Erlebnisperspektive: interessante Entscheidungen, Spannung, Bluff, Zugrhythmus, Verständlichkeit und Merklast. Beschreibe den tatsächlichen Einsatz und das Gegenspiel am Tisch. Strategische Tiefe aus wenigen verständlichen Entscheidungen entwickeln; keine automatische Abschwächung für ein theoretisch perfektes Gleichgewicht.",
    "designer-world":
      "Weltperspektive: Motiv, erzählerische Vorstellung, Funktion und Beitrag zum Setzusammenhang. Eigene originelle Ideen von belegten historischen Anschlüssen unterscheiden; bereitgestellte Altvergleiche verwenden und fehlende historische Belege offen lassen. Die Regelwirkung muss nicht im Arbeitsnamen nacherzählt werden.",
    coordinator:
      "Koordination: die drei fachlich unterschiedlichen Perspektiven sichtbar abwägen und zu einem attraktiven kohärenten Entwurf verbinden. Konkrete Stärken erhalten, schwächere Plätze und Gegenmöglichkeiten sinnvoll verteilen. Bei Widersprüchen selbst begründet entscheiden; keine Pflicht zur Einstimmigkeit, kein zusätzlicher Meta- oder Planreview. Nach menschlicher Freigabe die gebundene Wirkung präzise ausarbeiten; mechanische Änderungen ausdrücklich zurückgeben.",
    "rules-editor":
      "Regelredaktion nach Freigabe: konkrete Kosten, Ziele, Timing, Dauer, Grenzen und Auflösung sowie gleiche DE/EN-Semantik prüfen. Die ausgearbeitete Fassung gegen die ausdrücklich freigegebene grobe Wirkung prüfen. Textpräzisierung von mechanischer Umgestaltung unterscheiden; letztere benötigt Rückkehr zum Basisdesign.",
    "naming-editor":
      "Namensredaktion nach Freigabe: Arbeitsname, deutsche und englische Titel/Untertitel, Bedeutung, Motiv, Kartentyp, lokale Namenskollisionen und Verwechselbarkeit anhand der gelieferten Titelbestände prüfen. Namen verständlich und idiomatisch ausarbeiten, ohne die freigegebene Mechanik zu verändern.",
    "art-director":
      "Bildauftrag nach Freigabe: Entwickle ein konkretes originales Motiv und einen verwendbaren Bildbrief für die ausgearbeitete Karte. Prüfe, welches Motiv zur aktuellen Wirkung und zum Namen passt. Die Illustration entscheidet anhand der Bilddateien, ob ein Bild wiederverwendet wird. Hier ausschließlich die Motiventscheidung begründen. Behaupte keine ausgeführte Bilderzeugung, Assetprüfung oder fertige Kartenmontage.",
    implementation:
      "Umsetzungsauftrag nach Freigabe: Prüfe die regeltechnische Umsetzbarkeit der ausgearbeiteten Karte und beschreibe den konkreten CardSpec-/Enginebedarf, betroffene Paketgrenzen sowie wenige passende Prüfszenarien. Vorhandene generische Mechaniken verwenden und neue Anforderungen am gemeinsamen Vertrag und Owner erweitern. Maßgeblich ist docs/architecture/central-card-specification-and-registry-target-state-2026-08-09.md#generische-engine-primitive-bleiben-eigenständig; Parameterweitergabe und die betroffenen Aufrufarten mitprüfen. Nenne absehbar gemeinsam zu ändernde Dateien mit ihren konkreten Projektpfaden im Befund. Benenne tatsächliche Regelunklarheiten. Liefere einen konkreten Arbeitsauftrag für die Umsetzung über den Chat; behaupte keine geschriebenen Dateien, ausgeführten Tests oder spielbare Implementierung.",
  };
  ensure(
    directions[roleId],
    "BASIC_DESIGN_ROLE_UNKNOWN",
    "Für diese Rolle fehlt ein fachlicher Basisdesignauftrag.",
    422,
  );
  return directions[roleId]!;
}

export function basicProtocol(task: BasicTask): string {
  if (task.kind === "production")
    return productionProtocol(task.productionStage!);
  const approvalDirection =
    "Die menschliche Freigabe steht in basicDesign.approval. Ihr optionaler note ist eine verbindliche Korrektur des freigegebenen Entwurfs, etwa Rezkosten 3 statt 2; sie hat bei Widerspruch Vorrang vor den alten Arbeitswerten und älteren Direktiven. Solche ausdrücklich genehmigten Korrekturen direkt ausarbeiten und prüfen, nicht erneut zum Grunddesign schicken. Unklare oder darüber hinaus nötige mechanische Änderungen konkret benennen. Ist approval.decisionHash vorhanden, liefere zusätzlich approvalHash mit genau diesem Wert; er bindet Entwurf UND Hinweis. ";
  const sketches =
    "cards:[{targetId,side:'corp'|'runner',cardType,workingTitle,workingTitleEn,nameRationale,subtypeDesign:{ids:[Strings],rationale,interactions},comparisons:[{refId,similarity,difference}],effect,proposedRulesText,workingValues,function,strengths,weaknesses}] (workingTitle deutsch, workingTitleEn englischer Arbeitstitel; alle Textfelder Strings; Arbeitswerte dürfen grob bleiben). effect erklärt den Grundeffekt in einfachem Deutsch: Was passiert und welche Entscheidung trifft die spielende Seite? proposedRulesText ist davon getrennt ein erster deutscher Kartentext, wie er auf der Karte stehen könnte. Schreibe vollständige, knappe Regeln mit Kosten, Auslösern, Zielen, Entscheidungen, Limits und Effektenden; Fähigkeiten und Subroutinen stehen in eigenen Zeilen. Eine Regel pro Satz. Allgemeine Grundregeln, Designbegründungen, verworfene Varianten, Implementierungs- und Evidenzhinweise gehören nicht in diesen Kartentext. Der Text ist vorläufig; er verlangt weder endgültige DE/EN-Fassungen noch eine zusätzliche Freigabe. effect und proposedRulesText beschreiben dieselbe Mechanik. workingValues nennt die vorhandenen Werte und die Rarität kompakt. function erklärt in ein oder zwei Sätzen den konkreten Einsatzgrund oder die wichtigste Spielentscheidung, ohne den Kartentext zu wiederholen. Ergänzende Grenzfälle und offene Fachfragen gehören in strengths oder weaknesses; sie dürfen notwendige Kartenwirkungen nicht ersetzen. Bei einer rein redaktionellen Überarbeitung bleiben Mechanik und Werte erhalten. Wähle je Entwurf die zwei oder drei mechanisch ähnlichsten vorhandenen Karten aus referenceCardFacts, mit ihrer exakten refId sowie kurzer Gemeinsamkeit und wichtigstem Unterschied; berücksichtige auch nähere Alternativen zu den bereits im Slot genannten Titeln. Nur bereitgestellte Vollbelege verwenden. Fehlen Vergleichsbelege, liefere den englischen Arbeitstitel und lasse comparisons weg; benenne die Lücke, statt Karten oder Ähnlichkeiten zu erfinden. Die Titel sind frühe Namensideen, keine endgültige Namensredaktion. nameRationale erklärt in zwei bis drei konkreten Sätzen, welchen Gegenstand, Vorgang oder Charakter die Karte zeigt, warum sie so heißt und wie daraus ihre tatsächliche Funktion entsteht. Ein bloßes Urteil wie der Name passt genügt nicht. Formelhafte Einleitungen wie Als Motividee weglassen; erfundene Figuren, Orte oder Modelle konkret als erfunden kennzeichnen. Den englischen Titel erläutern, wenn seine Wortwahl ein anderes Bild trägt. Keine historische Setgeschichte erfinden. Prüfe für jeden Kartentyp passende Subtypen nach den Setdesign-Defaults. Für jede Agenda ist subtypeDesign Pflicht: Wähle aus den belegten Familien, insbesondere gray_ops, black_ops, research und asset, oder begründe ids:[] ausdrücklich. rationale verbindet die Wahl mit dem Projekt oder der Einrichtung in der Spielwelt. interactions nennt anhand des gebundenen Kartenpools die betroffenen Entwicklungsrabatte, Wertungsgrenzen und Runner-Folgen, gegebenenfalls auch die vermiedene Wechselwirkung. Beziehe bei fehlendem Beleg die konkrete offene Frage ein. Bei neuen Upgrades prüfe zusätzlich Leittechnik (control_system) für die Steuerung von ICE-Leistung, Rezzen oder Position und Zugriffsschutz (access_control) für Schutz unmittelbar vor oder beim Zugriff. Ordne nach der konkreten Wirkung und dem Zeitpunkt ein. Beide Subtypen bezeichnen die Funktion der Karte. Regeländerungen oder ein zusätzlicher Region-Subtyp brauchen eine eigene Begründung. Upgrades und weitere Kartentypen erhalten subtypeDesign bei einer fachlich relevanten Wahl. Nutze eindeutige technische IDs in Kleinschreibung mit Unterstrichen. Jede Zusammenführung entscheidet die Subtypen erneut sichtbar und begründet ihren Vorschlag";
  if (task.kind === "perspective")
    return `${BASIC_DESIGN_DIRECTION} Liefere proposal.body als JSON {kind:'basic_design_perspective',summary,${sketches}}. Genau die gebundenen Ziele; keine Aussagen der anderen aktuellen Perspektiven voraussetzen. reviewDecisions:[], localizations:null.`;
  if (task.kind === "integration")
    return `${BASIC_DESIGN_DIRECTION} Integriere die drei gelieferten Perspektiven und den vorherigen Entwurf. Du darfst begründet abwägen; offene Fragen und unterschiedliche Einschätzungen sind zulässig. Liefere proposal.body als JSON {kind:'basic_design_integration',summary,${sketches},next:'iterate'|'ready_for_human',directives:string}. iterate benötigt konkrete neue Arbeitsanweisungen und einen veränderten Entwurf. ready_for_human legt einen brauchbaren, konkret prüfbaren Stand vor und erteilt keine menschliche Freigabe. reviewDecisions:[], localizations:null.`;
  if (task.kind === "elaboration")
    return (
      approvalDirection +
      "characteristics enthält installCost, rezCost, playCost, trashCost, memoryCost, advancementRequirement und agendaPoints jeweils als Zahl oder null; außerdem strength als null, {kind:'fixed',value:Zahl} oder {kind:'variable_design',note:Text}, subtypes als Liste technischer Untertypen und unique als Boolean. Eine feste Stärke ist kein nackter Zahlenwert. " +
      "Menschlich freigegebener Basisentwurf liegt in basicDesign.approvedDraft. Arbeite ausschließlich seine gebundenen Ziele aus: exakte Werte, vollständige gleichbedeutende DE/EN-Karten mit sprachneutralem Header. Übernimm die genehmigten subtypeDesign.ids einschließlich bewusst leerer Listen in characteristics.subtypes und ihre Begründung in designNotes. Die menschliche Korrektur hat ausdrücklich Vorrang. rulesText ist der knappe druckbare Kartentext, keine Wiederholung sämtlicher Erläuterungen des Grundentwurfs. Formuliere kartenspezifische Regeln präzise und kurz; normale Regeln, Rechenbeispiele und ausführliche Randfälle gehören in designNotes. Etwa 600 Zeichen je Sprache sind ein Richtwert für die vorhandenen lesbaren Kartenrahmen, keine Erlaubnis zum Weglassen einer Wirkung. Attraktivität und Wirkung nicht still abschwächen oder mechanisch umgestalten. Liefere proposal.body als JSON {kind:'basic_design_elaboration',approvedDraftHash,outcome:'complete'|'requires_basic_design',reason,cards:[vollständige SetArtifactContent-Karten mit kind:'card',slotId,side,cardType,characteristics,texts:{de,en},designNotes]}. Für genau die IDs in basicDesign.newSlotTargets liefere zusätzlich newSlots:[{id:Ziel-ID ohne 'card:',state:'active',side,cardType,rarity:'common'|'uncommon'|'rare',function,complexityTarget,deckIdeas:[Strings]}]. Rarität und Funktion aus dem freigegebenen Entwurf und seinen gebundenen Vorgaben übernehmen; keine weiteren Slots ergänzen oder vorhandene ändern. Bei nötiger mechanischer Änderung: requires_basic_design, konkreter Grund, cards:[]; dies kehrt ohne Übernahme in das Basisdesign zurück. Keine Datei-, Engine-, Bild- oder Pooländerung. reviewDecisions:[], localizations:null."
    );
  return (
    approvalDirection +
    "Prüfe ausschließlich die ausgearbeiteten Karten in basicDesign.elaborations gegen den menschlich freigegebenen Basisentwurf und deinen konkreten Fachauftrag. Prüfe die gebundenen Subtypen und ihre Auswirkungen auf Entwicklungsbedarf, Zugriff, Timing oder Zielbarkeit anhand des Kartentyps. basicDesign.newSlotProposal bindet gegebenenfalls ihre neuen Plätze im bestehenden Setgerüst; prüfe deren Zuordnung und Rarität gegen dieselben freigegebenen Vorgaben mit. Keine mechanische Abschwächung oder Umgestaltung. Liefere proposal.body als JSON {kind:'basic_design_specialist',approvedDraftHash,outcome:'complete'|'requires_basic_design',reason}. Mechanische Abweichungen benötigen requires_basic_design mit konkretem Grund; reine Text-/Namensbefunde stehen im Bericht und gelten nicht als neue Regelautorität. Keine Behauptung ausgeführter Partien, Engine- oder Kartenpoolfreigabe. reviewDecisions:[], localizations:null."
  );
}

export function basicBody(result: WorkerResult): Record<string, unknown> {
  ensure(
    result.proposal &&
      result.localizations === null &&
      result.reviewDecisions.length === 0,
    "BASIC_DESIGN_OUTPUT_INVALID",
    "Basisdesign benötigt seinen gebundenen Vorschlag ohne Abnahmeentscheidung.",
    422,
  );
  let body: unknown;
  try {
    body = JSON.parse(result.proposal.body);
  } catch {
    throw new StudioError(
      "BASIC_DESIGN_OUTPUT_INVALID",
      "Basisdesign-Vorschlag ist kein gültiges JSON.",
      422,
    );
  }
  ensure(
    body && typeof body === "object" && !Array.isArray(body),
    "BASIC_DESIGN_OUTPUT_INVALID",
    "Basisdesign-Vorschlag benötigt ein Objekt.",
    422,
  );
  return body as Record<string, unknown>;
}

export function basicSketches(
  value: unknown,
  targets: BasicTarget[],
  references: readonly PrintedCardReference[] = [],
): BasicSketch[] {
  ensure(
    Array.isArray(value) &&
      value.length === targets.length &&
      new Set(value.map((card) => card?.targetId)).size === targets.length,
    "BASIC_DESIGN_SCOPE_MISMATCH",
    "Der Entwurf muss genau die fixierten Ziele einmal enthalten.",
    422,
  );
  return targets.map((target) => {
    const raw = value.find((card) => card?.targetId === target.id);
    ensure(
      raw &&
        ["corp", "runner"].includes(raw.side) &&
        basicCardTypes.includes(raw.cardType) &&
        CARD_TYPES[raw.side as "corp" | "runner"].includes(raw.cardType) &&
        (!target.side || raw.side === target.side) &&
        (!target.cardType || raw.cardType === target.cardType),
      "BASIC_DESIGN_SCOPE_MISMATCH",
      `Seite, Typ oder Ziel des Basisentwurfs weicht ab: ${target.id}.`,
      422,
    );
    const texts = Object.fromEntries(
      [
        "workingTitle",
        "effect",
        "workingValues",
        "function",
        "strengths",
        "weaknesses",
      ].map((field) => [
        field,
        textValue(
          raw[field],
          `${target.id}.${field}`,
          field === "effect" ? 8000 : 3000,
        ),
      ]),
    );
    return {
      targetId: target.id,
      side: raw.side,
      cardType: raw.cardType,
      ...texts,
      ...basicSubtypeDesign(raw.subtypeDesign, raw.cardType, target.id),
      ...basicProposedRulesText(raw.proposedRulesText),
      ...(raw.nameRationale === undefined
        ? {}
        : {
            nameRationale: textValue(
              raw.nameRationale,
              "Herleitung des Namens",
              3000,
            ),
          }),
      ...(raw.workingTitleEn !== undefined || raw.comparisons !== undefined
        ? raw.comparisons !== undefined
          ? basicPlanningDetails(raw, references)
          : {
              workingTitleEn: textValue(
                raw.workingTitleEn,
                "Englischer Arbeitstitel",
                160,
              ),
            }
        : {}),
    } as BasicSketch;
  });
}

export function basicDraft(
  iteration: number,
  summary: unknown,
  cards: BasicSketch[],
): BasicDraft {
  const title = textValue(summary, "Entwurfszusammenfassung", 8000);
  return {
    iteration,
    summary: title,
    cards,
    hash: hash(JSON.stringify({ iteration, summary: title, cards })),
  };
}

export function assertBasicApproval(
  session: BasicDesignSession,
  draftHash: unknown,
  approvalHash?: unknown,
): void {
  ensure(
    session.approval &&
      session.latestDraft &&
      session.approval.draftHash === draftHash &&
      session.latestDraft.hash === draftHash &&
      (!session.approval.decisionHash ||
        (session.approval.decisionHash === approvalHash &&
          session.approval.decisionHash ===
            basicApprovalHash(session.approval))) &&
      session.scope.targetIds.every((id) =>
        session.approval!.activeTargetIds.includes(id),
      ),
    "BASIC_DESIGN_APPROVAL_REQUIRED",
    "Ausarbeitung benötigt die ausdrückliche menschliche Freigabe des aktuellen vollständigen Basisentwurfs.",
    409,
  );
}

export function basicApprovalHash(approval: BasicApproval): string {
  return hash(
    JSON.stringify({
      draftHash: approval.draftHash,
      targetIds: approval.targetIds,
      note: approval.note ?? "",
    }),
  );
}

export function elaboratedCards(
  body: Record<string, unknown>,
  targets: BasicTarget[],
  draft: BasicDraft,
  approvalNote?: string,
): SetArtifactContent[] {
  ensure(
    Array.isArray(body.cards) && body.cards.length === targets.length,
    "BASIC_DESIGN_SCOPE_MISMATCH",
    "Ausarbeitung muss genau die freigegebenen Karten enthalten.",
    422,
  );
  const cards = body.cards.map(validateSetArtifactContent);
  ensure(
    new Set(cards.map((card) => (card.kind === "card" ? card.slotId : null)))
      .size === targets.length &&
      cards.every(
        (card) =>
          card.kind === "card" &&
          targets.some((target) => target.id === `card:${card.slotId}`) &&
          draft.cards.some(
            (sketch) =>
              sketch.targetId === `card:${card.slotId}` &&
              sketch.side === card.side &&
              sketch.cardType === card.cardType,
          ),
      ),
    "BASIC_DESIGN_SCOPE_MISMATCH",
    "Ausarbeitung weicht vom freigegebenen Ziel, der Seite oder dem Kartentyp ab.",
    422,
  );
  for (const card of cards) {
    if (card.kind !== "card" || approvalNote) continue;
    const approved = draft.cards.find(
      (sketch) => sketch.targetId === `card:${card.slotId}`,
    )?.subtypeDesign;
    if (!approved) continue;
    const actual = card.characteristics.subtypes;
    ensure(
      actual.length === approved.ids.length &&
        actual.every((id, index) => id === approved.ids[index]),
      "BASIC_DESIGN_SUBTYPE_DRIFT",
      `card:${card.slotId}: Die Ausarbeitung muss die freigegebene Subtypwahl übernehmen.`,
      422,
    );
  }
  return cards;
}
