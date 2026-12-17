import { corpOperationOrigin, scoredAgendaHostedOperationIds } from "../../mechanics/corp-operation-origin";
import {
  corpIceRezPaymentBalance,
  type CardDefinition,
  type CardInstanceId,
  type ChoiceOption,
  type CorpIceRezPaymentSelection,
  type CorpMulticompileStep,
  type CorpServer,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { canInstallCorpIceInServer } from "../install/corp-ice-install-restrictions";
import { canInstallCorpRootCardInServer } from "../install/corp-root-placement";
import {
  finalizeCorpIceInstallAfterExternalPayment,
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "../install/install-card";
import { quoteCorpIceInstallCost } from "../payment/corp-rez-cost";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { quoteCorpIceRezPayment } from "../payment/corp-ice-rez-payment";
import { corpOperationSurcharge } from "../payment/corp-operation-surcharge";
import { fixedPlayCostCredits } from "../payment/play-cost";
import {
  CORP_REZ_SUBTYPE_SOURCE,
  resolveCorpRezSubtypeChoice,
} from "../rez/corp-rez-subtype";
import { rezCard, type RezCardHost } from "../rez/rez-card";
import { buildCanonicalPaidIceRezActions } from "../run/run-rez-window";
import type { RunRezWindowHost } from "../run/windows/run-window-host";
import {
  corpRootAssetIdsInServer,
  definitionFor,
} from "../state/card-server-lookup";
import { spendClick, spendCredits } from "../state/economy-mutation";
import { nextCanonicalRemoteServerId } from "../state/remote-server-id";
import { removeFromAllZones } from "../state/zone-mutation";
import { buildLegalAction } from "../turn/action-builders";
import { corpNewDataFortCreationLocked } from "../turn/corp-data-fort-lock";
import { buildCorpRootRezAction } from "../turn/corp-root-rez-action";

export const MULTICOMPILE_CHOICE = "corp.paid_same_title_multicompile";
type Placement = Pick<
  CorpMulticompileStep,
  "cardId" | "destinationId" | "replacementId"
>;
export type MulticompileHosts = {
  install: (state: GameState) => InstallCardHost;
  rez: (state: GameState) => RezCardHost;
  runRez: (state: GameState) => RunRezWindowHost;
};
type PublicStep = {
  definitionId: number;
  serverId: ServerId;
  installCredits: number;
  rezCredits: number;
};
type Installed = {
  batchAction: LegalAction;
  server: CorpServer;
  installCredits: number;
  rezzedOnInstall: boolean;
};
const credits = (action: LegalAction) =>
  action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
const validMain = (state: GameState) =>
  state.activeSide === "corp" &&
  state.timingPoint === "corp_action.main" &&
  state.phase === "corp_action_phase" &&
  !state.run;
const titleOf = (definition: CardDefinition) =>
  definition.title.trim().toLocaleLowerCase("en-US");
const qtyLimit = (definition: CardDefinition) => {
  const rule = cardImplementationForDefinitionId(definition.id)?.corpUtility;
  return rule?.kind === "pay_for_same_title_hq_install_then_rez"
    ? rule.maximumCopies
    : 0;
};
function cardInHq(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  if (
    !card ||
    card.zone.side !== "corp" ||
    card.zone.zone !== "hq" ||
    !state.corp.hq.includes(id) ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    card.rezzed
  )
    return undefined;
  const def = definitionFor(state, id);
  return def.type === "ice" || def.type === "asset" || def.type === "upgrade"
    ? def
    : undefined;
}

function placements(state: GameState, title?: string): Placement[] {
  const targets = state.corp.servers.map((server) => ({
    id: server.id as ServerId,
    server,
  }));
  const fresh = nextCanonicalRemoteServerId(state.corp.servers);
  if (fresh && !corpNewDataFortCreationLocked(state))
    targets.push({
      id: "new_remote",
      server: {
        id: fresh,
        kind: "remote",
        label: "Neues Datenfort",
        root: [],
        ice: [],
      },
    });
  return state.corp.hq.flatMap((cardId) => {
    const def = cardInHq(state, cardId);
    if (!def || (title !== undefined && titleOf(def) !== title)) return [];
    return targets.flatMap(({ id: destinationId, server }): Placement[] => {
      if (def.type === "ice")
        return canInstallCorpIceInServer(def, server)
          ? [{ cardId, destinationId }]
          : [];
      if (canInstallCorpRootCardInServer(state, def, server))
        return [{ cardId, destinationId }];
      return def.type === "asset"
        ? corpRootAssetIdsInServer(state, server)
            .filter((id) =>
              canInstallCorpRootCardInServer(state, def, server, id),
            )
            .map((replacementId) => ({ cardId, destinationId, replacementId }))
        : [];
    });
  });
}

function installCopy(
  state: GameState,
  hosts: MulticompileHosts,
  placement: Placement,
  optimistic: boolean,
): Installed {
  const { cardId, destinationId, replacementId } = placement;
  const definition = cardInHq(state, cardId);
  if (!definition) throw Error("multicompile_selected_hq_card_changed");
  const original = hosts.install(state);
  // Never expose trial die rolls as information in private first-step options.
  const host = optimistic
    ? {
        ...original,
        counters: { ...original.counters, rollDeterministicDie: () => 1 },
      }
    : original;
  const ice = definition.type === "ice";
  const batchAction = buildLegalAction(
    state,
    "corp",
    "install_card",
    definition.title,
    cardId,
    [],
    {
      cardId,
      serverId: destinationId,
      placement: ice ? "ice" : "root",
      ...(replacementId ? { replacedRootCardId: replacementId } : {}),
    },
  );
  const before = state.corp.credits;
  let server: CorpServer;
  if (ice) {
    if (destinationId === "new_remote")
      host.servers.assertCorpCanCreateNewDataFort();
    server =
      destinationId === "new_remote"
        ? host.servers.createRemote()
        : host.servers.mustServer(destinationId);
    if (!canInstallCorpIceInServer(definition, server))
      throw Error("multicompile_illegal_ice_fort");
    const quote = quoteCorpIceInstallCost(state, cardId, server);
    if (!quote.canPay) throw Error("multicompile_cannot_pay_install");
    host.payment.spendCredits("corp", quote.finalCredits);
    finalizeCorpIceInstallAfterExternalPayment(
      host,
      cardId,
      server,
      batchAction,
    );
  } else {
    const actual = installCorpRootCardFromEffect(
      host,
      batchAction,
      cardId,
      destinationId,
    );
    server = host.servers.mustServer(actual.id);
  }
  return {
    batchAction,
    server,
    installCredits: before - state.corp.credits,
    rezzedOnInstall: state.cardInstances[cardId]?.rezzed === true,
  };
}
function isHere(state: GameState, id: CardInstanceId, server: CorpServer) {
  return (
    state.cardInstances[id]?.zone.side === "corp" &&
    (server.root.includes(id) || server.ice.includes(id))
  );
}
function rezSignature(action: LegalAction) {
  const p = action.payload;
  return JSON.stringify([
    p?.variableRezKind,
    p?.variableRezValue,
    p?.selectedSubtypesAfterRez,
    p?.iceRezDerezSourceCardId,
    p?.iceRezDerezDonorIceId,
  ]);
}
function availableRez(
  state: GameState,
  hosts: MulticompileHosts,
  id: CardInstanceId,
  root: boolean,
  sourceId: CardInstanceId,
) {
  return root
    ? [buildCorpRootRezAction(state, id, "Rez")].filter(
        (a): a is LegalAction => a !== undefined,
      )
    : buildCanonicalPaidIceRezActions(hosts.runRez(state), id).map(
        (action) => ({
          ...action,
          payload: { ...action.payload, multicompileRezSourceCardId: sourceId },
        }),
      );
}
function fundingVariants(state: GameState, action: LegalAction, root: boolean) {
  const quote = root ? undefined : quoteCorpIceRezPayment(state, action);
  if (!quote) return [undefined];
  // Offer both all-possible hosted funding and the minimum necessary hosted
  // funding, without spending any bank before the complete plan is confirmed.
  const base = corpIceRezPaymentBalance(quote, []);
  if (!base) return [];
  const variants = [
    Math.max(0, quote.creditCost - base.automaticCredits),
    Math.max(
      0,
      quote.creditCost - base.automaticCredits - quote.regularCreditsAvailable,
    ),
  ];
  const seen = new Set<string>();
  return variants.flatMap((maximum) => {
    let needed = maximum;
    const funding: CorpIceRezPaymentSelection[] = [];
    for (const source of quote.sources) {
      if (source.automaticAmount !== undefined) continue;
      const amount = Math.min(needed, source.available);
      if (amount > 0)
        funding.push({
          sourceCardInstanceId: source.sourceCardInstanceId,
          amount,
        });
      needed -= amount;
    }
    const key = JSON.stringify(funding);
    if (seen.has(key) || !corpIceRezPaymentBalance(quote, funding)?.canPay)
      return [];
    seen.add(key);
    return [funding];
  });
}
function executeRez(
  state: GameState,
  hosts: MulticompileHosts,
  action: LegalAction,
  root: boolean,
  funding?: CorpIceRezPaymentSelection[],
) {
  const done = rezCard(hosts.rez(state), action.source, root, action, {
    runContinuation: "none",
    ...(funding ? { selectedRezPayment: funding } : {}),
  });
  if (!done && !state.pendingChoice) throw Error("multicompile_rez_incomplete");
}
function canonicalSubtypePending(state: GameState, target: CardInstanceId) {
  const choice = state.pendingChoice;
  return (
    choice?.source === CORP_REZ_SUBTYPE_SOURCE &&
    choice.sourceCardInstanceId === target &&
    choice.continuation?.family === "corp_rez_subtype" &&
    choice.continuation.after === "complete" &&
    Boolean(choice.options.length)
  );
}

/** The single currently supported rez-time subtype choice is free and applies
 * only to the subtype-specific run modifier of this root. It cannot change
 * the placement/rez costs of further copies of that same root. */
function actualRezCompleted(state: GameState, target: CardInstanceId): boolean {
  const instance = state.cardInstances[target];
  if (!instance) return false;
  if (instance.rezzed) return true;
  // Some printed cards are legitimately rezzed and then immediately leave the
  // fort as their own on-rez effect. The hidden new R&D position stays private.
  return (
    instance.zone.side === "corp" &&
    instance.zone.zone === "rd" &&
    state.corp.rd.includes(target) &&
    cardImplementationForDefinitionId(
      instance.definitionId,
    )?.lifecycle?.on_rez?.some(
      (effect) => effect.kind === "shuffle_source_into_corp_rd",
    ) === true
  );
}

function settleProjectedSubtype(state: GameState, target: CardInstanceId) {
  if (!state.pendingChoice) return;
  if (!canonicalSubtypePending(state, target))
    throw Error("multicompile_unprojectable_rez_followup");
  const choice = state.pendingChoice;
  const first = choice.options[0]!;
  // There is no intervening Engine event inside this trial. Only the live
  // public subtype window consumes a state version.
  choice.stateVersion = state.stateVersion;
  const action = buildLegalAction(
    state,
    "corp",
    "resolve_choice",
    "Projection",
    "game_rule",
    [],
    { choiceId: choice.choiceId },
  );
  resolveCorpRezSubtypeChoice(state, action, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [first.id],
    },
  });
}

