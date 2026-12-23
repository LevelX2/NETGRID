import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import {
  CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
  CORP_FORT_RUN_REZ_SUPPORT_KIND,
  readCorpSuccessfulRunInterventionSource,
  type AiDecisionInput,
  type LegalAction,
} from "@netgrid/shared";
import { CORP_DEFENSE_PORTFOLIO_INSTANCE_ID } from "../../plans/compact-plan-identity";
import { corpCurrentRunAccessServerId } from "./corp-central-defense-facts-adapter";
import { selectableChoiceOptions } from "../../runtime/choice-option";
import { exactCurrentChoiceAction } from "../../runtime/plan-bound-choice-contract";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type Option = PendingChoice["options"][number];

export function isTemporaryHqIceEncounterSource(
  definitionId: number | undefined,
): definitionId is number {
  return (
    definitionId !== undefined &&
    planningCardByDefinitionId(definitionId)?.engine.fortRunWindows?.some(
      (window) =>
        window.kind === CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND,
    ) === true
  );
}

export function currentDelayedSuccessChoice(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
) {
  const source = readCorpSuccessfulRunInterventionSource(choice.source);
  const { stateVersion } = input.playerView;
  if (
    (source?.kind !== CORP_FORT_RUN_TEMPORARY_ENCOUNTER_REZ_SUPPORT_KIND &&
      source?.kind !== CORP_FORT_RUN_REZ_SUPPORT_KIND) ||
    source.stateVersion !== stateVersion
  )
    return undefined;
  const { sourceCardInstanceId: sourceCardId, serverId } = source;
  const sourceCard = input.playerView.servers
    .find((server) => server.id === serverId)
    ?.root.find(
      (card) =>
        card.instanceId === sourceCardId &&
        card.known &&
        card.rezzed === true &&
        card.definitionId !== undefined &&
        planningCardByDefinitionId(
          card.definitionId,
        )?.engine.fortRunWindows?.some((w) => w.kind === source.kind) ===
          true &&
        card.definitionId === choice.sourceCardDefinitionId,
    );
  const options = selectableChoiceOptions(choice.options);
  if (
    input.side !== "corp" ||
    choice.sourceCardInstanceId !== sourceCardId ||
    !sourceCard ||
    input.playerView.run?.position?.kind !== "server" ||
    choice.kind !== "select_option" ||
    choice.visibility !== "hidden_info_barrier" ||
    choice.minSelections !== 1 ||
    choice.maxSelections !== 1 ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    return undefined;
  return { sourceCard, sourceCardId, serverId, options, kind: source.kind };
}

/** The caller sorted legal effect-bearing choices by their Engine cost.
 * null is a proved absence of current defense value, not missing information.
 */
export function preferUnbreakableEquivalentTemporaryIce(
  input: AiDecisionInput,
  options: readonly Option[],
): Option | null | undefined {
  const accessServerId = corpCurrentRunAccessServerId(input);
  const agendaExposed =
    input.playerView.servers
      .find((server) => server.id === accessServerId)
      ?.root.some((card) => card.known && card.type === "agenda") ||
    (accessServerId === "hq" &&
      input.playerView.own.gripOrHq.some(
        (card) => card.known && card.type === "agenda",
      ));
  // Extra HQ-card/credit investment needs a concrete access-defense purpose.
  // A harder encounter alone is not a reason to pay more for an empty fort.
  const quotes = options.map((option) => {
    const types = option.metadata?.temporaryEncounterSubroutineTypes;
    if (
      option.metadata?.temporaryEncounterHasAdditionalMechanics !== false ||
      !Array.isArray(types) ||
      types.length === 0 ||
      !(
        types.every((type) => type === "end_the_run") ||
        (types.length === 1 && types[0] === "initiate_trace")
      )
    )
      return { option, quote: undefined, traceRunEnd: false };
    const traceRunEnd =
      option.metadata?.temporaryEncounterSubroutineTypes?.[0] ===
      "initiate_trace";
    const raw = option.metadata?.temporaryEncounterBreakQuoteJson;
    let quote: Record<string, unknown> | undefined;
    try {
      if (typeof raw === "string") quote = JSON.parse(raw);
    } catch {
      /* rejected below */
    }
    if (
      !quote ||
      quote.stateVersion !== input.playerView.stateVersion ||
      quote.cardId !== option.value ||
      quote.runId !== input.playerView.run?.runId ||
      quote.serverId !== input.playerView.run?.attackedServerId ||
      ![
        "unmodeled",
        "no_visible_breaker",
        "breakable",
        "unaffordable",
      ].includes(String(quote.status)) ||
      (["breakable", "unaffordable"].includes(String(quote.status)) &&
        (!Number.isSafeInteger(quote.requiredCredits) ||
          (quote.requiredCredits as number) < 0)) ||
      (traceRunEnd &&
        quote.status !== "unmodeled" &&
        (!["trace_run_end", "trace_tag"].includes(String(quote.effectClass)) ||
          (quote.effectClass === "trace_tag" &&
            quote.guaranteedRunEnd !== false) ||
          typeof quote.guaranteedRunEnd !== "boolean" ||
          quote.corpBid !== 0 ||
          !Number.isSafeInteger(quote.corpTraceStrength) ||
          (quote.corpTraceStrength as number) < 0 ||
          !Number.isSafeInteger(quote.maximumRunnerTraceStrength) ||
          (quote.maximumRunnerTraceStrength as number) < 0 ||
          input.playerView.traceRulesProfile !== "modern_open"))
    ) {
      throw new PlanResolutionFailure("window_origin_missing", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((a) => a.type),
        unresolvedActionIds: input.legalActions
          .filter((a) => a.type === "resolve_choice")
          .map((a) => a.actionId),
        owner: "plan_module",
        planInstanceId: CORP_DEFENSE_PORTFOLIO_INSTANCE_ID,
        removalCondition:
          "Provide the current Engine temporary-encounter break quote bound to this option, run, fort and StateVersion.",
      });
    }
    return { option, quote, traceRunEnd };
  });
  // A complete free full break cannot protect access or tax the current run.
  // Preserve the HQ card even with only one option or no agenda in this fort.
  const candidates = quotes.filter(
    (entry) =>
      !(
        entry.quote?.status === "breakable" && entry.quote.requiredCredits === 0
      ),
  );
  if (options.length > 0 && candidates.length === 0) return null;
  // Unknown effects do not certify equivalent outcomes. Keep the existing
  // qualitative comparison until the Engine can quote the complete option set.
  if (
    !agendaExposed ||
    candidates.length < 2 ||
    candidates.some(
      (entry) => !entry.quote || entry.quote.status === "unmodeled",
    )
  )
    return candidates[0]?.option;
  return (
    candidates.find((entry) =>
      entry.traceRunEnd
        ? entry.quote!.guaranteedRunEnd === true
        : entry.quote!.status === "unaffordable" ||
          entry.quote!.status === "no_visible_breaker",
    )?.option ?? candidates[0]?.option
  );
}
