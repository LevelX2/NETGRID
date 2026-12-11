import {
  isRemoteServerId,
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { decisionDerivedValue } from "../../decision-derived-cache";
import {
  runnerKnownCentralAccessPayoff,
  runnerKnownRemoteAccessPayoff,
} from "../../runtime/runner-known-access-payoff-context";
import { scoreForPayoff } from "../../run-analysis/access-payoff-value";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import {
  quoteRunnerRedirectOutcome,
  worstRunnerRedirectOutcome,
} from "../../run-analysis/runner-redirect-outcome";
import { quoteRunnerRunRoute } from "../../run-analysis/runner-run-route-quote";
import {
  runnerGeneralCreditsAfterCompletedPath,
  runnerRunPathCreditBudgetAfterEncounter,
} from "../../run-analysis/visible-run-credit-budget";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { runnerEncounterCreditBudgetForInput } from "../../runtime/runner-encounter-credit-budget";
import { runnerRigAfterEncounter } from "../../runtime/runner-rig-after-encounter";
import {
  assessKnownRezzedIcePath,
  type RunnerRunPathCreditBudget,
} from "../../visible-run-analysis";
import { completeEncounterBreakerPayment } from "./run-window-encounter-payment";

type Server = AiDecisionInput["playerView"]["servers"][number];
const DEFLECTION = Symbol("current_encounter_deflection");

function encounterOutcome(params: {
  input: AiDecisionInput;
  server: Server;
  ice: readonly VisibleCard[];
  rig: VisibleCard[];
  budget: RunnerRunPathCreditBudget;
  corpCredits: number;
  paymentCost: number;
  redirected: boolean;
  currentEncounter?: true;
}) {
  const { input, server, ice, rig, budget } = params;
  const oldRun = input.playerView.run!;
  const {
    encounteredIce: _source,
    noBreakSubroutinesActive: _sourceLock,
    ...run
  } = oldRun;
  const position = ice.length
    ? { kind: "ice" as const, serverId: server.id, iceIndex: ice.length - 1 }
    : { kind: "server" as const, serverId: server.id };
  const framed: AiDecisionInput = {
    ...input,
    playerView: {
      ...input.playerView,
      opponent: { ...input.playerView.opponent, credits: params.corpCredits },
      own: { ...input.playerView.own, rig },
      run: params.currentEncounter
        ? oldRun
        : { ...run, attackedServerId: server.id, position, phase: "movement" },
    },
  };
  const path = assessKnownRezzedIcePath(
    [...ice],
    rig,
    budget,
    server.root,
    params.corpCredits,
    {
      ...currentRunPathContext(framed),
      visibleCorpCredits:
        params.corpCredits -
        (input.playerView.opponent.installRezOnlyCredits ?? 0),
      visibleRemoteServerCount: input.playerView.servers.filter(({ id }) =>
        isRemoteServerId(id),
      ).length,
      netOrCoreDamagePreventionRemaining:
        input.playerView.own.freeNetOrCoreDamagePreventionRemaining ?? 0,
      runDamagePreventionRemaining: oldRun.damagePreventionPool?.remaining ?? 0,
      prohibitNoisyIcebreakers: oldRun.prohibitNoisyIcebreakers === true,
      quoteNextEncounterDamageForHandBudget: true,
    },
  );
  const handCount = input.playerView.own.gripOrHq.length;
  const route = quoteRunnerRunRoute({
    path,
    availableCredits: budget.credits,
    unknownIceCount: ice.filter((card) => !card.known || !card.rezzed).length,
    runnerGripCount: handCount,
  });
  const accessInput: AiDecisionInput = {
    ...framed,
    playerView: {
      ...framed.playerView,
      own: {
        ...framed.playerView.own,
        credits: path.canReachAccess
          ? runnerGeneralCreditsAfterCompletedPath(path.creditBudgetAfterPath)
          : (budget.traceEligibleCredits ?? input.playerView.own.credits),
      },
      run: {
        ...framed.playerView.run!,
        position: { kind: "server", serverId: server.id },
      },
    },
  };
  // An access override already bound to the old target is not a benefit
  // credited to a different fort by this conditional comparison.
  const accessServer = params.redirected
    ? server.id
    : (oldRun.accessServerOverride ?? server.id);
  const remote = isRemoteServerId(accessServer)
    ? runnerKnownRemoteAccessPayoff(accessInput, accessServer)
    : undefined;
  const central = remote
    ? undefined
    : runnerKnownCentralAccessPayoff(accessInput, accessServer);
  const knownPayoff = remote ?? central!;
  return quoteRunnerRedirectOutcome({
    input: framed,
    ice,
    path,
    route,
    handCount,
    entryCredits: budget.credits,
    paymentCost: params.paymentCost,
    accessValue: knownPayoff.knownNoCurrentPayoff
      ? 0
      : Math.max(
          0,
          scoreForPayoff(
            knownPayoff.payoff === "changed" ? "unknown" : knownPayoff.payoff,
          ) +
            (central?.bonus ?? 0) -
            knownPayoff.penalty,
        ),
    ...(remote?.observedAccessDamage
      ? { accessDamage: remote.observedAccessDamage }
      : {}),
  });
}

function currentDeflection(input: AiDecisionInput) {
  const run = input.playerView.run;
  const quote = run?.classicDeflectionQuote;
  if (run?.phase !== "encounter_ice" || !quote) return undefined;
  const continuation = input.legalActions.find(
    ({ actionId }) => actionId === quote.actionId,
  );
  const server = input.playerView.servers.find(
    ({ id }) => id === run.attackedServerId,
  );
  if (
    !actionMatchesCurrentDecision(input, continuation) ||
    quote.stateVersion !== input.playerView.stateVersion ||
    quote.sourceIceInstanceId !== run.encounteredIce?.instanceId ||
    !server
  )
    throw new Error(
      "Missing current binding for Engine deflection continuation quote.",
    );

  const rig = runnerRigAfterEncounter(input.playerView.own.rig ?? []);
  const remainingIce = currentRunRemainingIce(input);
  const credits = input.playerView.opponent.credits;
  const preserve = (
    payment?: NonNullable<ReturnType<typeof completeEncounterBreakerPayment>>,
  ) =>
    encounterOutcome({
      input,
      server,
      ice: remainingIce,
      rig: payment?.rig ?? rig,
      budget:
        payment?.budget ??
        runnerRunPathCreditBudgetAfterEncounter(
          runnerEncounterCreditBudgetForInput(input),
        ),
      corpCredits: credits,
      paymentCost: payment?.cost ?? 0,
      redirected: false,
    });
  const outcomes = quote.destinations.map(({ serverId, entryIndex, board }) => {
    const destination = board.servers[0]!;
    const afterRig = board.own.rig ?? [];
    const targetInput: AiDecisionInput = {
      ...input,
      playerView: {
        ...input.playerView,
        opponent: { ...input.playerView.opponent, credits: board.corpCredits },
        own: { ...input.playerView.own, ...board.own },
        servers: input.playerView.servers.map((fort) =>
          fort.id === serverId ? destination : fort,
        ),
        run: { ...run, attackedServerId: destination.id },
      },
    };
    return {
      serverId,
      consequence: encounterOutcome({
        input: targetInput,
        server: destination,
        ice:
          entryIndex === undefined
            ? []
            : destination.ice.slice(0, entryIndex + 1),
        rig: afterRig,
        budget: runnerRunPathCreditBudgetAfterEncounter(
          runnerEncounterCreditBudgetForInput(targetInput),
        ),
        corpCredits: board.corpCredits,
        paymentCost: creditsLostBeforeDeflection(input),
        redirected: destination.id !== server.id,
      }),
    };
  });
  const decline =
    quote.costCredits > 0
      ? quoteDeclinedDeflection(input, continuation, server, remainingIce)
      : undefined;
  const allow = worstRunnerRedirectOutcome([
    ...outcomes.map(({ consequence }) => consequence),
    ...(decline ? [decline] : []),
  ])!;
  return {
    continuation,
    preserve,
    allow,
    decline,
    outcomes,
    cost: quote.costCredits,
  };
}

export function compareCurrentEncounterDeflection(
  input: AiDecisionInput,
  mayPay: (action: LegalAction) => boolean,
) {
  return decisionDerivedValue(input, DEFLECTION, () => {
    const quote = currentDeflection(input);
    if (!quote) return undefined;
    const payments = input.legalActions.flatMap((action) => {
      if (
        (action.type !== "pump_breaker" &&
          action.type !== "break_subroutine") ||
        !mayPay(action)
      )
        return [];
      const payment = completeEncounterBreakerPayment(input, action);
      if (!payment || payment.runEndTrashSourceIds.length) return [];
      const outcome = quote.preserve(payment);
      return [{ actionId: action.actionId, payment, outcome }];
    });
    const preferredBreaks = payments.filter(
      ({ outcome }) =>
        !outcome.lethal &&
        (quote.allow.lethal || outcome.value > quote.allow.value),
    );
    return {
      discountedBreakIds: new Set(
        payments
          .filter((entry) => !preferredBreaks.includes(entry))
          .map(({ actionId }) => actionId),
      ),
      continueActionId: quote.continuation.actionId,
      protectTarget: preferredBreaks.length > 0,
      evidence: [
        `runner_encounter_deflection_cost:${quote.cost}`,
        `runner_encounter_deflection_worst_value:${quote.allow.value}`,
        ...(quote.decline
          ? [
              `runner_encounter_deflection_decline:${quote.decline.reachability}:${quote.decline.value}`,
            ]
          : []),
        ...quote.outcomes.map(
          ({ serverId, consequence }) =>
            `runner_encounter_deflection_destination:${serverId}:${consequence.reachability}:damage=${consequence.damage}:program_loss=${consequence.programLossRisk}:lethal=${consequence.lethal}`,
        ),
        ...payments.map(
          ({ outcome, payment }) =>
            `runner_encounter_deflection_preserve:${payment.cost}:${outcome.value}`,
        ),
      ],
    };
  });
}

function creditsLostBeforeDeflection(input: AiDecisionInput): number {
  const credits = input.playerView.own.credits;
  return (
    credits -
    (input.playerView.run?.classicDeflectionQuote?.prefix?.runnerCredits ??
      credits)
  );
}

function quoteDeclinedDeflection(
  input: AiDecisionInput,
  continuation: LegalAction,
  server: Server,
  remainingIce: readonly VisibleCard[],
) {
  const run = input.playerView.run!;
  const quote = run.classicDeflectionQuote!;
  const source = run.encounteredIce!;
  const sourceQuote = source.effectiveRunQuote!;
  const remaining =
    continuation.encounterRemainingSubroutineIds ??
    continuation.encounterSubroutineIds!;
  const tailIds = remaining.slice(remaining.indexOf(quote.subroutineId) + 1);
  const tail = sourceQuote.subroutines.filter(({ id }) => tailIds.includes(id));
  const corpCredits =
    quote.prefix?.corpCredits ?? input.playerView.opponent.credits;
  const afterPrefix: AiDecisionInput = {
    ...input,
    playerView: {
      ...input.playerView,
      opponent: { ...input.playerView.opponent, credits: corpCredits },
      own: {
        ...input.playerView.own,
        credits: quote.prefix?.runnerCredits ?? input.playerView.own.credits,
      },
    },
  };
  return encounterOutcome({
    input: afterPrefix,
    server,
    ice: tail.length
      ? [
          ...remainingIce,
          {
            ...source,
            effectiveRunQuote: { ...sourceQuote, subroutines: tail },
          },
        ]
      : remainingIce,
    rig: tail.length
      ? (input.playerView.own.rig ?? [])
      : runnerRigAfterEncounter(input.playerView.own.rig ?? []),
    budget: runnerRunPathCreditBudgetAfterEncounter(
      runnerEncounterCreditBudgetForInput(afterPrefix),
    ),
    corpCredits,
    paymentCost: creditsLostBeforeDeflection(input),
    redirected: false,
    ...(tail.length ? { currentEncounter: true as const } : {}),
  });
}