function copy(state: GameState): GameState {
  // Native trial effects work on the cloned board. Completed event records
  // are immutable inputs to lifecycle/credit quotes, not re-executed.
  const { eventLog, ...board } = state;
  return { ...structuredClone(board), eventLog: [...eventLog] };
}
function stepChoices(
  state: GameState,
  hosts: MulticompileHosts,
  sourceId: CardInstanceId,
  title?: string,
  onlyFirst = false,
) {
  const results: CorpMulticompileStep[] = [];
  for (const placement of placements(state, title)) {
    const projected = copy(state);
    const definition = definitionFor(projected, placement.cardId);
    try {
      const row = installCopy(projected, hosts, placement, true);
      if (
        !isHere(projected, placement.cardId, row.server) ||
        projected.pendingChoice ||
        projected.winner
      )
        continue;
      if (row.rezzedOnInstall) {
        results.push({
          ...placement,
          placedServerId: row.server.id,
          definitionId: definition.id,
          installCredits: row.installCredits,
          rezCredits: 0,
          rezSignature: "install_rezzes",
        });
        if (onlyFirst) return results;
        continue;
      }
      const root = definition.type !== "ice";
      for (const action of availableRez(
        projected,
        hosts,
        placement.cardId,
        root,
        sourceId,
      )) {
        for (const funding of fundingVariants(projected, action, root)) {
          const clone = copy(projected);
          try {
            executeRez(clone, hosts, structuredClone(action), root, funding);
            if (!actualRezCompleted(clone, placement.cardId) || clone.winner)
              continue;
            settleProjectedSubtype(clone, placement.cardId);
            results.push({
              ...placement,
              placedServerId: row.server.id,
              definitionId: definition.id,
              installCredits: row.installCredits,
              rezCredits: credits(action),
              rezSignature: rezSignature(action),
              ...(funding ? { funding } : {}),
            });
            if (onlyFirst) return results;
          } catch {
            /* No actually payable rez route for this exact placement/funding. */
          }
        }
      }
    } catch {
      /* This placement cannot be fully installed and rezzed. */
    }
  }
  return results;
}
function applyStep(
  state: GameState,
  hosts: MulticompileHosts,
  step: CorpMulticompileStep,
  sourceId: CardInstanceId,
  optimistic: boolean,
): {
  publicStep?: PublicStep;
  receipts: LegalAction[];
  chargedInstallCredits: number;
} {
  if (
    !placements(state).some(
      (p) =>
        p.cardId === step.cardId &&
        p.destinationId === step.destinationId &&
        p.replacementId === step.replacementId,
    )
  )
    throw Error("multicompile_selected_placement_changed");
  const row = installCopy(state, hosts, step, optimistic);
  const receipts = [row.batchAction];
  if (
    row.server.id !== step.placedServerId ||
    row.installCredits !== step.installCredits
  )
    throw Error("multicompile_install_price_changed");
  if (!isHere(state, step.cardId, row.server)) {
    if (optimistic) throw Error("multicompile_projection_removed_card");
    return { receipts, chargedInstallCredits: row.installCredits }; // e.g. genuine Doom roll trashed the installed copy
  }
  const installRezzes = step.rezSignature === "install_rezzes";
  if (row.rezzedOnInstall !== installRezzes || state.pendingChoice)
    throw Error("multicompile_rez_stage_changed");
  if (!installRezzes) {
    const root = definitionFor(state, step.cardId).type !== "ice";
    const action = availableRez(state, hosts, step.cardId, root, sourceId).find(
      (a) =>
        rezSignature(a) === step.rezSignature && credits(a) === step.rezCredits,
    );
    if (!action) throw Error("multicompile_rez_price_changed");
    executeRez(state, hosts, action, root, step.funding);
    receipts.push(action);
    if (!actualRezCompleted(state, step.cardId))
      throw Error("multicompile_rez_did_not_finish");
    if (optimistic) settleProjectedSubtype(state, step.cardId);
    else if (
      state.pendingChoice &&
      !canonicalSubtypePending(state, step.cardId)
    )
      throw Error("multicompile_rez_followup_mismatch");
  }
  return {
    publicStep: {
      definitionId: step.definitionId,
      serverId: row.server.id,
      installCredits: step.installCredits,
      rezCredits: step.rezCredits,
    },
    receipts,
    chargedInstallCredits: row.installCredits,
  };
}

