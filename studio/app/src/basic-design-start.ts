import { randomUUID } from "node:crypto";
import { basicDesignAdditionScope } from "./basic-design-additions.ts";
import { sourceSetProduction } from "./source-set-production.ts";
import { linkDesignCards, syncDesignCardStatus } from "./basic-design-cards.ts";
import {
  basicCardTypes,
  type BasicDesignSession,
  type BasicDesignState,
  type BasicTarget,
  type BasicSelection,
} from "./basic-design.ts";
import { hash } from "./sources.ts";
import { ensure, textValue } from "./validation.ts";

import type { State, StudioStore } from "./store.ts";
type Context = Pick<
  StudioStore,
  | "basicDesignForRun"
  | "production"
  | "designDefaults"
  | "bundle"
  | "projects"
  | "semanticSourceRevision"
  | "basicTargets"
  | "assertBasicTargetsIdle"
  | "workflow"
  | "saveWorkflow"
  | "invalidateBasicApprovals"
  | "reconcileBasicScopes"
  | "requestBasicIteration"
  | "basicRun"
>;
export function startBasicDesign(
  store: Context,
  state: State,
  data: BasicDesignState,
  p: Record<string, unknown>,
) {
  ensure(
    state.run?.status !== "running" ||
      Boolean(store.basicDesignForRun(state.run.id)),
    "BASIC_DESIGN_BUSY",
    "Der laufende allgemeine Setarbeitsblock muss vor einem neuen Grunddesign auslaufen. Unabhängige Grunddesign- und Kartenumsetzungsaufträge können eingereiht werden.",
    409,
  );
  let set: BasicDesignSession["set"],
    targets: BasicTarget[],
    selector: BasicSelection,
    edition: string | undefined,
    editionSet: string | undefined;
  if (p.newSet) {
    ensure(
      !p.selection &&
        !p.setId &&
        typeof p.newSet === "object" &&
        !Array.isArray(p.newSet),
      "INVALID_INPUT",
      "Neues Set oder bestehende Auswahl eindeutig angeben.",
      422,
    );
    const value = p.newSet as Record<string, unknown>;
    const setId = `basic-set-${randomUUID()}`;
    set = {
      kind: "new",
      id: setId,
      title: textValue(value.title, "Setname", 160),
      brief: textValue(value.brief, "Setbrief", 30000),
    };
    const seeds = value.seeds ?? [];
    ensure(
      Array.isArray(seeds) && seeds.length <= 80,
      "BASIC_DESIGN_EMPTY_SELECTION",
      "Höchstens 80 Arbeitsideen angeben; ein neuer Setauftrag darf zunächst ohne Karten beginnen.",
      422,
    );
    targets = seeds.map((seed, index) => ({
      id: `card:${setId}-${index + 1}`,
      title: `Arbeitsidee ${index + 1}`,
      side: null,
      cardType: null,
      seed: textValue(seed, "Arbeitsidee", 6000),
      sourceHash: null,
    }));
    if (value.production !== undefined) {
      ensure(
        store.production && store.designDefaults,
        "PRODUCTION_UNAVAILABLE",
        "Originalkartenimport benötigt den aktiven Produktionscontroller.",
        409,
      );
      const production = sourceSetProduction(
        value.production,
        store.bundle.repository,
        targets.length,
      );
      set.production = production;
      targets = targets.map((target, index) => {
        const card = production.cards[index]!;
        return {
          ...target,
          id: card.targetId,
          title: card.title,
          side: card.side,
          cardType: card.cardType,
          sourceHash: hash(target.seed),
        };
      });
      store.projects.createProject(set.id, {
        title: { de: set.title, en: set.title },
        goal: set.brief,
        binding: {
          setBriefHash: hash(set.brief),
          defaultsHash: store.designDefaults.hash,
          sourceRevision: store.semanticSourceRevision(),
        },
        allowedKinds: ["theory", "documentation", "implementation"],
        phase: "cards",
      });
    }
    selector = { kind: "seeds" };
  } else {
    const catalog = store.basicTargets(
      p.setId === undefined ? undefined : textValue(p.setId, "Set-ID", 160),
    );
    set = catalog.set;
    edition = catalog.edition;
    editionSet = catalog.editionSet;
    ensure(
      p.edition === undefined || edition === p.edition,
      "CARD_EDITION_CHANGED",
      "Kartenstand geändert. Auswahl erneut prüfen.",
      409,
    );
    ensure(
      !data.sessions.some(
        (order) => order.set.id === set.id && order.set.originalImport,
      ),
      "ORIGINAL_CARD_DESIGN_UNAVAILABLE",
      "Dieses Studio-Projekt ist an Originalfassungen gebunden.",
      409,
    );
    ensure(
      p.selection &&
        typeof p.selection === "object" &&
        !Array.isArray(p.selection),
      "BASIC_DESIGN_EMPTY_SELECTION",
      "Kartenauswahl fehlt.",
      422,
    );
    const value = p.selection as Record<string, unknown>;
    if (value.kind === "additions") {
      ({ targets, selector } = basicDesignAdditionScope(set.id, value));
      textValue(p.directives, "Auftragstext", 12000);
    } else if (value.kind === "seeds") {
      ensure(
        Array.isArray(value.seeds) &&
          value.seeds.length > 0 &&
          value.seeds.length <= 80,
        "BASIC_DESIGN_EMPTY_SELECTION",
        "Eine bis 80 zusätzliche Kartenideen angeben.",
        422,
      );
      targets = value.seeds.map((seed) => {
        ensure(
          seed &&
            typeof seed === "object" &&
            !Array.isArray(seed) &&
            ["corp", "runner"].includes(seed.side) &&
            basicCardTypes.includes(seed.cardType) &&
            (seed.side === "corp"
              ? ["agenda", "ice", "asset", "upgrade", "operation"]
              : ["program", "hardware", "resource", "event"]
            ).includes(seed.cardType),
          "BASIC_DESIGN_SCOPE_MISMATCH",
          "Zusätzliche Kartenideen benötigen eine Seite und einen Kartentyp.",
          422,
        );
        return {
          id: `card:${set.id}-idea-${randomUUID()}`,
          title: textValue(seed.title, "Arbeitstitel", 160),
          side: seed.side,
          cardType: seed.cardType,
          seed: textValue(seed.seed, "Arbeitsidee", 6000),
          sourceHash: null,
        };
      });
      selector = { kind: "seeds" };
    } else if (value.kind === "cards") {
      ensure(
        Array.isArray(value.targetIds) &&
          value.targetIds.every((id) => typeof id === "string") &&
          new Set(value.targetIds).size === value.targetIds.length,
        "BASIC_DESIGN_EMPTY_SELECTION",
        "Eindeutige Kartenziele angeben.",
        422,
      );
      const ids = value.targetIds as string[];
      ensure(
        ids.every((id) => catalog.targets.some((target) => target.id === id)),
        "BASIC_DESIGN_SCOPE_MISMATCH",
        "Mindestens ein ausgewähltes Kartenziel existiert nicht im gewählten Set.",
        422,
      );
      selector = { kind: "cards", targetIds: [...ids] };
      targets = ids.map(
        (id) => catalog.targets.find((target) => target.id === id)!,
      );
    } else if (value.kind === "type") {
      const cardType = textValue(value.cardType, "Kartentyp", 80);
      selector = { kind: "type", cardType };
      targets = catalog.targets.filter(
        (target) => target.cardType === cardType,
      );
    } else {
      ensure(
        value.kind === "all",
        "INVALID_INPUT",
        "Unbekannte Kartenauswahl.",
        422,
      );
      selector = { kind: "all" };
      targets = catalog.targets;
    }
  }
  ensure(
    targets.length > 0 || Boolean(p.newSet),
    "BASIC_DESIGN_EMPTY_SELECTION",
    "Die Auswahl enthält keine Karten.",
    422,
  );
  ensure(
    p.directives === undefined ||
      (typeof p.directives === "string" && p.directives.length <= 12000),
    "INVALID_INPUT",
    "Optionale Designanweisungen müssen Text mit höchstens 12000 Zeichen sein.",
    422,
  );
  const directives =
    typeof p.directives === "string" ? p.directives.trim() : "";
  store.assertBasicTargetsIdle(
    state,
    data,
    set.id,
    targets.map((target) => target.id),
  );
  const workflow = store.workflow();
  if (workflow && !["cancelled", "design_ready"].includes(workflow.status)) {
    workflow.status = "paused";
    workflow.reason =
      "Bisheriger Arbeitsblock für den ausdrücklich beauftragten Basisdesignzyklus ausgesetzt; bisherige Karten und Nachweise bleiben erhalten.";
    store.saveWorkflow(workflow);
  }
  const session: BasicDesignSession = {
    ...(edition && editionSet ? { edition, editionSet } : {}),
    id: randomUUID(),
    title:
      p.title === undefined
        ? selector.kind === "additions"
          ? `${set.title} · ${targets.length} neue Karten`
          : targets.length === 1
            ? `${targets[0]!.title} überarbeiten`
            : `${set.title} · Grunddesign`
        : textValue(p.title, "Auftragstitel", 160),
    runId: "",
    set,
    scope: {
      selector,
      targets: structuredClone(targets),
      targetIds: targets.map((target) => target.id),
    },
    status: "designing",
    directives,
    iteration: 0,
    latestDraft: null,
    iterations: [],
    approval: null,
    approvalHistory: [],
    reason: null,
    elaborations: [],
    specialistReports: [],
    returnToBasic: null,
  };
  linkDesignCards(data, session);
  store.invalidateBasicApprovals(data, session);
  data.sessions.push(session);
  data.currentId = session.id;
  store.reconcileBasicScopes(state, data);
  if (targets.length)
    store.requestBasicIteration(state, session, directives, data);
  else {
    const queued =
      state.run?.status === "running" ||
      state.tasks.some((task) => task.status === "running");
    store.basicRun(state, session, "designing", queued);
    session.status = "paused";
    session.reason =
      "Setauftrag angelegt. Erste Kartenideen können im Chat ergänzt werden; noch keine Karten oder Designaufgaben angelegt.";
    if (!queued) {
      state.run!.status = "paused";
      state.run!.reason = session.reason;
    }
  }
  syncDesignCardStatus(data, session);
}
