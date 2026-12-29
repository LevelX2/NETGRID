import type {
  CardInstanceId,
  ChoiceOption,
  ChoiceRequest,
  CorpServer,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { cardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { quoteCorpRootRezCost } from "../payment/corp-rez-cost";
import { costQuotePublicPayload } from "../payment/cost-quote";
import { rezCard, type RezCardHost } from "../rez/rez-card";
import { definitionFor, mustServer } from "../state/card-server-lookup";
import { spendClick, spendCredits } from "../state/economy-mutation";
import { nextCanonicalRemoteServerId } from "../state/remote-server-id";
import { buildLegalAction } from "../turn/action-builders";
import { requiresFortReplacementRezWindow } from "../turn/root-rez-timing";
import { corpNewDataFortCreationLocked } from "../turn/corp-data-fort-lock";
import {
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "./install-card";
import { canInstallCorpRootCardInServer } from "./corp-root-placement";

export const CORP_ROOT_SUPPORT_INSTALL = "corp.root_support_install";
export const CORP_ROOT_SUPPORT_REZ = "corp.root_support_rez";
type Receipt = NonNullable<ChoiceRequest["corpRootSupport"]>;
type Server = Exclude<ServerId, "new_remote">;
type Host = {
  install: () => InstallCardHost;
  rez: () => RezCardHost;
  trashSource: (id: CardInstanceId) => void;
  continueRun: () => void;
};

function operationalSource(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  const zone = instance?.zone;
  if (
    !instance ||
    instance.owner !== "corp" ||
    instance.controller !== "corp" ||
    !instance.rezzed ||
    instance.maintenance ||
    zone?.side !== "corp" ||
    zone.zone !== "serverRoot" ||
    !state.corp.servers.some(
      (s) => s.id === zone.serverId && s.root.includes(id),
    )
  )
    return undefined;
  const rule = cardImplementationForDefinitionId(
    instance.definitionId,
  )?.corpUtility;
  if (rule?.kind !== "corp_sysop_root_support") return undefined;
  if (
    rule.visibility !== "hidden_info_barrier" ||
    rule.subtype !== "sysop" ||
    !Number.isSafeInteger(rule.relocationCredits) ||
    rule.relocationCredits < 0
  )
    throw Error("corp_root_support_rule_invalid");
  return { instance, rule, serverId: zone.serverId };
}

function rootSupportTarget(
  state: GameState,
  id: CardInstanceId,
  source: NonNullable<ReturnType<typeof operationalSource>>,
) {
  const instance = state.cardInstances[id];
  if (!instance || instance.owner !== "corp" || instance.controller !== "corp")
    return undefined;
  const def = definitionFor(state, id);
  return def.type === "upgrade" &&
    cardHasNormalizedSubtype(def, source.rule.subtype)
    ? { instance, def }
    : undefined;
}

function allDestinations(
  state: GameState,
  includeNew: boolean,
): { id: ServerId; server: CorpServer }[] {
  const existing = state.corp.servers.map((server) => ({
    id: server.id as ServerId,
    server,
  }));
  if (!includeNew || corpNewDataFortCreationLocked(state)) return existing;
  const id = nextCanonicalRemoteServerId(state.corp.servers);
  if (!id) return existing;
  return [
    ...existing,
    {
      id: "new_remote",
      server: {
        id,
        kind: "remote",
        label: "Neues Datenfort",
        root: [],
        ice: [],
      },
    },
  ];
}

function projectedInstallation(
  state: GameState,
  sourceId: CardInstanceId,
  targetId: CardInstanceId,
  destination: CorpServer,
) {
  const proposedServers = state.corp.servers.map((s) => ({
    ...s,
    root: s.root.filter((id) => id !== sourceId),
  }));
  if (!proposedServers.some((s) => s.id === destination.id))
    proposedServers.push({ ...destination, root: [] });
  proposedServers.find((s) => s.id === destination.id)!.root.push(targetId);
  return {
    ...state,
    corp: {
      ...state.corp,
      hq: state.corp.hq.filter((id) => id !== targetId),
      archives: [...state.corp.archives, sourceId],
      servers: proposedServers,
    },
    cardInstances: {
      ...state.cardInstances,
      [sourceId]: {
        ...state.cardInstances[sourceId]!,
        zone: { side: "corp", zone: "archives" },
        rezzed: false,
      },
      [targetId]: {
        ...state.cardInstances[targetId]!,
        zone: { side: "corp", zone: "serverRoot", serverId: destination.id },
        rezzed: false,
      },
    },
  } satisfies GameState;
}

function installOptions(
  state: GameState,
  sourceId: CardInstanceId,
): ChoiceOption[] {
  const source = operationalSource(state, sourceId);
  if (!source) return [];
  const destinations = allDestinations(state, true);
  return state.corp.hq.flatMap((id, handIndex) => {
    const target = rootSupportTarget(state, id, source);
    if (
      !target ||
      target.instance.zone.side !== "corp" ||
      target.instance.zone.zone !== "hq" ||
      target.instance.rezzed ||
      requiresFortReplacementRezWindow(target.def.id)
    )
      return [];
    return destinations.flatMap(({ id: serverId, server }) => {
      if (!canInstallCorpRootCardInServer(state, target.def, server)) return [];
      const projection = projectedInstallation(state, sourceId, id, server);
      const quote = quoteCorpRootRezCost(projection, id);
      if (!quote.canPay) return [];
      const price = quote.finalCredits;
      return [
        {
          id: `install:${id}:${serverId}`,
          value: id,
          label: `${target.def.title} (HQ ${handIndex + 1}) → ${server.label} (${price} Credits)`,
          publicLabel: "Sysop installieren und rezzen",
          metadata: {
            targetCardInstanceId: id,
            targetDefinitionId: target.def.id,
            targetServerId: serverId,
            creditCost: price,
            amount: handIndex + 1,
          },
        },
      ];
    });
  });
}

function moves(state: GameState, sourceId: CardInstanceId) {
  const source = operationalSource(state, sourceId);
  if (
    !source ||
    state.corp.clicks < 1 ||
    corpGeneralCreditAvailability(state) < source.rule.relocationCredits
  )
    return [];
  const destinations = allDestinations(state, false);
  return state.corp.servers.flatMap((origin) =>
    origin.root.flatMap((id, index) => {
      if (id === sourceId) return [];
      const target = rootSupportTarget(state, id, source);
      if (
        !target ||
        !target.instance.rezzed ||
        target.instance.zone.side !== "corp" ||
        target.instance.zone.zone !== "serverRoot" ||
        target.instance.zone.serverId !== origin.id
      )
        return [];
      return destinations.flatMap(({ server }) =>
        server.id !== origin.id &&
        canInstallCorpRootCardInServer(state, target.def, server)
          ? [{ source, target, origin, destination: server, index }]
          : [],
      );
    }),
  );
}

function projectedMoveRezCost(
  state: GameState,
  targetId: CardInstanceId,
  origin: CorpServer,
  destination: CorpServer,
  moveCredits: number,
): number | undefined {
  const instance = state.cardInstances[targetId];
  if (!instance || requiresFortReplacementRezWindow(instance.definitionId))
    return undefined;
  const projected: GameState = {
    ...state,
    corp: {
      ...state.corp,
      credits: state.corp.credits - moveCredits,
      servers: state.corp.servers.map((server) =>
        server.id === origin.id
          ? { ...server, root: server.root.filter((id) => id !== targetId) }
          : server.id === destination.id
            ? { ...server, root: [...server.root, targetId] }
            : server,
      ),
    },
    cardInstances: {
      ...state.cardInstances,
      [targetId]: {
        ...instance,
        rezzed: false,
        zone: { side: "corp", zone: "serverRoot", serverId: destination.id },
      },
    },
  };
  const quote = quoteCorpRootRezCost(projected, targetId);
  return quote.canPay ? quote.finalCredits : undefined;
}

function isCorpMain(state: GameState) {
  return (
    state.phase === "corp_action_phase" &&
    state.timingPoint === "corp_action.main" &&
    state.activeSide === "corp" &&
    !state.run
  );
}

export function mainRootSupportActions(
  state: GameState,
  sourceId: CardInstanceId,
): LegalAction[] {
  if (
    !isCorpMain(state) ||
    state.pendingChoice ||
    !operationalSource(state, sourceId)
  )
    return [];
  const actions: LegalAction[] = [];
  const available = installOptions(state, sourceId);
  if (available.length)
    actions.push(
      buildLegalAction(
        state,
        "corp",
        "trigger_ability",
        "Trashen, um einen Sysop zu installieren und zu rezzen",
        sourceId,
        [],
        {
          corpRootSupportMode: "install",
          cardId: sourceId,
          corpRootSupportHqRoutesJson: JSON.stringify(
            available.map((o) => ({
              targetCardInstanceId: o.metadata?.targetCardInstanceId,
              targetDefinitionId: o.metadata?.targetDefinitionId,
              targetServerId: o.metadata?.targetServerId,
              creditCost: o.metadata?.creditCost,
            })),
          ),
        },
      ),
    );
  for (const { source, target, origin, destination, index } of moves(
    state,
    sourceId,
  )) {
    const price = source.rule.relocationCredits;
    const optionalRez = projectedMoveRezCost(
      state,
      target.instance.instanceId,
      origin,
      destination,
      price,
    );
    actions.push(
      buildLegalAction(
        state,
        "corp",
        "trigger_ability",
        `${target.def.title} in ${origin.label} (Position ${index + 1}) derezzen und nach ${destination.label} verschieben`,
        sourceId,
        [{ clicks: 1, credits: price }],
        {
          corpRootSupportMode: "move",
          cardId: sourceId,
          targetCardId: target.instance.instanceId,
          serverId: destination.id,
          fromServerId: origin.id,
          targetRootPosition: index + 1,
          targetTitle: target.def.title,
          targetDefinitionId: target.def.id,
          ...(optionalRez !== undefined
            ? { corpRootSupportPostMoveRezCredits: optionalRez }
            : {}),
        },
      ),
    );
  }
  return actions;
}

function resultFields(
  action: LegalAction | undefined,
  sourceDefinitionId: number,
  status: string,
  extra: NonNullable<LegalAction["payload"]> = {},
) {
  if (!action) return;
  action.payload = {
    ...action.payload,
    rootSupportSourceDefinitionId: sourceDefinitionId,
    rootSupportStatus: status,
    ...extra,
  };
}

function openInstall(
  state: GameState,
  sourceId: CardInstanceId,
  action: LegalAction | undefined,
  runId?: Receipt["runId"],
) {
  const source = operationalSource(state, sourceId);
  if (!source || state.pendingChoice)
    throw Error("corp_root_support_install_source_unavailable");
  const receipt: Receipt = {
    sourceId,
    sourceDefinitionId: source.instance.definitionId,
    ...(runId !== undefined ? { runId } : {}),
  };
  state.pendingChoice = {
    choiceId: `corp_root_support_install:${sourceId}:${state.stateVersion + 1}`,
    source: CORP_ROOT_SUPPORT_INSTALL,
    presentationKey: "corp_root_support_install",
    prompt: "Einen Sysop aus HQ installieren und rezzen?",
    options: [
      { id: "decline", label: "Nicht installieren", value: false },
      ...installOptions(state, sourceId),
    ],
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: source.instance.definitionId,
    side: "corp",
    kind: "select_option",
    visibility: "hidden_info_barrier",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    corpRootSupport: receipt,
  };
  state.activeSide = "corp";
  if (!action?.payload?.rootSupportStatus)
    resultFields(action, receipt.sourceDefinitionId, "install_offered");
}

export function beginRunStartRootSupport(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  if (
    !run ||
    run.phase !== "approach_ice" ||
    run.successful ||
    state.pendingChoice ||
    state.winner
  )
    return false;
  const processed = run.corpRunStartRootSupportSourceIds ?? [];
  const sourceId = state.corp.servers
    .flatMap((s) => s.root)
    .sort()
    .find((id) => !processed.includes(id) && operationalSource(state, id));
  if (!sourceId) return false;
  // Open the same window for every public source even when HQ contains no
  // legal candidate. Timing alone must not reveal the Corp's hand.
  run.corpRunStartRootSupportSourceIds = [...processed, sourceId];
  state.timingPoint = "run.approach_ice";
  openInstall(state, sourceId, action, run.runId);
  return true;
}

export function executeMainRootSupport(
  state: GameState,
  action: LegalAction,
): void {
  if (
    !isCorpMain(state) ||
    action.side !== "corp" ||
    action.timingPoint !== state.timingPoint ||
    action.expiresAtStateVersion !== state.stateVersion ||
    state.pendingChoice
  )
    throw Error("corp_root_support_main_binding_invalid");
  const sourceId = action.source;
  const mode = action.payload?.corpRootSupportMode;
  const source = operationalSource(state, sourceId);
  if (!source) throw Error("corp_root_support_main_source_unavailable");
  if (mode === "install") {
    if (!installOptions(state, sourceId).length)
      throw Error("corp_root_support_install_options_changed");
    openInstall(state, sourceId, action);
    return;
  }
  const offer =
    mode === "move"
      ? moves(state, sourceId).find(
          (candidate) =>
            candidate.target.instance.instanceId ===
              action.payload?.targetCardId &&
            candidate.origin.id === action.payload?.fromServerId &&
            candidate.destination.id === action.payload?.serverId &&
            candidate.target.def.id === action.payload?.targetDefinitionId,
        )
      : undefined;
  const price = source.rule.relocationCredits;
  if (
    !offer ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== 1 ||
    action.costs[0]?.credits !== price
  )
    throw Error("corp_root_support_move_offer_changed");
  spendClick(state, "corp");
  spendCredits(state, "corp", price);
  const { target, origin, destination } = offer;
  const id = target.instance.instanceId;
  // This is a move, not a second installation. Preserve hosted cards, board
  // counters and other actual installation bindings. Derezzing disables it.
  target.instance.rezzed = false;
  delete target.instance.maintenance;
  origin.root.splice(offer.index, 1);
  destination.root.push(id);
  target.instance.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: destination.id,
  };
  resultFields(action, source.instance.definitionId, "derez_move", {
    rootSupportTargetDefinitionId: target.def.id,
    rootSupportTargetServerId: destination.id,
    rootSupportOriginServerId: origin.id,
    rootSupportPaid: price,
  });
  const quote = quoteCorpRootRezCost(state, id);
  if (!quote.canPay || requiresFortReplacementRezWindow(target.def.id)) return;
  state.pendingChoice = {
    choiceId: `corp_root_support_rez:${sourceId}:${state.stateVersion + 1}`,
    source: CORP_ROOT_SUPPORT_REZ,
    presentationKey: "corp_root_support_rez",
    prompt: "Den verschobenen Sysop rezzen?",
    options: [
      { id: "decline", label: "Nicht rezzen", value: false },
      {
        id: "rez",
        label: "Rezzen",
        value: true,
        metadata: {
          creditCost: quote.finalCredits,
          targetCardInstanceId: id,
          targetDefinitionId: target.def.id,
          targetServerId: destination.id,
        },
      },
    ],
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: source.instance.definitionId,
    side: "corp",
    kind: "select_option",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    corpRootSupport: {
      sourceId,
      sourceDefinitionId: source.instance.definitionId,
      movedTargetId: id,
      movedTargetDefinitionId: target.def.id,
      movedServerId: destination.id,
    },
  };
}

function payNormalRootRez(
  state: GameState,
  host: Host,
  action: LegalAction,
  targetId: CardInstanceId,
  expected: number,
) {
  const quote = quoteCorpRootRezCost(state, targetId);
  if (
    !quote.canPay ||
    quote.finalCredits !== expected ||
    requiresFortReplacementRezWindow(definitionFor(state, targetId).id)
  )
    throw Error("corp_root_support_rez_price_changed");
  const rezAction: LegalAction = {
    ...action,
    type: "rez_card",
    source: targetId,
    costs: quote.costs,
    payload: {
      ...action.payload,
      cardId: targetId,
      ...costQuotePublicPayload(quote),
      ...(state.run && state.timingPoint === "run.approach_ice"
        ? { rezInterruptJackOutEligible: true }
        : {}),
    },
  };
  rezCard(host.rez(), targetId, true, rezAction, { runContinuation: "none" });
  if (rezAction.payload) {
    action.payload = rezAction.payload;
    delete action.payload.rezInterruptJackOutEligible;
  }
  if (rezAction.resolvedEffects)
    action.resolvedEffects = rezAction.resolvedEffects;
  if (rezAction.counterMutations)
    action.counterMutations = rezAction.counterMutations;
  if (rezAction.publicVisibilityTransitions)
    action.publicVisibilityTransitions = rezAction.publicVisibilityTransitions;
}

export function resolveCorpRootSupportChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  host: Host,
): void {
  const choice = state.pendingChoice;
  const receipt = choice?.corpRootSupport;
  const chosen = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !receipt ||
    choice.side !== "corp" ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    state.activeSide !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    chosen.length !== 1 ||
    choice.sourceCardInstanceId !== receipt.sourceId ||
    choice.sourceCardDefinitionId !== receipt.sourceDefinitionId
  )
    throw Error("corp_root_support_choice_unbound");
  const option = choice.options.find(
    (o) => o.id === chosen[0] && o.selectable !== false,
  );
  const source = operationalSource(state, receipt.sourceId);
  if (
    !option ||
    !source ||
    source.instance.definitionId !== receipt.sourceDefinitionId
  )
    throw Error("corp_root_support_choice_source_stale");
  if (choice.source === CORP_ROOT_SUPPORT_INSTALL) {
    const run = state.run;
    if (
      receipt.movedTargetId ||
      (receipt.runId === undefined
        ? !isCorpMain(state)
        : !run ||
          run.runId !== receipt.runId ||
          !run.corpRunStartRootSupportSourceIds?.includes(receipt.sourceId) ||
          run.phase !== "approach_ice" ||
          state.timingPoint !== "run.approach_ice" ||
          run.successful)
    )
      throw Error("corp_root_support_install_timing_invalid");
    delete state.pendingChoice;
    if (option.id === "decline") {
      resultFields(action, receipt.sourceDefinitionId, "install_declined");
    } else {
      const current = installOptions(state, receipt.sourceId).find(
        (o) => o.id === option.id,
      );
      const targetId = current?.metadata?.targetCardInstanceId;
      const serverId = current?.metadata?.targetServerId;
      const price = current?.metadata?.creditCost;
      if (
        !current ||
        !targetId ||
        !serverId ||
        price === undefined ||
        current.metadata?.targetDefinitionId !==
          option.metadata?.targetDefinitionId ||
        current.metadata?.targetCardInstanceId !==
          option.metadata?.targetCardInstanceId ||
        serverId !== option.metadata?.targetServerId ||
        price !== option.metadata?.creditCost
      )
        throw Error("corp_root_support_install_offer_changed");
      host.trashSource(receipt.sourceId);
      const placed = installCorpRootCardFromEffect(
        host.install(),
        action,
        targetId,
        serverId,
      );
      const installed = state.cardInstances[targetId];
      if (
        installed?.zone.side !== "corp" ||
        installed.zone.zone !== "serverRoot" ||
        installed.zone.serverId !== placed.id
      ) {
        // Canonical install replacements such as Armageddon's Doom rolls can
        // trash the just-installed card before the mandatory rez can happen.
        // The source is still spent; do not reveal or charge for an unrealized rez.
        resultFields(
          action,
          receipt.sourceDefinitionId,
          "install_interrupted",
          {
            rootSupportTargetServerId: placed.id,
          },
        );
      } else {
        if (!installed.rezzed)
          payNormalRootRez(state, host, action, targetId, price);
        if (!state.cardInstances[targetId]?.rezzed)
          throw Error("corp_root_support_install_rez_unfinished");
        resultFields(action, receipt.sourceDefinitionId, "installed_rezzed", {
          rootSupportTargetDefinitionId: definitionFor(state, targetId).id,
          rootSupportTargetServerId: placed.id,
          rootSupportPaid: price,
          publicRevealKind: "reveal",
          publicRevealDefinitionId: definitionFor(state, targetId).id,
        });
      }
    }
    if (receipt.runId !== undefined && !state.pendingChoice && !state.winner) {
      state.activeSide = "runner";
      host.continueRun();
    }
    return;
  }
  const targetId = receipt.movedTargetId;
  const target = targetId && rootSupportTarget(state, targetId, source);
  const serverId: Server | undefined = receipt.movedServerId;
  if (
    choice.source !== CORP_ROOT_SUPPORT_REZ ||
    receipt.runId !== undefined ||
    !isCorpMain(state) ||
    !target ||
    !serverId ||
    target.instance.rezzed ||
    target.instance.definitionId !== receipt.movedTargetDefinitionId ||
    target.instance.zone.side !== "corp" ||
    target.instance.zone.zone !== "serverRoot" ||
    target.instance.zone.serverId !== serverId ||
    !mustServer(state, serverId).root.includes(target.instance.instanceId)
  )
    throw Error("corp_root_support_rez_target_changed");
  delete state.pendingChoice;
  if (option.id === "rez") {
    const price = option.metadata?.creditCost;
    if (
      price === undefined ||
      option.metadata?.targetCardInstanceId !== targetId ||
      option.metadata.targetDefinitionId !== target.def.id ||
      option.metadata.targetServerId !== serverId
    )
      throw Error("corp_root_support_rez_offer_changed");
    payNormalRootRez(state, host, action, target.instance.instanceId, price);
    resultFields(action, receipt.sourceDefinitionId, "move_rezzed", {
      rootSupportTargetDefinitionId: target.def.id,
      rootSupportTargetServerId: serverId,
      rootSupportPaid: price,
    });
  } else if (option.id === "decline") {
    resultFields(action, receipt.sourceDefinitionId, "move_rez_declined", {
      rootSupportTargetDefinitionId: target.def.id,
      rootSupportTargetServerId: serverId,
    });
  } else throw Error("corp_root_support_rez_option_invalid");
}