function prove(
  state: GameState,
  hosts: MulticompileHosts,
  rows: readonly CorpMulticompileStep[],
  sourceId: CardInstanceId,
) {
  const projected = copy(state);
  delete projected.pendingChoice;
  const title = rows[0] && titleOf(definitionFor(projected, rows[0].cardId));
  const seen = new Set<string>();
  for (const row of rows) {
    const card = cardInHq(projected, row.cardId);
    if (
      !card ||
      row.definitionId !== card.id ||
      titleOf(card) !== title ||
      seen.has(row.cardId)
    )
      throw Error("multicompile_only_same_title_distinct_copies");
    applyStep(projected, hosts, row, sourceId, true);
    seen.add(row.cardId);
  }
  return projected;
}
const stepId = (step: CorpMulticompileStep): string => JSON.stringify(step);
function planOptions(
  state: GameState,
  hosts: MulticompileHosts,
  rows: readonly CorpMulticompileStep[],
  sourceId: CardInstanceId,
  limit: number,
): ChoiceOption[] {
  const projected = prove(state, hosts, rows, sourceId);
  const title = rows[0] && titleOf(definitionFor(state, rows[0].cardId));
  const options =
    rows.length < limit
      ? stepChoices(projected, hosts, sourceId, title)
          .filter((s) => !rows.some((row) => row.cardId === s.cardId))
          .map((step) => {
            const title = definitionFor(state, step.cardId).title;
            return {
              id: stepId(step),
              value: step.cardId,
              label: `${title} → ${step.destinationId} (${step.installCredits + step.rezCredits})`,
              metadata: {
                targetDefinitionId: step.definitionId,
                targetCardInstanceId: step.cardId,
                targetServerId: step.destinationId,
                cardTitle: title,
                creditCost: step.installCredits + step.rezCredits,
                amount: state.corp.hq.indexOf(step.cardId) + 1,
              },
            };
          })
      : [];
  return [
    ...(rows.length
      ? [
          {
            id: "commit",
            label: "Plan bestätigen",
            value: false,
            metadata: { amount: rows.length },
          },
        ]
      : []),
    ...options,
  ];
}

