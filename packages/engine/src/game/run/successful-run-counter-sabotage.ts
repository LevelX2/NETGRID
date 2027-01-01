import {
  COUNTER_SABOTAGE_CHOICES as CHOICE,
  type CardInstance,
  type CardInstanceId,
  type ChoiceRequest,
  type CounterType,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { onPlayAbilityBindingForDefinition } from "../../ability-engine/card-capability-binding";
import { advancementTargetIds } from "../../mechanics/corp-development";
import { installedCorpPosition } from "../../mechanics/installed-corp-position";
import {
  appendPublicCounterMutation,
  publicCounterMutation,
} from "../../mechanics/public-counter-mutations";
import { selectedChoiceIds } from "../choices/choice-validation";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { definitionFor } from "../state/card-server-lookup";
import { setCardCounter } from "../state/turn-flags-counters";
import { visibleCorpCard } from "../view/card-view";
import { serverChoiceDisplayLabel } from "../view/server-view";
import {
  availableRunnerRunCreditsWithoutSupport,
  runDurationPaymentHost,
  spendRunnerRunCredits,
} from "./run-duration-payment";

export const COUNTER_SABOTAGE = "successful_run_counter_sabotage";
type ActiveRun = NonNullable<GameState["run"]>;
type Stage = (typeof CHOICE)[keyof typeof CHOICE];
type Selection = NonNullable<ChoiceRequest["counterSabotage"]>;
type Options = ChoiceRequest["options"];
type Host = {
  state: GameState;
  run: { finishRun(success: boolean, action?: LegalAction): void };
};

function sourceBinding(state: GameState) {
  const run = state.run;
  const sourceCardId = run?.successfulRunSourceCardId;
  if (
    !run ||
    run.breach ||
    run.accessedCardId ||
    run.successfulRunAccessReplacement !== COUNTER_SABOTAGE ||
    !sourceCardId ||
    !isPlayedRunnerPrepSource(state, sourceCardId) ||
    state.cardInstances[sourceCardId]?.controller !== "runner"
  )
    throw Error("counter_sabotage_source_binding_invalid");
  const definition = definitionFor(state, sourceCardId);
  if (
    definition.id !== run.successfulRunSourceDefinitionId ||
    !onPlayAbilityBindingForDefinition(definition)?.ability.effects.some(
      (e) =>
        e.kind === "make_run" &&
        e.successfulRunAccessReplacement === COUNTER_SABOTAGE,
    )
  )
    throw Error("counter_sabotage_effect_binding_invalid");
  return { run, sourceCardId, sourceDefinitionId: definition.id };
}

function cardAtFort(
  state: GameState,
  run: ActiveRun,
  targetId: CardInstanceId,
) {
  const scope = installedCorpPosition(state, targetId);
  const target = state.cardInstances[targetId];
  return scope?.kind === "installed_corp_card" &&
    scope.serverId === run.attackedServerId &&
    target?.controller === "corp"
    ? { scope, target }
    : undefined;
}

function counterBalance(card: CardInstance, type: CounterType): number {
  return type === "advancement"
    ? card.advancementCounters
    : (card.counters?.[type] ?? 0);
}

function iceBalances(card: CardInstance) {
  const types = Object.keys(card.counters ?? {}) as CounterType[];
  types.push("advancement");
  return Array.from(new Set(types))
    .sort()
    .map((type) => [type, counterBalance(card, type)] as const)
    .filter(([, amount]) => Number.isSafeInteger(amount) && amount > 0);
}

function payCapacity(state: GameState) {
  return availableRunnerRunCreditsWithoutSupport(runDurationPaymentHost(state));
}

function targetLabel(
  state: GameState,
  id: CardInstanceId,
  viewer: "runner" | "corp",
) {
  const scope = installedCorpPosition(state, id);
  if (scope?.kind !== "installed_corp_card")
    throw Error("counter_sabotage_position_missing");
  const card = visibleCorpCard(state, id, viewer, scope.area);
  const label = serverChoiceDisplayLabel(state, scope.serverId);
  const slot = Number(scope.positionKey.split(":")[1]) + 1;
  const position =
    scope.area === "ice" ? `ICE ${slot} · ${label}` : `Root ${slot} · ${label}`;
  return card.known ? `${card.title} · ${position}` : position;
}

const pass = { id: "pass", label: "Keine Marker ändern" } as const;

function alternateTargets(state: GameState, sourceId: CardInstanceId) {
  return advancementTargetIds(state).filter((id) => id !== sourceId);
}

function fortCards(state: GameState, run: ActiveRun) {
  const fort = state.corp.servers.find((s) => s.id === run.attackedServerId);
  if (!fort) throw Error("counter_sabotage_fort_missing");
  return [...fort.ice, ...fort.root];
}

function positionFacts(state: GameState, id: CardInstanceId) {
  const scope = installedCorpPosition(state, id);
  if (scope?.kind !== "installed_corp_card")
    throw Error("counter_sabotage_position_missing");
  return {
    targetServerId: scope.serverId,
    counterSabotagePosition: scope.positionKey as
      | `ice:${number}`
      | `root:${number}`,
  };
}

function optionsFor(
  state: GameState,
  run: ActiveRun,
  stage: Stage,
  selected?: Selection,
): Options {
  const capacity = payCapacity(state);
  if (stage === CHOICE.source) {
    const result: Options = [pass];
    for (const [index, id] of fortCards(state, run).entries()) {
      const current = cardAtFort(state, run, id);
      if (!current) continue;
      const { scope, target } = current;
      if (
        scope.area === "ice" &&
        target.rezzed &&
        iceBalances(target).length &&
        capacity > 0
      )
        result.push({
          id: `ice:${index}`,
          value: index,
          label: `ICE-Marker entfernen: ${targetLabel(state, id, "runner")}`,
          metadata: {
            optionKind: "remove_ice",
            creditCost: 1,
            amount: Math.min(
              capacity,
              iceBalances(target).reduce((sum, [, count]) => sum + count, 0),
            ),
            targetCardInstanceId: id,
            targetDefinitionId: target.definitionId,
            ...positionFacts(state, id),
          },
        });
      for (let amount = 1; amount <= target.advancementCounters; amount++)
        result.push({
          id: `advance:${index}:${amount}`,
          value: index,
          label: `${amount} Entwicklungsmarker wählen: ${targetLabel(state, id, "runner")}`,
          metadata: {
            optionKind: "move_advancement",
            amount,
            ...positionFacts(state, id),
          },
        });
    }
    return result;
  }
  if (!selected || selected.runId !== run.runId)
    throw Error("counter_sabotage_target_binding_invalid");
  const { targetId, amount } = selected;
  const current = cardAtFort(state, run, targetId);
  if (!current) throw Error("counter_sabotage_target_departed");
  if (stage === CHOICE.ice) {
    if (current.scope.area !== "ice" || !current.target.rezzed)
      throw Error("counter_sabotage_ice_not_rezzed");
    const allocation = selected.selected ?? {};
    const count = Object.values(allocation).reduce((sum, n) => sum + n, 0);
    if (
      count > capacity ||
      Object.entries(allocation).some(
        ([type, n]) =>
          !Number.isSafeInteger(n) ||
          n <= 0 ||
          n > counterBalance(current.target, type as CounterType),
      )
    )
      throw Error("counter_sabotage_ice_allocation_stale");
    const result: Options = [pass];
    if (count > 0)
      result.push({
        id: "commit",
        label: `${count} Marker für ${count} Credits entfernen`,
        metadata: {
          optionKind: "commit_ice",
          amount: count,
          creditCost: count,
        },
      });
    if (count < capacity) {
      for (const [type, balance] of iceBalances(current.target)) {
        const picked = allocation[type] ?? 0;
        if (balance > picked)
          result.push({
            id: `add:${type}`,
            label: `1 ${type} zur Auswahl hinzufügen (${picked}/${balance})`,
            metadata: {
              optionKind: "add_ice_counter",
              amount: balance - picked,
              creditCost: 1,
              secondaryAmount: capacity - count,
              targetCardInstanceId: targetId,
              targetDefinitionId: current.target.definitionId,
              ...positionFacts(state, targetId),
              counterSabotageCounterType: type,
            },
          });
      }
    }
    return result;
  }
  if (
    !Number.isSafeInteger(amount) ||
    amount! <= 0 ||
    current.target.advancementCounters < amount!
  )
    throw Error("counter_sabotage_advancement_count_stale");
  const alternates = alternateTargets(state, targetId);
  if (stage === CHOICE.destination) {
    if (alternates.length === 0)
      throw Error("counter_sabotage_corp_destination_stale");
    return alternates.map((id) => ({
      id: `destination:${id}`,
      value: id,
      label: targetLabel(state, id, "corp"),
      metadata: {
        optionKind: "corp_destination",
        amount: amount!,
        targetCardInstanceId: id,
        targetDefinitionId: state.cardInstances[id]!.definitionId,
        ...positionFacts(state, id),
      },
    }));
  }
  if (alternates.length)
    throw Error("counter_sabotage_fallback_destination_available");
  return [
    pass,
    ...(2 * amount! <= capacity
      ? [
          {
            id: "pay",
            label: `${amount} Entwicklungsmarker für ${2 * amount!} Credits entfernen`,
            metadata: {
              optionKind: "pay_advancement",
              amount: amount!,
              creditCost: 2 * amount!,
            },
          },
        ]
      : []),
  ];
}

const prompts: Record<Stage, string> = {
  [CHOICE.source]:
    "Der Zugriff entfällt. Von welcher Karte sollen Marker geändert werden?",
  [CHOICE.ice]:
    "Welche Marker auf diesem ICE sollen für je 1 Credit entfernt werden?",
  [CHOICE.destination]:
    "Wähle die andere installierte Karte, die die Entwicklungsmarker erhält.",
  [CHOICE.fallback]:
    "Es gibt kein anderes gültiges Ziel. Entwicklungsmarker für je 2 Credits entfernen?",
};

function open(host: Host, stage: Stage, selected?: Selection) {
  const { state } = host;
  const { run, sourceCardId, sourceDefinitionId } = sourceBinding(state);
  const options = optionsFor(state, run, stage, selected);
  const stateVersion = state.stateVersion + 1;
  const side = stage === CHOICE.destination ? "corp" : "runner";
  state.activeSide = side;
  state.timingPoint = "game.checkpoint";
  state.pendingChoice = {
    choiceId: `${stage}:${run.runId}:${stateVersion}`,
    source: stage,
    sourceCardInstanceId: sourceCardId,
    sourceCardDefinitionId: sourceDefinitionId,
    presentationKey: COUNTER_SABOTAGE,
    prompt: prompts[stage],
    side,
    kind: "select_option",
    options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion,
    visibility: side === "corp" ? "private_to_side" : "public",
    ...(stage === CHOICE.source
      ? { counterSabotageSourceTargets: fortCards(state, run) }
      : {}),
    ...(selected ? { counterSabotage: selected } : {}),
  };
}

function writeReceipt(
  action: LegalAction,
  run: ActiveRun,
  step:
    | "open"
    | "ice"
    | "destination"
    | "fallback"
    | "pass"
    | "ice_removed"
    | "moved"
    | "advancement_removed",
  amount = 0,
  cost = 0,
) {
  action.payload = {
    ...action.payload,
    counterSabotageStep: step,
    counterSabotageAmount: amount,
    counterSabotageCreditsPaid: cost,
    sourceDefinitionId: run.successfulRunSourceDefinitionId!,
    serverId: run.attackedServerId,
    accessReplacement: COUNTER_SABOTAGE,
    accessSkipped: true,
    hiddenZoneBarrier: true,
    runSuccessful: true,
  };
}

function mutate(
  state: GameState,
  action: LegalAction,
  cardId: CardInstanceId,
  type: CounterType,
  delta: number,
) {
  const card = state.cardInstances[cardId];
  const scope = installedCorpPosition(state, cardId);
  if (!card || !scope || !delta)
    throw Error("counter_sabotage_mutation_target_invalid");
  const before = counterBalance(card, type);
  const after = before + delta;
  const receipt = publicCounterMutation({
    operation: delta > 0 ? "add" : "remove",
    counterType: type,
    scope,
    before,
    after,
  });
  if (type === "advancement") card.advancementCounters = after;
  else setCardCounter(state, cardId, type, after);
  appendPublicCounterMutation(action, receipt);
}

export function startSuccessfulRunCounterSabotage(
  host: Host,
  action?: LegalAction,
) {
  const { state } = host;
  const { run } = sourceBinding(state);
  if (!action || state.pendingChoice)
    throw Error("counter_sabotage_window_binding_invalid");
  run.phase = "access";
  run.successful = true;
  writeReceipt(action, run, "open");
  const empty = optionsFor(state, run, CHOICE.source).length === 1;
  if (empty) {
    writeReceipt(action, run, "pass");
    host.run.finishRun(true, action);
  } else open(host, CHOICE.source);
  return {
    handled: true,
    accessSkipped: true,
    replacementApplied: COUNTER_SABOTAGE,
    stateChanged: true,
    runFinished: empty,
  };
}

export function isCounterSabotageChoice(
  source: string | undefined,
): source is Stage {
  return Object.values(CHOICE).some((stage) => stage === source);
}

export function resolveSuccessfulRunCounterSabotage(
  host: Host,
  action: LegalAction,
  player: PlayerAction,
) {
  const { state } = host;
  const choice = state.pendingChoice;
  const { run, sourceCardId, sourceDefinitionId } = sourceBinding(state);
  const stage = choice?.source;
  if (
    !choice ||
    !isCounterSabotageChoice(stage) ||
    action.type !== "resolve_choice" ||
    choice.side !== (stage === CHOICE.destination ? "corp" : "runner") ||
    action.side !== choice.side ||
    state.activeSide !== choice.side ||
    state.timingPoint !== "game.checkpoint" ||
    !run.successful ||
    run.phase !== "access" ||
    choice.choiceId !== `${stage}:${run.runId}:${state.stateVersion}` ||
    choice.stateVersion !== state.stateVersion ||
    choice.sourceCardInstanceId !== sourceCardId ||
    choice.sourceCardDefinitionId !== sourceDefinitionId
  )
    throw Error("counter_sabotage_choice_binding_invalid");
  const selection = choice.counterSabotage;
  const ids = selectedChoiceIds(player.selectedChoices);
  const toResolve = optionsFor(state, run, stage, selection).find(
    (o) => o.id === ids[0],
  );
  const offered = choice.options.find((o) => o.id === ids[0]);
  if (
    ids.length !== 1 ||
    !toResolve ||
    !offered ||
    JSON.stringify(toResolve) !== JSON.stringify(offered)
  )
    throw Error("counter_sabotage_choice_stale_or_invalid");
  const option = toResolve;
  delete state.pendingChoice;
  const finish = (
    step: Parameters<typeof writeReceipt>[2],
    amount = 0,
    cost = 0,
  ) => {
    writeReceipt(action, run, step, amount, cost);
    host.run.finishRun(true, action);
  };
  if (option.id === "pass") return finish("pass");
  if (stage === CHOICE.source) {
    const index = option.value;
    const targetId =
      typeof index === "number" ? fortCards(state, run)[index] : undefined;
    if (
      !targetId ||
      choice.counterSabotageSourceTargets?.[index as number] !== targetId
    )
      throw Error("counter_sabotage_fort_target_changed");

    if (option.metadata?.optionKind === "remove_ice") {
      writeReceipt(action, run, "ice");
      return open(host, CHOICE.ice, { runId: run.runId, targetId });
    }
    const amount = option.metadata?.amount;
    if (typeof amount !== "number")
      throw Error("counter_sabotage_amount_missing");
    const dest = alternateTargets(state, targetId).length > 0;
    writeReceipt(action, run, dest ? "destination" : "fallback", amount);
    return open(host, dest ? CHOICE.destination : CHOICE.fallback, {
      runId: run.runId,
      targetId,
      amount,
    });
  }
  if (!selection) throw Error("counter_sabotage_selection_missing");
  if (stage === CHOICE.ice) {
    if (option.id === "commit") {
      const chosen = selection.selected!;
      const count = option.metadata!.amount!;
      spendRunnerRunCredits(runDurationPaymentHost(state), count);
      for (const [type, n] of Object.entries(chosen))
        mutate(state, action, selection.targetId, type as CounterType, -n);
      action.payload = {
        ...action.payload,
        counterSabotageIceDefinitionId:
          state.cardInstances[selection.targetId]!.definitionId,
      };
      return finish("ice_removed", count, count);
    }
    const type = option.id.slice(4) as CounterType;
    const selected = { ...selection.selected };
    selected[type] = (selected[type] ?? 0) + 1;
    return open(host, stage, { ...selection, selected });
  }
  const amount = selection.amount!;
  if (stage === CHOICE.destination) {
    mutate(state, action, selection.targetId, "advancement", -amount);
    mutate(
      state,
      action,
      option.value as CardInstanceId,
      "advancement",
      amount,
    );
    return finish("moved", amount);
  }
  const cost = option.metadata!.creditCost!;
  spendRunnerRunCredits(runDurationPaymentHost(state), cost);
  mutate(state, action, selection.targetId, "advancement", -amount);
  return finish("advancement_removed", amount, cost);
}
