import { redirectRunAttack } from "./run-server-identities";
import { canRunOnFort } from "./run-destination-lock";
import {
  RandomPurposeCode,
  type CardInstanceId,
  type ChoiceRequest,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type SubroutineDefinition,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { definitionFor } from "../state/card-server-lookup";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import { nextRandom } from "../state/draw-random";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import {
  appendResolvedSubroutineEffect,
  cleanupEncounterDurationMarkers,
  type EncounterResolutionHost,
} from "./encounter-resolution";
import {
  subroutineIsUnavailable,
  trodeSetIgnoresSubroutine,
} from "./trode-set";
import {
  availableRunnerRunCreditsWithoutSupport,
  isRunJackOutLocked,
  remainingRunnerRunCreditSpend,
  runDurationPaymentHost,
  runJackOutAdditionalCost,
} from "./run-duration-payment";
import { resetBreakerStrength } from "./run-end-cleanup";

export const CORP_PAID_RUN_CHOICE = "printed_subroutine.corp_paid_run";
export const RANDOM_FORT_OR_JACK_OUT_CHOICE =
  "printed_subroutine.random_fort_or_jack_out";

type Receipt = NonNullable<ChoiceRequest["corpPaidRunSubroutine"]>;
type Callbacks = {
  resolutionHost: () => EncounterResolutionHost;
  resumeEncounter: () => void;
  finishRun: () => void;
  jackOut: () => void;
  approach: (ice: CardInstanceId) => void;
  abandonDelayedSuccess: () => void;
};

function otherForts(state: GameState, receipt: Receipt) {
  return state.corp.servers
    .filter((server) => server.id !== receipt.fortId && canRunOnFort(state, server.id))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function randomFortJackOutCost(state: GameState): number | undefined {
  const run = state.run;
  if (!run || isRunJackOutLocked(run)) return undefined;
  const price = runJackOutAdditionalCost(run, state);
  const spendCap = remainingRunnerRunCreditSpend(state);
  return price <=
    availableRunnerRunCreditsWithoutSupport(runDurationPaymentHost(state)) &&
    (spendCap === undefined || price <= spendCap)
    ? price
    : undefined;
}

function amount(subroutine: SubroutineDefinition): number {
  if (
    (subroutine.type !== "corp_pay_to_end_run" &&
      subroutine.type !== "corp_pay_to_redirect_or_jack_out") ||
    !Number.isSafeInteger(subroutine.amount) ||
    subroutine.amount! <= 0
  )
    throw Error("corp_paid_run_subroutine_cost_invalid");
  return subroutine.amount!;
}

export function openCorpPaidRunSubroutine(
  state: GameState,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction,
): boolean {
  const run = state.run;
  const sourceId = run?.encounteredIceId;
  if (!run || !sourceId || run.phase !== "encounter_ice" || state.pendingChoice)
    throw Error("corp_paid_run_subroutine_timing_invalid");
  const price = amount(subroutine);
  const redirect = subroutine.type === "corp_pay_to_redirect_or_jack_out";
  const source = definitionFor(state, sourceId);
  const receipt: Receipt = {
    runId: run.runId,
    fortId: run.attackedServerId,
    subroutineIndex: index,
    originalSubroutine: structuredClone(subroutine),
  };
  if (
    corpGeneralCreditAvailability(state) < price ||
    (redirect && !otherForts(state, receipt).length)
  ) {
    appendResolvedSubroutineEffect(
      action,
      source,
      index,
      subroutine,
      undefined,
      { paidCredits: 0 },
    );
    return false;
  }
  const remaining = effectiveIceRunSubroutines(state, sourceId, source).filter(
    (part, position) =>
      position > index &&
      !subroutineIsUnavailable(run, position) &&
      !trodeSetIgnoresSubroutine(state, source, part),
  );
  // Certify only the next resolved effect: earlier branches can redirect,
  // disable or alter later subroutines before they can stop the run.
  const next = remaining[0];
  const nextPay =
    next?.type === "corp_pay_to_end_run" ? amount(next) : undefined;
  const corpPaidRunDeclineOutcome =
    next?.type === "end_the_run"
      ? "free_stop"
      : nextPay !== undefined &&
          nextPay <= price &&
          nextPay <= corpGeneralCreditAvailability(state)
        ? "cheaper_paid_stop"
        : "no_certified_stop";
  run.resolvedSubroutineIndexes.push(index);
  state.pendingChoice = {
    source: CORP_PAID_RUN_CHOICE,
    choiceId: `corp_paid_run:${run.runId}:${index}:${state.stateVersion + 1}`,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: source.id,
    corpPaidRunSubroutine: receipt,
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_paid_run_subroutine",
    prompt: "Für die Subroutine zahlen?",
    options: [
      { id: "decline", label: "Nicht zahlen", value: false },
      {
        id: "pay",
        label: `${price} Credits zahlen`,
        value: true,
        metadata: {
          creditCost: price,
          amount: index,
          optionKind: subroutine.type,
          corpPaidRunDeclineOutcome,
        },
      },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  state.activeSide = "corp";
  action.payload = {
    ...action.payload,
    sourceDefinitionId: source.id,
    corpPaidRunSubroutineOpened: true,
    corpPaidRunSubroutinePrice: price,
    subroutineIndex: index,
  };
  return true;
}

export function resolveCorpPaidRunSubroutine(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  callbacks: Callbacks,
): void {
  const choice = state.pendingChoice;
  const receipt = choice?.corpPaidRunSubroutine;
  const run = state.run;
  const sourceId = choice?.sourceCardInstanceId;
  const [picked, ...extra] = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !receipt ||
    !run ||
    !sourceId ||
    extra.length ||
    !choice.options.some(
      (option) => option.id === picked && option.selectable !== false,
    ) ||
    choice.choiceId !== action.payload?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    choice.side !== state.activeSide ||
    choice.side !== player.side ||
    choice.side !== action.side ||
    run.phase !== "encounter_ice" ||
    run.runId !== receipt.runId ||
    run.attackedServerId !== receipt.fortId ||
    run.encounteredIceId !== sourceId ||
    !run.resolvedSubroutineIndexes.includes(receipt.subroutineIndex) ||
    run.brokenSubroutineIndexes.includes(receipt.subroutineIndex)
  )
    throw Error("corp_paid_run_subroutine_choice_stale");
  const definition = definitionFor(state, sourceId);
  const current = effectiveIceRunSubroutines(state, sourceId, definition)[
    receipt.subroutineIndex
  ];
  if (
    definition.id !== choice.sourceCardDefinitionId ||
    !current ||
    JSON.stringify(current) !== JSON.stringify(receipt.originalSubroutine)
  )
    throw Error("corp_paid_run_subroutine_source_stale");
  const price = amount(current);
  const redirect = current.type === "corp_pay_to_redirect_or_jack_out";
  const candidates = redirect ? otherForts(state, receipt) : [];
  const payload = {
    ...action.payload,
    sourceDefinitionId: definition.id,
    subroutineIndex: receipt.subroutineIndex,
  };

  if (choice.source === CORP_PAID_RUN_CHOICE && choice.side === "corp") {
    if (picked !== "pay" && picked !== "decline")
      throw Error("corp_paid_run_subroutine_invalid_payment_option");
    const paid = picked === "pay";
    if (
      paid &&
      (corpGeneralCreditAvailability(state) < price ||
        (redirect && !candidates.length))
    )
      throw Error("corp_paid_run_subroutine_payment_unavailable");
    delete state.pendingChoice;
    state.activeSide = "runner";
    if (paid) spendCorpRunTemporaryCreditsForCurrentRunCost(state, price);
    action.payload = {
      ...payload,
      corpPaidRunSubroutineResolved: true,
      paidCredits: paid ? price : 0,
    };
    appendResolvedSubroutineEffect(
      action,
      definition,
      receipt.subroutineIndex,
      current,
      undefined,
      { paidCredits: paid ? price : 0, endedRun: paid && !redirect },
    );
    if (!paid) return callbacks.resumeEncounter();
    if (!redirect) return callbacks.finishRun();
    const jackOutCost = randomFortJackOutCost(state);
    state.pendingChoice = {
      ...choice,
      source: RANDOM_FORT_OR_JACK_OUT_CHOICE,
      choiceId: `random_fort_or_jack_out:${run.runId}:${receipt.subroutineIndex}:${state.stateVersion + 1}`,
      stateVersion: state.stateVersion + 1,
      presentationKey: "random_fort_or_jack_out",
      prompt:
        "Run abbrechen oder an einem zufälligen anderen Datenfort fortsetzen?",
      side: "runner",
      options: [
        ...(jackOutCost === undefined
          ? []
          : [
              {
                id: "jack_out",
                label: "Run abbrechen",
                value: "jack_out",
                metadata: { creditCost: jackOutCost },
              },
            ]),
        { id: "redirect", label: "Zufälliges anderes Fort", value: "redirect" },
      ],
    };
    action.payload.randomFortRunnerChoiceOpened = true;
    return;
  }

  if (
    choice.source !== RANDOM_FORT_OR_JACK_OUT_CHOICE ||
    choice.side !== "runner" ||
    !redirect
  )
    throw Error("random_fort_subroutine_response_invalid");
  if (picked === "jack_out") {
    const jackOutCost = randomFortJackOutCost(state);
    if (
      jackOutCost === undefined ||
      choice.options.find((option) => option.id === picked)?.metadata
        ?.creditCost !== jackOutCost
    )
      throw Error("random_fort_subroutine_jack_out_unavailable");
    delete state.pendingChoice;
    action.payload = { ...payload, randomFortRunnerJackOutChosen: true };
    action.costs = jackOutCost > 0 ? [{ credits: jackOutCost }] : [];
    callbacks.jackOut();
    appendResolvedSubroutineEffect(
      action,
      definition,
      receipt.subroutineIndex,
      current,
      undefined,
      { endedRun: !state.run },
    );
    return;
  }
  if (picked !== "redirect" || !candidates.length)
    throw Error("random_fort_subroutine_target_unavailable");

  const roll = nextRandom(state, [
    RandomPurposeCode.PrintedRandomOtherFort,
    run.runId,
    sourceId,
    receipt.subroutineIndex,
  ]);
  const server = candidates[Math.floor(roll * candidates.length)]!;
  delete state.pendingChoice;
  action.payload = payload;
  cleanupEncounterDurationMarkers(callbacks.resolutionHost(), action);
  resetBreakerStrength(state);
  if (run.delayedSuccessfulRun) callbacks.abandonDelayedSuccess();
  redirectRunAttack(run, server.id);
  delete run.postPassPayOrEndRun;
  delete run.corpPostPassIceReturnToHq;
  delete run.postPassCancellableFutureIceStrength;
  delete run.encounteredIceId;
  delete run.approachedIceId;
  delete run.lastPassedIceId;
  run.brokenSubroutineIndexes = [];
  run.resolvedSubroutineIndexes = [];
  delete run.ignoredSubroutineIndexes;
  const index = server.ice.length - 1;
  action.payload = {
    ...action.payload,
    randomFortRedirected: true,
    selectedServerId: server.id,
    randomFortHasIce: index >= 0,
  };
  appendResolvedSubroutineEffect(
    action,
    definition,
    receipt.subroutineIndex,
    current,
  );
  if (index >= 0) {
    run.position = { kind: "ice", serverId: server.id, iceIndex: index };
    callbacks.approach(server.ice[index]!);
    return;
  }
  run.phase = "movement";
  run.position = { kind: "server", serverId: server.id };
  state.timingPoint = "run.jack_out_window";
  state.activeSide = "runner";
}