function afterOperation(
  state: GameState,
  sourceId: CardInstanceId,
  definition: CardDefinition,
) {
  const cost =
    fixedPlayCostCredits(definition) + corpOperationSurcharge(state).amount;
  if (
    !validMain(state) ||
    state.corp.clicks < 1 ||
    corpGeneralCreditAvailability(state) < cost ||
    !corpOperationOrigin(state, sourceId) ||
    !qtyLimit(definition)
  )
    return undefined;
  const projected = copy(state);
  spendClick(projected, "corp");
  spendCredits(projected, "corp", cost);
  removeFromAllZones(projected, sourceId);
  projected.corp.archives.push(sourceId);
  Object.assign(projected.cardInstances[sourceId]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "corp", zone: "archives" },
  });
  return projected;
}
export function multicompileOffers(
  state: GameState,
  hosts: MulticompileHosts,
  sourceId: CardInstanceId,
  definition: CardDefinition,
) {
  const projected = afterOperation(state, sourceId, definition);
  if (!projected) return [];
  return stepChoices(projected, hosts, sourceId).map((row) => ({
    cardId: row.cardId,
    definitionId: row.definitionId,
    serverId: row.destinationId,
    installCredits: row.installCredits,
    rezCredits: row.rezCredits,
  }));
}
export function canPlayMulticompile(
  state: GameState,
  hosts: MulticompileHosts,
  definition: CardDefinition,
) {
  const source = [...state.corp.hq, ...scoredAgendaHostedOperationIds(state)].find(
    (id) => state.cardInstances[id]?.definitionId === definition.id,
  );
  if (!source) return false;
  const projected = afterOperation(state, source, definition);
  return Boolean(
    projected && stepChoices(projected, hosts, source, undefined, true).length,
  );
}

