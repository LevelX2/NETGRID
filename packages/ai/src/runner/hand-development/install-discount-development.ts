import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerDevelopmentSignal } from "./development-types";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { visibleRunnerPreparationIncomePerClick } from "@netgrid/engine";
import { currentRunnerInstallDiscountQuote } from "../../actions/runner-install-discount-facts";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import {
  minimumCreditFloorForPersistentInstall,
  persistentFunctionalProfileForCard,
} from "./runner-persistent-install-evaluation";
import { onlyInstallDiscountFunction } from "./persistent-economic-functions";
import { AI_HINTS_BY_CARD } from "../../ai-hints";

/** A bounded native receiver sequence pays for setup and its action opportunity. */
export function admittedInstallDiscountPreparation(
  input: AiDecisionInput,
  action: LegalAction,
  usefulReceiverIds: ReadonlySet<string>,
) {
  const q = currentRunnerInstallDiscountQuote(input, action);
  if (!q?.complete) return;
  const opportunity =
    q.sourceCost.clicks *
    visibleRunnerPreparationIncomePerClick(input.playerView.own.rig ?? []);
  const floor = minimumCreditFloorForPersistentInstall(input);
  return q.options
    .filter((o) => {
      const covered = new Set(
        (input.playerView.own.rig ?? [])
          .filter((c) => !c.maintenance)
          .flatMap(
            (c) =>
              persistentFunctionalProfileForCard(c, c.rulesText ?? "")
                .breakerCoverage,
          ),
      );
      for (const receiver of o.receivers) {
        const card = input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === receiver.cardId,
        )!;
        const coverage = persistentFunctionalProfileForCard(
          card,
          card.rulesText ?? "",
        ).breakerCoverage;
        if (coverage.length && coverage.every((kind) => covered.has(kind)))
          return false;
        coverage.forEach((kind) => covered.add(kind));
      }
      return (
        o.receivers.every((r) => usefulReceiverIds.has(r.cardId)) &&
        o.savedCredits > q.sourceCost.credits &&
        o.savedCredits >= q.sourceCost.credits + opportunity &&
        o.creditsAfterPreparation >= floor
      );
    })
    .sort(
      (a, b) =>
        b.savedCredits - a.savedCredits ||
        b.creditsAfterPreparation - a.creditsAfterPreparation ||
        a.receivers
          .map((r) => r.cardId)
          .join("|")
          .localeCompare(b.receivers.map((r) => r.cardId).join("|")),
    )[0];
}
export function applyInstallDiscountEvaluations(
  input: AiDecisionInput,
  evaluations: RunnerHandDevelopmentEvaluation[],
): RunnerHandDevelopmentEvaluation[] {
  const useful = new Set(
    evaluations
      .filter(
        (e) =>
          (e.cardType === "program" || e.cardType === "hardware") &&
          e.currentNeed !== "none" &&
          e.deferReason !== "duplicate" &&
          e.persistentInstallEvaluation?.duplicateRole !==
            "redundant_duplicate" &&
          (e.persistentInstallEvaluation?.displacementPenalty ?? 0) >= 0,
      )
      .map((e) => e.cardInstanceId),
  );
  return evaluations.map((e) => {
    const action = input.legalActions.find(
      (a) => a.actionId === e.legalActionId,
    );
    const onlyDiscount = onlyInstallDiscountFunction(
      e.definitionId ? AI_HINTS_BY_CARD.get(e.definitionId) : undefined,
    );
    if (!action?.runnerInstallDiscountQuote && !onlyDiscount) return e;
    const option =
        action && admittedInstallDiscountPreparation(input, action, useful),
      q = action?.runnerInstallDiscountQuote;
    const value =
      option && q?.complete
        ? 100 + (option.savedCredits - q.sourceCost.credits) * 20
        : 0;
    // A discount must not erase a separately established income/function need.
    if (!onlyDiscount && (!option || value <= e.priority)) return e;
    const {
      fundingNeed: _funding,
      installPreparation: _preparation,
      ...base
    } = e;
    return {
      ...base,
      currentNeed: option ? "useful_now" : "none",
      liquidityTiming: "none",
      deferReason: option ? "none" : "no_current_need",
      priority: value,
      ...(option
        ? {
            installPreparation: {
              kind: "program_install_discount" as const,
              actionId: action!.actionId,
              receiverCardIds: option.receivers.map((r) => r.cardId),
              priorityClass: "P5" as const,
              value,
            },
          }
        : {}),
      ...(e.persistentInstallEvaluation
        ? {
            persistentInstallEvaluation: {
              ...e.persistentInstallEvaluation,
              marginalUtilityScore: value,
              finalInstallFit: option ? value : -900,
            },
          }
        : {}),
      evidence: [
        ...e.evidence,
        option
          ? "install_discount_bound_native_receivers"
          : q && !q.complete
            ? `install_discount_quote_unavailable:${q.reason}`
            : "install_discount_no_funded_useful_receivers",
      ],
    };
  });
}

/** Hardware-receiver prefixes preserve the engine's exact payment and click owners.
 * The current route does not promise a later installation; it just establishes
 * enough useful receivers and real savings to justify the extra setup action. */
export function runnerHardwareDiscountDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  if (
    input.side !== "runner" ||
    input.playerView.pendingChoice ||
    input.playerView.run
  )
    return [];
  const hand = input.playerView.own.gripOrHq;
  const useful = new Set(
    hand
      .filter(
        (card) =>
          card.known &&
          card.type === "hardware" &&
          ["acute", "useful_now"].includes(
            runnerPreparedCardNeed({ input }, card).currentNeed,
          ),
      )
      .map((card) => card.instanceId),
  );
  return input.legalActions.flatMap((action) => {
    const quote = action.runnerInstallDiscountQuote;
    if (
      quote?.assumption !== "native_source_install_then_known_grip_hardware" ||
      !quote.complete
    )
      return [];
    const source = hand.find((c) => c.instanceId === action.source && c.known);
    if (!source?.definitionId) return [];
    const selected = admittedInstallDiscountPreparation(input, action, useful);
    if (
      !selected ||
      new Set(
        selected.receivers.map(
          ({ cardId }) =>
            hand.find((c) => c.instanceId === cardId)?.definitionId,
        ),
      ).size < 2
    )
      return [];
    return [
      {
        developmentId: `hardware-discount-source:${source.instanceId}`,
        definitionId: source.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "develop_productive_hardware_discount",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["install.card"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: 200 + (selected.savedCredits - quote.sourceCost.credits) * 50,
        evidenceCode:
          "runner_exact_hardware_discount_prefix_saves_credits_after_setup",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
