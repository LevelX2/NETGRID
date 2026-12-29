import {
  bindChoiceSource,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import { isTurnDerezLocked } from "../../mechanics/turn-ice-derez-state";
import { iceIsBugRezLocked } from "../counters/ice-bug-counters";
import { currentNextApproachRezDiscounts } from "../../mechanics/next-approach-rez-discount";
import { fortReplacementRezWindow, requiresFortReplacementRezWindow } from "../turn/root-rez-timing";
import {
  currentIceRezDerezDiscounts,
  exactIceRezDerezDiscount,
} from "../payment/corp-ice-rez-derez-discount";
import type {
  CardCreditGainContinuation,
  CardDefinition,
  CardInstanceId,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import type {
  CardRunEncounterInterventionImplementation,
  CardVariableRezImplementation,
} from "../../ability-engine/definition-types";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  corpFortRunRezSupportQuotePayload,
  costQuotePublicPayload,
  costQuoteToLegalActionCosts,
  discountedRezSourceIdsForRunIce,
  quoteCorpFortRunRezSupport,
  quoteCorpRezCost,
  quoteCorpRootRezCost,
} from "../payment";
import type { CostQuote } from "../payment";
import {
  operationIceRezCreditReduction,
  type CorpRezCostOptions,
} from "../payment/corp-rez-cost";
import { buildLegalAction } from "../turn/action-builders";
import { credits } from "../state/economy-mutation";
import { quoteCorpRootRezDiscountedIce } from "../payment/root-rez-discounted-ice-quote";
import {
  corpRootRezCreditOutcomeQuotePayload,
  immediateRootRezCreditGainForDefinition,
  quoteCorpRootRezCreditOutcome,
} from "../payment/root-rez-credit-outcome";
import { buildRegisteredRunWindowActions } from "./windows/run-window-registry";
import { corpIceRezCreditsAvailable } from "../payment/corp-ice-rez-payment";
import type {
  RootRezContinuationResult,
  RootRezEffectResult,
  RunRezWindowHost,
  RunRezWindowResult,
  RezInterruptJackOutWindowResult,
} from "./windows/run-window-host";

type ActiveRun = NonNullable<GameState["run"]>;

type CorpRootRezResolver = {
  name: string;
  resolve: (state: GameState) => void;
};

export type {
  RootRezContinuationResult,
  RootRezEffectResult,
  RunRezActionBuildResult,
  RunRezWindowHost,
  RunRezWindowResult,
  RezInterruptJackOutWindowResult,
} from "./windows/run-window-host";

export function buildCorpApproachActions(
  host: RunRezWindowHost,
): LegalAction[] {
  const run = mustRun(host.state);
  if (!run.approachedIceId) {
    if (
      run.startOfRunIceRepositionOpen !== true ||
      run.position.kind !== "server"
    )
      return [];
    return [
      ...buildCorpRunRootRezActions(host),
      buildLegalAction(
        host.state,
        "corp",
        "decline_rez",
        "Run-Start-Fenster schließen",
        "game_rule",
        [],
      ),
    ];
  }
  const ice = host.cards.cardInstanceFor(run.approachedIceId);
  const definition = host.cards.definitionFor(run.approachedIceId);
  const actions: LegalAction[] = [];
  actions.push(...buildCanonicalPaidIceRezActions(host, run.approachedIceId));
  if (!ice.rezzed && !variableRezForDefinition(definition)) {
    for (const sourceId of discountedRezSourceIdsForRunIce(
      host.state,
      run.approachedIceId,
    )) {
      actions.push(
        ...buildCanonicalPaidIceRezActions(host, run.approachedIceId, {
          discountedRezSourceCardId: sourceId,
        }),
      );
    }
  }
  actions.push(
    buildLegalAction(
      host.state,
      "corp",
      "decline_rez",
      ice.rezzed
        ? "Keine weitere Karte rezzen / Begegnung beginnen"
        : "ICE nicht rezzen",
      "game_rule",
      [],
      ice.rezzed ? { runApproachRootRezPass: true } : undefined,
    ),
  );
  return [...actions, ...buildCorpRunRootRezActions(host)];
}

export function buildCanonicalPaidIceRezActions(
  host: RunRezWindowHost,
  iceId: CardInstanceId,
  options: CorpRezCostOptions = {},
): LegalAction[] {
  if (
    host.state.run?.rezLockedIceId === iceId ||
    isTurnDerezLocked(host.state, iceId) ||
    iceIsBugRezLocked(host.state.cardInstances[iceId])
  )
    return [];
  const variants: CorpRezCostOptions[] = [options];
  if (!options.derezDiscount)
    for (const route of currentIceRezDerezDiscounts(host.state, iceId))
      variants.push({
        ...options,
        derezDiscount: {
          sourceCardInstanceId: route.sourceCardInstanceId,
          donorIceInstanceId: route.donorIceInstanceId,
        },
      });
  return variants.flatMap((variant) =>
    buildCanonicalPaidIceRezVariant(host, iceId, variant),
  );
}

function buildCanonicalPaidIceRezVariant(
  host: RunRezWindowHost,
  iceId: CardInstanceId,
  options: CorpRezCostOptions,
): LegalAction[] {
  const ice = host.cards.cardInstanceFor(iceId),
    definition = host.cards.definitionFor(iceId);
  if (
    ice.rezzed ||
    definition.type !== "ice" ||
    ice.controller !== "corp" ||
    ice.zone.side !== "corp" ||
    ice.zone.zone !== "serverIce" ||
    !host.state.corp.servers.some((s) => s.ice.includes(iceId))
  )
    return [];
  const variable = variableRezForDefinition(definition);
  if (variable?.kind === "alternate_subtype") {
    return [
      {
        value: 0,
        additional: 0,
        subtypes: stableSubtypeList(variable.baseSubtypes),
      },
      {
        value: 1,
        additional: variable.additionalCost,
        subtypes: stableSubtypeList(variable.alternateSubtypes),
      },
    ].flatMap((variant) => {
      const quote = quoteCorpRezCost(host.state, iceId, {
        ...options,
        selectedIceSubtypes: variant.subtypes,
        additionalCreditCost: variant.additional,
      });
      if (!quote.canPay) return [];
      const beforeVariable = quoteCorpRezCost(host.state, iceId, {
        ...options,
        selectedIceSubtypes: variant.subtypes,
      });
      return [
        buildLegalAction(
          host.state,
          "corp",
          "rez_ice",
          `${definition.title} als ${variant.subtypes.join("/")} rezzen`,
          iceId,
          costQuoteToLegalActionCosts(quote),
          {
            ...costQuotePublicPayload(quote),
            cardId: iceId,
            variableRezKind: variable.kind,
            variableRezValue: variant.value,
            variableRezAdditionalCost: variant.additional,
            baseRezCost: beforeVariable.finalCredits,
            rezCostPaid: quote.finalCredits,
            selectedSubtypesAfterRez: variant.subtypes.join(","),
          },
        ),
      ];
    });
  }
  const rezQuote = quoteCorpRezCost(host.state, iceId, options);
  if (!rezQuote.canPay) return [];
  const operationSourceId = options.operationCreditReductionSourceCardId;
  const derezDiscount =
    options.derezDiscount &&
    exactIceRezDerezDiscount(
      host.state,
      iceId,
      options.derezDiscount.sourceCardInstanceId,
      options.derezDiscount.donorIceInstanceId,
    );
  const approachDiscounts = currentNextApproachRezDiscounts(host.state, iceId);
  const approachReduction = approachDiscounts.reduce(
    (sum, record) => sum + record.amount,
    0,
  );
  const reductions =
    approachReduction +
    Number(
      operationSourceId
        ? operationIceRezCreditReduction(host.state, operationSourceId)
        : 0,
    ) +
    (derezDiscount?.discountCredits ?? 0);
  const regularQuote =
    operationSourceId || derezDiscount
      ? quoteCorpRezCost(host.state, iceId, {
          ...(options.discountedRezSourceCardId
            ? { discountedRezSourceCardId: options.discountedRezSourceCardId }
            : {}),
        })
      : rezQuote;
  const variableActions = variableIceRezActions(
    host,
    iceId,
    definition,
    {
      ...regularQuote,
      // Enumeration needs the unsaturated reduction; each real price is re-quoted below.
      finalCredits:
        regularQuote.finalCredits +
        Number(regularQuote.publicPayload.nextApproachRezDiscountApplied ?? 0),
    },
    reductions,
  );
  if (variableRezForDefinition(definition))
    return variableActions.flatMap((candidate) => {
      if (!operationSourceId && !derezDiscount && !approachDiscounts.length)
        return [candidate];
      const additionalCreditCost = candidate.payload?.variableRezAdditionalCost;
      if (typeof additionalCreditCost !== "number")
        throw Error("Variable Rez-Kosten fehlen.");
      const quote = quoteCorpRezCost(host.state, iceId, {
        ...options,
        additionalCreditCost,
      });
      if (!quote.canPay) return [];
      return [
        buildLegalAction(
          host.state,
          "corp",
          "rez_ice",
          candidate.label,
          iceId,
          costQuoteToLegalActionCosts(quote),
          {
            ...candidate.payload,
            ...costQuotePublicPayload(quote),
            rezCostPaid: quote.finalCredits,
          },
        ),
      ];
    });
  const sourceId =
    derezDiscount?.sourceCardInstanceId ?? options.discountedRezSourceCardId;
  const label = derezDiscount
    ? `${host.cards.definitionFor(derezDiscount.sourceCardInstanceId).title}: ${host.cards.definitionFor(derezDiscount.donorIceInstanceId).title} (${derezDiscount.donorServerId}) derezzen, ${definition.title} rezzen`
    : sourceId
      ? `${host.cards.definitionFor(sourceId).title}: ${definition.title} rezzen`
      : `${definition.title} rezzen`;
  return [
    buildLegalAction(
      host.state,
      "corp",
      "rez_ice",
      label,
      iceId,
      costQuoteToLegalActionCosts(rezQuote),
      costQuotePublicPayload(rezQuote),
    ),
  ];
}

export function buildCorpTraceSelfRezActions(
  host: RunRezWindowHost,
): LegalAction[] {
  if (!host.state.trace) return [];
  const actions: LegalAction[] = [];
  for (const server of host.state.corp.servers
    .slice()
    .sort((left, right) => left.id.localeCompare(right.id))) {
    for (const cardId of server.root.slice().sort()) {
      const instance = host.state.cardInstances[cardId];
      if (!instance || instance.rezzed || instance.controller !== "corp")
        continue;
      const definition = host.cards.definitionFor(cardId);
      if (definition.type !== "asset" && definition.type !== "upgrade")
        continue;
      const permitsTraceRez = cardImplementationForDefinitionId(
        definition.id,
      )?.selfRezWindows?.some((window) => window.kind === "trace_attempt");
      if (!permitsTraceRez) continue;
      const rezQuote = quoteCorpRootRezCost(host.state, cardId);
      if (!rezQuote.canPay) continue;
      actions.push(
        buildLegalAction(
          host.state,
          "corp",
          "rez_card",
          `${definition.title} während des Trace rezzen`,
          cardId,
          costQuoteToLegalActionCosts(rezQuote),
          {
            ...costQuotePublicPayload(rezQuote),
            traceWindowSelfRez: true,
          },
        ),
      );
    }
  }
  return actions;
}

export function buildCorpRunRootRezActions(
  host: RunRezWindowHost,
  previewDeclaration = false,
): LegalAction[] {
  const run = host.state.run;
  if (!run) return [];
  const attackedServer = host.servers.mustServer(run.attackedServerId);
  const actions: LegalAction[] = [];
  for (const server of host.state.corp.servers
    .slice()
    .sort((left, right) => left.id.localeCompare(right.id))) {
    for (const cardId of server.root.slice().sort()) {
      const instance = host.state.cardInstances[cardId];
      if (!instance || instance.rezzed) continue;
      const definition = host.cards.definitionFor(cardId);
      if (definition.type !== "asset" && definition.type !== "upgrade")
        continue;
      const rezQuote = quoteCorpRootRezCost(host.state, cardId);
      if (!rezQuote.canPay) continue;
      if (
        !rootRezLifecycleIsSolvable(
          host,
          definition,
          server,
          previewDeclaration,
        )
      )
        continue;
      const action = buildLegalAction(
        host.state,
        "corp",
        "rez_card",
        `${definition.title} in ${server.label} rezzen`,
        cardId,
        costQuoteToLegalActionCosts(rezQuote),
        {
          ...costQuotePublicPayload(rezQuote),
          rezInterruptJackOutEligible: true,
        },
      );
      const creditOutcomeQuote = quoteCorpRootRezCreditOutcome(
        host.state,
        cardId,
        action.actionId,
        rezQuote.finalCredits,
      );
      const discountedIceQuote = quoteCorpRootRezDiscountedIce(
        host.state,
        action,
      );
      if (discountedIceQuote) {
        action.payload = {
          ...(action.payload ?? {}),
          rootRezDiscountedIceQuoteJson: JSON.stringify(discountedIceQuote),
        };
      }
      if (creditOutcomeQuote) {
        action.payload = {
          ...(action.payload ?? {}),
          ...corpRootRezCreditOutcomeQuotePayload(creditOutcomeQuote),
        };
      }
      if (rootRezDelaysAgendaAccess(host, server, cardId, definition)) {
        action.payload = { ...action.payload, rootRezDelaysAgendaAccess: true };
      }
      const fortRunRezSupportQuote = quoteCorpFortRunRezSupport(
        host.state,
        cardId,
        action.actionId,
        rezQuote.finalCredits,
      );
      if (fortRunRezSupportQuote) {
        action.payload = {
          ...(action.payload ?? {}),
          ...corpFortRunRezSupportQuotePayload(fortRunRezSupportQuote),
        };
      }
      actions.push(action);
    }
  }
  actions.push(
    ...buildRegisteredRunWindowActions(
      host.fortPass,
      run,
      attackedServer,
      "corp_root_rez_window",
    ),
  );
  return actions;
}

function rootRezDelaysAgendaAccess(
  host: RunRezWindowHost,
  server: CorpServer,
  source: CardInstanceId,
  definition: CardDefinition,
): boolean {
  const run = host.state.run;
  if (
    server.kind !== "remote" ||
    host.state.timingPoint !== "run.movement_rez_window" ||
    run?.position.kind !== "server" ||
    (run.accessServerOverride ?? run.attackedServerId) !== server.id ||
    run.breach ||
    run.successfulRunAccessReplacement ||
    cardImplementationForDefinitionId(definition.id)?.hiddenReplacementLongtail
      ?.kind !== "delayed_agenda_access_replacement"
  )
    return false;

  const sourceIndex = server.root.indexOf(source);
  const activeSourceIndex = server.root.findIndex(
    (id) =>
      host.cards.cardInstanceFor(id).rezzed &&
      cardImplementationForDefinitionId(host.cards.definitionFor(id).id)
        ?.hiddenReplacementLongtail?.kind ===
        "delayed_agenda_access_replacement",
  );
  return server.root.some(
    (id, index) =>
      index > sourceIndex &&
      (activeSourceIndex < 0 || index < activeSourceIndex) &&
      host.cards.definitionFor(id).type === "agenda",
  );
}

function rootRezLifecycleIsSolvable(
  host: RunRezWindowHost,
  definition: CardDefinition,
  server: CorpServer,
  previewDeclaration: boolean,
): boolean {
  if (!requiresFortReplacementRezWindow(definition.id)) return true;
  if (!fortReplacementRezWindow(host.state, server, previewDeclaration))
    return false;
  return host.callbacks.canReplaceFortCardsFromHq(server.id);
}

export function buildCorpRunRootRezWindowActions(
  host: RunRezWindowHost,
): LegalAction[] {
  const run = host.state.run;
  if (!run) return [];
  const server = host.servers.mustServer(run.attackedServerId);
  const isFortPassWindow = host.state.timingPoint === "run.jack_out_window";
  const actions = isFortPassWindow
    ? buildRegisteredRunWindowActions(
        host.fortPass,
        run,
        server,
        "corp_fort_pass_window",
      )
    : host.state.timingPoint === "run.movement_rez_window"
      ? buildCorpRunRootRezActions(host)
      : [];
  if (!isCorpRunRootRezWindowOpen(host)) return [];
  return [
    ...actions,
    buildLegalAction(
      host.state,
      "corp",
      "decline_rez",
      isFortPassWindow
        ? "Keine Fort-Aktion / Weiter"
        : "Nichts rezzen / Weiter",
      "game_rule",
      [],
      {
        ...(isFortPassWindow
          ? { runFortPassPass: true }
          : { runRootRezPass: true }),
        serverId: server.id,
        serverLabel: server.label,
      },
    ),
  ];
}

export function corpRunRootRezActionsAvailable(
  host: RunRezWindowHost,
): boolean {
  return (
    holdsEmptyWindows(host.state, "corp") ||
    // Probe before the Runner gets the opportunity to jack out. Actual rez requires movement.
    buildCorpRunRootRezActions(host, host.state.activeSide === "runner")
      .length > 0 ||
    host.callbacks.corpDuringRunCardImplementationLegalActions().length > 0
  );
}

export function isCorpRunRootRezWindowOpen(host: RunRezWindowHost): boolean {
  const run = host.state.run;
  if (!run) return false;
  const server = host.servers.mustServer(run.attackedServerId);
  if (host.state.timingPoint === "run.jack_out_window") {
    if (run.fortPassWindowPassedKeys?.includes(corpRunFortPassWindowKey(run)))
      return false;
    return (
      holdsEmptyWindows(host.state, "corp") ||
      buildRegisteredRunWindowActions(
        host.fortPass,
        run,
        server,
        "corp_fort_pass_window",
      ).length > 0 ||
      host.callbacks.corpDuringRunCardImplementationLegalActions().length > 0
    );
  }
  if (host.state.timingPoint !== "run.movement_rez_window") return false;
  const key = corpRunRootRezWindowKey(run);
  if (run.rootRezWindowPassedKeys?.includes(key)) return false;
  if (run.rootRezWindowPendingPassKeys?.includes(key)) return true;
  return corpRunRootRezActionsAvailable(host);
}

export function corpRunFortPassWindowKey(run: ActiveRun): string {
  return `fort-pass:${corpRunRootRezWindowKey(run)}`;
}

export function corpRunRootRezWindowKey(run: ActiveRun): string {
  const position =
    run.position.kind === "ice"
      ? `ice:${run.position.serverId}:${run.position.iceIndex}`
      : `server:${run.position.serverId}`;
  return `${run.runId}:${position}`;
}

/** An ability used in the movement window can consume its last remaining offer.
 * The window then stays open until the Corp passes, as it does after a rez. */
export function holdMovementRootRezWindowForPass(
  state: GameState,
  legalAction: LegalAction,
): void {
  if (
    state.timingPoint !== "run.movement_rez_window" ||
    !state.run ||
    legalAction.side !== "corp" ||
    (legalAction.type !== "activated_card_ability" &&
      legalAction.type !== "trigger_ability")
  )
    return;
  addPendingRootRezWindowPass(state.run);
}

function addPendingRootRezWindowPass(run: ActiveRun): void {
  run.rootRezWindowPendingPassKeys = Array.from(
    new Set([
      ...(run.rootRezWindowPendingPassKeys ?? []),
      corpRunRootRezWindowKey(run),
    ]),
  ).sort();
}

export function passCorpRunRootRezWindow(
  host: RunRezWindowHost,
  legalAction: LegalAction,
): RunRezWindowResult {
  const timingPoint = host.state.timingPoint;
  if (
    timingPoint !== "run.jack_out_window" &&
    timingPoint !== "run.movement_rez_window"
  )
    throw new Error("Root-Rez-Fenster ist nicht offen.");
  const run = mustRun(host.state);
  const server = host.servers.mustServer(run.attackedServerId);
  const isFortPassWindow = timingPoint === "run.jack_out_window";
  // The offer was bound before applying the hold policy for subsequent windows.
  // Rechecking availability here would close an already offered empty window.
  if (
    legalAction.timingPoint !== timingPoint ||
    legalAction.payload?.serverId !== server.id ||
    (isFortPassWindow
      ? legalAction.payload.runFortPassPass
      : legalAction.payload.runRootRezPass) !== true
  )
    throw new Error("Der Pass gehört nicht zum aktuellen Run-Fenster.");
  const key = isFortPassWindow
    ? corpRunFortPassWindowKey(run)
    : corpRunRootRezWindowKey(run);
  const passed = isFortPassWindow
    ? run.fortPassWindowPassedKeys
    : run.rootRezWindowPassedKeys;
  if (passed?.includes(key))
    throw new Error("Root-Rez-Fenster wurde bereits geschlossen.");
  const updated = [...(passed ?? []), key].sort();
  if (isFortPassWindow) {
    run.fortPassWindowPassedKeys = updated;
  } else {
    run.rootRezWindowPassedKeys = updated;
    run.rootRezWindowPendingPassKeys = (
      run.rootRezWindowPendingPassKeys ?? []
    ).filter((candidate) => candidate !== key);
    if (run.rootRezWindowPendingPassKeys.length === 0)
      delete run.rootRezWindowPendingPassKeys;
  }
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    ...(isFortPassWindow
      ? { runFortPassPass: true }
      : { runRootRezPass: true }),
    serverId: server.id,
    serverLabel: server.label,
  };
  if (isFortPassWindow) host.state.activeSide = "runner";
  else host.callbacks.continueAfterRootRez(legalAction);
  return {
    handled: true,
    serverId: server.id,
    continueAfterRez: true,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

export function handleRunRootRezPostRez(
  host: RunRezWindowHost,
  rezzedCardId: CardInstanceId,
  legalAction?: LegalAction,
): RootRezContinuationResult {
  const run = host.state.run;
  if (host.state.timingPoint === "run.movement_rez_window" && run)
    addPendingRootRezWindowPass(run);
  const rezInterruptResult = startRezInterruptJackOutChoice(
    host,
    rezzedCardId,
    legalAction,
  );
  if (rezInterruptResult.handled) return rezInterruptResult;
  const rootEffect = resolveCorpRootRezEffect(host, rezzedCardId, legalAction);
  if (host.state.pendingChoice) {
    return {
      handled: true,
      rezzedCardId,
      resolvedPayload: legalAction?.payload,
      stateChanged: true,
    };
  }
  closeEmptyMovementRootRezWindowAfterRez(host);
  if (rootEffect.handled) {
    host.callbacks.continueAfterRootRez(legalAction);
    return { ...rootEffect, continueAfterRez: true };
  }
  host.callbacks.continueAfterRootRez(legalAction);
  return {
    handled: true,
    rezzedCardId,
    continueAfterRez: true,
    resolvedPayload: legalAction?.payload,
    stateChanged: true,
  };
}

function closeEmptyMovementRootRezWindowAfterRez(host: RunRezWindowHost): void {
  const run = host.state.run;
  if (
    host.state.timingPoint !== "run.movement_rez_window" ||
    !run ||
    holdsEmptyWindows(host.state, "corp") ||
    buildCorpRunRootRezActions(host).length > 0
  )
    return;
  const key = corpRunRootRezWindowKey(run);
  run.rootRezWindowPassedKeys = Array.from(
    new Set([...(run.rootRezWindowPassedKeys ?? []), key]),
  ).sort();
  run.rootRezWindowPendingPassKeys = (
    run.rootRezWindowPendingPassKeys ?? []
  ).filter((candidate) => candidate !== key);
  if (run.rootRezWindowPendingPassKeys.length === 0)
    delete run.rootRezWindowPendingPassKeys;
}

export function resolveCorpRootRezEffect(
  host: RunRezWindowHost,
  cardId: CardInstanceId,
  legalAction?: LegalAction,
): RootRezEffectResult {
  const definition = host.cards.definitionFor(cardId);
  const resolver = cardImplementationCorpRootRezResolver(definition);
  if (!resolver) return { handled: false, rezzedCardId: cardId };
  resolver.resolve(host.state);
  if (isObligationDebtDefinition(definition.id)) {
    const acmeLongtail =
      remainingReplacementLongtailImplementationForDefinition(definition.id);
    const gainedCredits =
      acmeLongtail?.kind === "obligation_debt"
        ? acmeLongtail.gainCreditsOnRez
        : 12;
    if (host.state.pendingCorpCreditGainReplacement) {
      host.state.pendingCorpCreditGainReplacement.continuation = {
        kind: "corp_root_rez_obligation",
        sourceCardId: cardId,
        sourceDefinitionId: definition.id,
        gainedCredits,
      };
    } else {
      finishObligationDebtRootRez(host, cardId, gainedCredits, legalAction);
    }
  }
  return {
    handled: true,
    rezzedCardId: cardId,
    sourceDefinitionId: definition.id,
    rootEffectResolved: true,
    resolvedPayload: legalAction?.payload,
    stateChanged: true,
  };
}

function finishObligationDebtRootRez(
  host: RunRezWindowHost,
  cardId: CardInstanceId,
  gainedCredits: number,
  legalAction?: LegalAction,
): void {
  host.callbacks.addActiveObligation(1);
  host.callbacks.trashCorpInstalledCardToArchives(cardId, legalAction);
  if (!legalAction) return;
  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    gainedCredits,
    selfTrashed: true,
    obligationDebtActive: host.callbacks.activeObligationCount() > 0,
    obligationDebtCountAfter: host.callbacks.activeObligationCount(),
    corpCreditsAfter: host.state.corp.credits,
  };
}

export function resumeObligationDebtRootRezAfterCreditGain(
  host: RunRezWindowHost,
  legalAction: LegalAction,
  continuation: Extract<
    CardCreditGainContinuation,
    { kind: "corp_root_rez_obligation" }
  >,
): void {
  const source = host.state.cardInstances[continuation.sourceCardId];
  if (
    !source ||
    source.definitionId !== continuation.sourceDefinitionId ||
    !host.state.corp.servers.some((server) =>
      server.root.includes(continuation.sourceCardId),
    )
  )
    throw new Error("Die Obligation-Quelle ist nicht mehr installiert.");
  finishObligationDebtRootRez(
    host,
    continuation.sourceCardId,
    continuation.gainedCredits,
    legalAction,
  );
}

export function startRezInterruptJackOutChoice(
  host: RunRezWindowHost,
  rezzedCardId: string,
  legalAction?: LegalAction,
): RezInterruptJackOutWindowResult {
  const run = host.state.run;
  if (!run) return { handled: false };
  const rezzedCardInstanceId = rezzedCardId as CardInstanceId;
  const definition = host.cards.definitionFor(rezzedCardInstanceId);
  if (definition.type !== "asset" && definition.type !== "upgrade")
    return { handled: false };
  const rezInterruptSourceId = installedRezInterruptJackOutSourceIds(host)[0];
  if (!rezInterruptSourceId) return { handled: false };
  if (
    !host.servers
      .mustServer(run.attackedServerId)
      .root.includes(rezzedCardInstanceId)
  )
    return { handled: false };
  if (host.state.pendingChoice)
    throw new Error("Es ist bereits eine Choice offen.");
  run.rezInterruptPendingRezCardId = rezzedCardInstanceId;
  run.rezInterruptPendingRezTimingPoint = host.state.timingPoint;
  run.rezInterruptPendingRezActiveSide = host.state.activeSide;
  host.state.pendingChoice = {
    choiceId: `rez_interrupt_jack_out_${host.state.stateVersion + 1}`,
    side: "runner",
    source: bindChoiceSource("rez_interrupt.jack_out", {
      sourceCardId: rezInterruptSourceId,
      rezzedCardId,
      stateVersion: host.state.stateVersion + 1,
    }),
    prompt: "Run nach dem Rez abbrechen?",
    presentationKey: "jack_out_after_rez",
    kind: "select_option",
    options: [
      {
        id: "jack_out",
        label: "Run abbrechen",
        publicLabel: "Rez-Interrupt nutzen",
        value: "jack_out",
      },
      {
        id: "pass",
        label: "Nicht nutzen",
        publicLabel: "Rez-Interrupt nicht nutzen",
        value: "pass",
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: host.state.stateVersion + 1,
    visibility: "public",
  };
  host.state.activeSide = "runner";
  if (legalAction) {
    const serverLabel = host.servers.publicServerLabel(run.attackedServerId);
    const rezInterruptSourceDefinitionId =
      host.cards.definitionFor(rezInterruptSourceId).id;
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      v1922RunnerProgramAbility: "rez_interrupt_jack_out_choice",
      sourceDefinitionId: rezInterruptSourceDefinitionId,
      rezInterruptSourceCardId: rezInterruptSourceId,
      rezzedCardDefinitionId: definition.id,
      ...(serverLabel ? { serverLabel } : {}),
      rezInterruptChoiceOpened: true,
    };
  }
  return {
    handled: true,
    rezzedCardId: rezzedCardInstanceId,
    sourceDefinitionId: host.cards.definitionFor(rezInterruptSourceId).id,
    sourceCardId: rezInterruptSourceId,
    rezInterruptChoiceStarted: true,
    resolvedPayload: legalAction?.payload,
    stateChanged: true,
  };
}

export function resolveRezInterruptJackOutChoice(
  host: RunRezWindowHost,
  legalAction: LegalAction,
  playerAction: PlayerAction,
): RezInterruptJackOutWindowResult {
  const choice = host.state.pendingChoice;
  if (!choice || !isChoiceSourceOf(choice.source, "rez_interrupt.jack_out"))
    throw new Error("Rez-Interrupt-Choice ist nicht offen.");
  const { sourceCardId: rezInterruptSourceId, rezzedCardId } =
    readChoiceBindings(choice.source, "rez_interrupt.jack_out") ?? {};
  if (
    !rezInterruptSourceId ||
    !host.cards.runnerInstalledProgramIds().includes(rezInterruptSourceId)
  )
    throw new Error("Die Rez-Interrupt-Quelle ist nicht mehr installiert.");
  const rezInterruptSourceCardId = rezInterruptSourceId;
  const rezInterruptSourceDefinitionId = host.cards.definitionFor(
    rezInterruptSourceCardId,
  ).id;
  if (
    !hasRunEncounterInterventionKind(
      host,
      rezInterruptSourceCardId,
      "jack_out_after_corp_rezzes_upgrade_or_node_before_effect",
    )
  )
    throw new Error("Die Rez-Interrupt-Quelle ist nicht mehr installiert.");
  const run = mustRun(host.state);
  if (
    !rezzedCardId ||
    run.rezInterruptPendingRezCardId !== rezzedCardId ||
    !host.servers
      .mustServer(run.attackedServerId)
      .root.includes(rezzedCardId as CardInstanceId)
  )
    throw new Error("Das Rez-Interrupt-Rezziel ist nicht mehr gueltig.");
  const rezzedCardInstanceId = rezzedCardId as CardInstanceId;
  const rezzedDefinition = host.cards.definitionFor(rezzedCardInstanceId);
  if (rezzedDefinition.type !== "asset" && rezzedDefinition.type !== "upgrade")
    throw new Error("Der Rez-Interrupt reagiert nur auf Nodes oder Upgrades.");
  if (!host.cards.cardInstanceFor(rezzedCardInstanceId).rezzed)
    throw new Error("Das Rez-Interrupt-Rezziel ist nicht gerezzt.");
  const selectedId =
    host.choices.selectedChoiceIds(playerAction.selectedChoices)[0] ?? "";
  const useRezInterrupt = selectedId === "jack_out";
  const pass = selectedId === "pass";
  if (!useRezInterrupt && !pass)
    throw new Error("Die Rez-Interrupt-Auswahl ist ungueltig.");
  const successfulRunWithoutAccess =
    useRezInterrupt && run.position.kind === "server";
  const serverLabel = host.servers.publicServerLabel(run.attackedServerId);
  const pendingTimingPoint = run.rezInterruptPendingRezTimingPoint;
  const pendingActiveSide = run.rezInterruptPendingRezActiveSide;
  delete run.rezInterruptPendingRezCardId;
  delete run.rezInterruptPendingRezTimingPoint;
  delete run.rezInterruptPendingRezActiveSide;
  delete host.state.pendingChoice;

  legalAction.payload = {
    ...(legalAction.payload ?? {}),
    v1922RunnerProgramAbility: "rez_interrupt_jack_out",
    sourceDefinitionId: rezInterruptSourceDefinitionId,
    rezInterruptSourceCardId: rezInterruptSourceCardId,
    rezzedCardDefinitionId: rezzedDefinition.id,
    ...(serverLabel ? { serverLabel } : {}),
    rezInterruptUsed: useRezInterrupt,
    successfulRunWithoutAccess,
  };

  if (useRezInterrupt) {
    host.callbacks.finishRun(successfulRunWithoutAccess, legalAction);
    return {
      handled: true,
      rezzedCardId: rezzedCardInstanceId,
      sourceCardId: rezInterruptSourceCardId,
      sourceDefinitionId: rezInterruptSourceDefinitionId,
      runnerJackedOut: true,
      rezInterruptResolved: true,
      successfulRunWithoutAccess,
      resolvedPayload: legalAction.payload,
      stateChanged: true,
    };
  }

  resolveCorpRootRezEffect(host, rezzedCardInstanceId, legalAction);
  if (host.state.run) {
    host.state.timingPoint =
      (pendingTimingPoint as GameState["timingPoint"] | undefined) ??
      "run.jack_out_window";
    host.state.activeSide = pendingActiveSide ?? "runner";
    host.callbacks.continueAfterRootRez(legalAction);
  }
  return {
    handled: true,
    rezzedCardId: rezzedCardInstanceId,
    sourceCardId: rezInterruptSourceCardId,
    sourceDefinitionId: rezInterruptSourceDefinitionId,
    rezInterruptResolved: true,
    successfulRunWithoutAccess,
    resolvedPayload: legalAction.payload,
    stateChanged: true,
  };
}

function variableIceRezActions(
  host: RunRezWindowHost,
  iceId: CardInstanceId,
  definition: CardDefinition,
  rezQuote: CostQuote,
  creditReduction = 0,
): LegalAction[] {
  const variableRez = variableRezForDefinition(definition);
  if (!variableRez) return [];
  const baseRezCost = rezQuote.finalCredits;
  const rezQuotePayload = costQuotePublicPayload(rezQuote);
  const availableAdditionalCredits =
    host.state.corp.credits +
    corpIceRezCreditsAvailable(host.state) +
    creditReduction -
    baseRezCost;
  if (availableAdditionalCredits < 0) return [];
  if (variableRez.kind === "x_strength") {
    const maxX = Math.min(
      variableRez.maxValue,
      Math.floor(
        availableAdditionalCredits / variableRez.additionalCostPerValue,
      ),
    );
    return Array.from(
      { length: Math.max(0, maxX - variableRez.minValue + 1) },
      (_, offset) => variableRez.minValue + offset,
    ).map((x) => {
      const totalCost = baseRezCost + x * variableRez.additionalCostPerValue;
      return buildLegalAction(
        host.state,
        "corp",
        "rez_ice",
        `${definition.title} mit X=${x} rezzen`,
        iceId,
        [{ credits: totalCost }],
        {
          ...rezQuotePayload,
          cardId: iceId,
          variableRezKind: variableRez.kind,
          baseRezCost,
          variableRezAdditionalCost: x * variableRez.additionalCostPerValue,
          variableRezValue: x,
          variableRezCap: variableRez.maxValue,
          rezCostPaid: totalCost,
          effectiveStrengthAfterRez: x,
          ...(variableRez.traceLimitFromValue
            ? { effectiveTraceLimitAfterRez: x }
            : {}),
        },
      );
    });
  }
  if (variableRez.kind === "x_counters") {
    // The effect has no printed cap: bound available choices by actual resources.
    const maxX = Math.floor(
      availableAdditionalCredits / variableRez.additionalCostPerValue,
    );
    return Array.from(
      { length: Math.max(0, maxX - variableRez.minValue + 1) },
      (_, offset) => {
        const value = variableRez.minValue + offset;
        const additionalCost = value * variableRez.additionalCostPerValue;
        const totalCost = baseRezCost + additionalCost;
        return buildLegalAction(
          host.state,
          "corp",
          "rez_ice",
          `${definition.title} mit X=${value} rezzen`,
          iceId,
          [{ credits: totalCost }],
          {
            ...rezQuotePayload,
            cardId: iceId,
            variableRezKind: variableRez.kind,
            baseRezCost,
            variableRezAdditionalCost: additionalCost,
            variableRezValue: value,
            rezCostPaid: totalCost,
            rezCounterType: variableRez.counterType,
            rezCountersAdded: value,
          },
        );
      },
    );
  }
  if (variableRez.kind === "paid_end_the_run_subroutines") {
    const maxSubroutineCount = Math.floor(
      availableAdditionalCredits / variableRez.additionalCostPerSubroutine,
    );
    return Array.from(
      { length: maxSubroutineCount + 1 },
      (_, subroutineCount) => {
        const additionalCost =
          subroutineCount * variableRez.additionalCostPerSubroutine;
        const totalCost = baseRezCost + additionalCost;
        return buildLegalAction(
          host.state,
          "corp",
          "rez_ice",
          `${definition.title} mit ${subroutineCount} ETR-Subroutinen rezzen`,
          iceId,
          [{ credits: totalCost }],
          {
            ...rezQuotePayload,
            cardId: iceId,
            variableRezKind: variableRez.kind,
            baseRezCost,
            variableRezAdditionalCost: additionalCost,
            variableRezValue: subroutineCount,
            rezCostPaid: totalCost,
            effectiveSubroutineCountAfterRez: subroutineCount,
          },
        );
      },
    );
  }
  const subtypeVariants = [
    {
      value: 0,
      additionalCost: 0,
      selectedSubtypes: stableSubtypeList(variableRez.baseSubtypes),
    },
    ...(availableAdditionalCredits >= variableRez.additionalCost
      ? [
          {
            value: 1,
            additionalCost: variableRez.additionalCost,
            selectedSubtypes: stableSubtypeList(variableRez.alternateSubtypes),
          },
        ]
      : []),
  ];
  return subtypeVariants.map((variant) => {
    const totalCost = baseRezCost + variant.additionalCost;
    return buildLegalAction(
      host.state,
      "corp",
      "rez_ice",
      `${definition.title} als ${variant.selectedSubtypes.join("/")} rezzen`,
      iceId,
      [{ credits: totalCost }],
      {
        ...rezQuotePayload,
        cardId: iceId,
        variableRezKind: variableRez.kind,
        baseRezCost,
        variableRezAdditionalCost: variant.additionalCost,
        variableRezValue: variant.value,
        rezCostPaid: totalCost,
        selectedSubtypesAfterRez: variant.selectedSubtypes.join(","),
      },
    );
  });
}

function variableRezForDefinition(
  definition: CardDefinition,
): CardVariableRezImplementation | undefined {
  return cardImplementationForDefinitionId(definition.id)?.variableRez;
}

function stableSubtypeList(subtypes: readonly string[]): string[] {
  return [
    ...new Set(subtypes.map((subtype) => normalizeSubtypeLabel(subtype))),
  ].sort();
}

function normalizeSubtypeLabel(subtype: string): string {
  return subtype
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function cardImplementationCorpRootRezResolver(
  definition: CardDefinition,
): CorpRootRezResolver | undefined {
  const gainCredits = immediateRootRezCreditGainForDefinition(definition.id);
  if (gainCredits === undefined) return undefined;
  return {
    name: "card_implementation_corp_root_rez_credit_outcome",
    resolve: (state) => {
      credits(state, "corp", gainCredits, {
        kind: "card_effect",
        sourceDefinitionId: definition.id,
        gainOrdinal: 1,
        reason: "corp_root_rez",
      });
    },
  };
}

function remainingReplacementLongtailImplementationForDefinition(
  definitionId: number,
) {
  return cardImplementationForDefinitionId(definitionId)
    ?.remainingReplacementLongtail;
}

function isObligationDebtDefinition(definitionId: number): boolean {
  return (
    remainingReplacementLongtailImplementationForDefinition(definitionId)
      ?.kind === "obligation_debt"
  );
}

function installedRezInterruptJackOutSourceIds(
  host: RunRezWindowHost,
): CardInstanceId[] {
  return host.cards
    .runnerInstalledProgramIds()
    .filter((cardId) =>
      hasRunEncounterInterventionKind(
        host,
        cardId,
        "jack_out_after_corp_rezzes_upgrade_or_node_before_effect",
      ),
    )
    .sort();
}

function runEncounterInterventionsForDefinition(
  definitionId: number,
): readonly CardRunEncounterInterventionImplementation[] {
  return (
    cardImplementationForDefinitionId(definitionId)
      ?.runEncounterInterventions ?? []
  );
}

function hasRunEncounterInterventionKind(
  host: RunRezWindowHost,
  cardId: CardInstanceId,
  kind: CardRunEncounterInterventionImplementation["kind"],
): boolean {
  return runEncounterInterventionsForDefinition(
    host.cards.definitionFor(cardId).id,
  ).some((intervention) => intervention.kind === kind);
}

function mustRun(state: GameState): ActiveRun {
  if (!state.run) throw new Error("Es läuft kein Run.");
  return state.run;
}
import { holdsEmptyWindows } from "../window-hold";