function bindSource(state: GameState, sourceId: CardInstanceId) {
  const i = state.cardInstances[sourceId];
  if (
    !validMain(state) ||
    !i?.faceup ||
    i.owner !== "corp" ||
    i.controller !== "corp" ||
    i.zone.side !== "corp" ||
    i.zone.zone !== "archives" ||
    !state.corp.archives.includes(sourceId)
  )
    throw Error("multicompile_source_changed");
  const definition = definitionFor(state, sourceId);
  const limit = qtyLimit(definition);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5)
    throw Error("multicompile_invalid_printed_limit");
  return { definition, limit };
}
function open(
  state: GameState,
  hosts: MulticompileHosts,
  sourceId: CardInstanceId,
  rows: CorpMulticompileStep[],
) {
  const { definition, limit } = bindSource(state, sourceId);
  const options = planOptions(state, hosts, rows, sourceId, limit);
  if (!options.length || rows.length > limit)
    throw Error("multicompile_has_no_complete_option");
  state.pendingChoice = {
    choiceId: `multicompile:${sourceId}:${state.stateVersion + 1}`,
    source: MULTICOMPILE_CHOICE,
    presentationKey: "corp_paid_multicompile",
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: definition.id,
    side: "corp",
    kind: "select_option",
    prompt: "Gleichnamige HQ-Karten für Installation und Rez planen.",
    visibility: "hidden_info_barrier",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    options,
    corpMulticompile: { sourceId, rows },
  };
}
export function beginMulticompile(
  state: GameState,
  hosts: MulticompileHosts,
  action: LegalAction,
) {
  if (
    state.pendingChoice ||
    action.side !== "corp" ||
    action.type !== "play_operation" ||
    action.payload?.cardId !== action.source
  )
    throw Error("multicompile_operation_unbound");
  open(state, hosts, action.source, []);
  action.payload = {
    ...action.payload,
    multicompileStatus: "opened",
    multicompileSourceDefinitionId: definitionFor(state, action.source).id,
  };
}
export function resolveMulticompile(
  state: GameState,
  hosts: MulticompileHosts,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice,
    receipt = choice?.corpMulticompile;
  const selectedIds = selectedChoiceIds(player.selectedChoices),
    optionId = selectedIds[0];
  if (
    !choice ||
    choice.source !== MULTICOMPILE_CHOICE ||
    !receipt ||
    choice.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    selectedIds.length !== 1 ||
    !optionId ||
    !choice.options.some((o) => o.id === optionId && o.selectable !== false) ||
    receipt.sourceId !== choice.sourceCardInstanceId
  )
    throw Error("multicompile_stale_choice");
  const { definition, limit } = bindSource(state, receipt.sourceId);
  if (
    choice.sourceCardDefinitionId !== definition.id ||
    receipt.rows.length > limit
  )
    throw Error("multicompile_source_or_limit_changed");
  const current = planOptions(
    state,
    hosts,
    receipt.rows,
    receipt.sourceId,
    limit,
  );
  if (!current.some((o) => o.id === optionId))
    throw Error("multicompile_option_no_longer_fully_payable");
  delete state.pendingChoice;
  if (optionId !== "commit") {
    const selected = JSON.parse(optionId) as CorpMulticompileStep;
    open(state, hosts, receipt.sourceId, [...receipt.rows, selected]);
    action.payload = {
      ...action.payload,
      multicompileStatus: "planning",
      multicompileSourceDefinitionId: definition.id,
    };
    return;
  }
  const rows = receipt.rows;
  if (!rows.length) throw Error("multicompile_must_have_one_copy");
  prove(state, hosts, rows, receipt.sourceId);
  executeBoundRows(state, hosts, action, {
    sourceId: receipt.sourceId,
    rows,
    nextIndex: 0,
    subtypeCardId: rows[0]!.cardId,
    executed: [],
    chargedInstallCredits: 0,
  });
}

/** Real install replacements can change a later outer ICE position. Retain the
 * committed identities, destinations and rez selections, only re-quote costs
 * on the now-actual board before attempting the remaining ordered chain. */
function repriceAfterInterruption(
  state: GameState,
  hosts: MulticompileHosts,
  sequence: NonNullable<GameState["pendingCorpMulticompile"]>,
): CorpMulticompileStep[] | undefined {
  const projection = copy(state);
  const updated = sequence.rows.slice(0, sequence.nextIndex);
  for (const previous of sequence.rows.slice(sequence.nextIndex)) {
    const title = titleOf(definitionFor(projection, previous.cardId));
    const exact = stepChoices(
      projection,
      hosts,
      sequence.sourceId,
      title,
    ).filter(
      (row) =>
        row.cardId === previous.cardId &&
        row.destinationId === previous.destinationId &&
        row.replacementId === previous.replacementId &&
        row.rezSignature === previous.rezSignature,
    );
    const repriced =
      exact.find(
        (row) =>
          JSON.stringify(row.funding) === JSON.stringify(previous.funding),
      ) ?? exact[0];
    if (!repriced) return undefined;
    applyStep(projection, hosts, repriced, sequence.sourceId, true);
    updated.push(repriced);
  }
  return updated;
}

function executeBoundRows(
  state: GameState,
  hosts: MulticompileHosts,
  action: LegalAction,
  sequence: NonNullable<GameState["pendingCorpMulticompile"]>,
) {
  const { definition } = bindSource(state, sequence.sourceId);
  let interrupted = sequence.interrupted === true;
  while (sequence.nextIndex < sequence.rows.length) {
    if (state.winner) {
      interrupted = true;
      break;
    }
    const step = sequence.rows[sequence.nextIndex]!;
    const result = applyStep(state, hosts, step, sequence.sourceId, false);
    sequence.nextIndex++;
    sequence.chargedInstallCredits += result.chargedInstallCredits;
    if (!result.publicStep) interrupted = true;
    else sequence.executed.push(result.publicStep);
    for (const part of result.receipts) {
      if (part.resolvedEffects?.length)
        action.resolvedEffects = [
          ...(action.resolvedEffects ?? []),
          ...part.resolvedEffects,
        ];
      if (part.counterMutations?.length)
        action.counterMutations = [
          ...(action.counterMutations ?? []),
          ...part.counterMutations,
        ];
      if (part.publicVisibilityTransitions?.length)
        action.publicVisibilityTransitions = [
          ...(action.publicVisibilityTransitions ?? []),
          ...part.publicVisibilityTransitions,
        ];
    }
    if (!result.publicStep) {
      sequence.interrupted = true;
      if (state.winner) break;
      const updated = repriceAfterInterruption(state, hosts, sequence);
      if (!updated) break;
      sequence.rows = updated;
      continue;
    }
    if (state.pendingChoice) {
      const pending = state.pendingChoice.continuation;
      if (pending?.family !== "corp_rez_subtype")
        throw Error("multicompile_live_rez_subtype_unbound");
      // The public nested prompt was opened by this outer Engine event, not
      // by the internal synthetic rez action used for canonical payment.
      pending.originActionId = action.actionId;
      sequence.subtypeCardId = step.cardId;
      state.pendingCorpMulticompile = sequence;
      action.payload = {
        ...action.payload,
        multicompileStatus: "settling",
        multicompileSourceDefinitionId: definition.id,
      };
      return;
    }
  }
  delete state.pendingCorpMulticompile;
  action.payload = {
    ...action.payload,
    multicompileStatus: interrupted ? "interrupted" : "complete",
    multicompileSourceDefinitionId: definition.id,
    multicompilePublicStepsJson: JSON.stringify(sequence.executed),
    multicompileInstallCredits: sequence.chargedInstallCredits,
    multicompileRezCredits: sequence.executed.reduce(
      (n, r) => n + r.rezCredits,
      0,
    ),
  };
}

export function resumeMulticompileSubtype(
  state: GameState,
  hosts: MulticompileHosts,
  action: LegalAction,
) {
  const sequence = state.pendingCorpMulticompile;
  if (!sequence || state.pendingChoice || state.winner) return;
  const target = state.cardInstances[sequence.subtypeCardId];
  if (
    !target?.rezzed ||
    !target.selectedSubtype ||
    action.payload?.rezSubtypeChosen !== true ||
    action.payload.selectedSubtypeCardInstanceId !== sequence.subtypeCardId ||
    !Number.isSafeInteger(sequence.nextIndex) ||
    sequence.nextIndex < 1 ||
    sequence.nextIndex > sequence.rows.length
  )
    throw Error("multicompile_subtype_resume_unbound");
  prove(
    state,
    hosts,
    sequence.rows.slice(sequence.nextIndex),
    sequence.sourceId,
  );
  executeBoundRows(state, hosts, action, sequence);
}
