import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CorpVirusRemovalQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { corpMandatoryDrawCounts } from "../hidden-zone/corp-draw-counts";
import { getLegalActions } from "../legal-actions";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";

const effect = "remove_one_public_virus_counter";

function after(state: GameState, action: LegalAction) {
  if (action.choiceRequirements?.length || action.targetRequirements.length)
    return;
  const next = projectLegalActionForQuote(state, action);
  if (
    next.pendingChoice ||
    next.pendingCorpCreditGainReplacement ||
    next.run ||
    installationQuotePrivateBoundaryCrossed(state, next, "") ||
    (!next.winner &&
      (next.activeSide !== "corp" || next.timingPoint !== "corp_action.main"))
  )
    return;
  return next;
}

function activationCost(action: LegalAction) {
  if (
    action.type !== "activated_card_ability" ||
    action.payload?.cardImplementationEffectKind !== effect ||
    action.abilityRef?.sourceCardInstanceId !== action.source ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks
  )
    return;
  const price = action.costs[0]?.credits;
  if (price && Number.isSafeInteger(price) && price > 0) return price;
}

/** Enumerate only current and provable deterministic prefixes. No simulated
 * command, private decision or future choice crosses the input boundary. */
export function quoteCorpVirusRemovals(
  state: GameState,
): CorpVirusRemovalQuote[] {
  const quotes: CorpVirusRemovalQuote[] = [];
  if (
    state.activeSide !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.pendingChoice ||
    state.winner
  )
    return quotes;
  const pools = state.purgeableRunnerVirusCounters?.corp;
  const forts = state.serverAgendaCostCountersByServer;
  if (!pools && !forts) return quotes;
  // Only an installed active source can supply a currently unaffordable ability.
  if (
    !state.corp.servers.some((s) =>
      s.root.some((id) => {
        const card = state.cardInstances[id];
        return (
          card?.rezzed &&
          card.controller === "corp" &&
          engineCardByDefinitionId(card.definitionId)?.engine.abilities?.some(
            (a) =>
              a.kind === "activated" &&
              a.effects.some((e) => e.kind === effect),
          )
        );
      }),
    )
  )
    return quotes;
  const draw = corpMandatoryDrawCounts(state);
  const shortfall =
    draw.base.virusDrawCount > 0 && draw.gross > state.corp.rd.length;
  if (!shortfall && !forts) return quotes;
  const initial = getLegalActions(state, "corp");
  const balance = corpGeneralCreditAvailability(state);
  // A repeated source must still offer the same bounded target after every payment.
  const covered = new Set<string>();
  let current = state,
    actions = initial;
  let funding: LegalAction | undefined;
  let fundingClicks = 0;
  for (;;) {
    for (const action of actions) {
      const cost = activationCost(action);
      const abilityId = action.abilityRef?.sourceAbilityId;
      if (!cost || !abilityId) continue;
      const data = action.payload!;
      const binding = {
        actionId: (funding ?? action).actionId,
        stateVersion: state.stateVersion,
        sourceId: action.source,
        abilityId,
        activationCost: cost,
        fundingClicks,
      };
      if (
        !funding &&
        data.singleVirusCounterTargetScope === "server" &&
        forts
      ) {
        const serverId = current.corp.servers.find(
          (s) => s.id === data.singleVirusCounterTargetServerId,
        )?.id;
        if (!serverId || !forts[serverId]) continue;
        const removed = after(current, action);
        if (
          !removed ||
          removed.winner ||
          removed.serverAgendaCostCountersByServer?.[serverId] ===
            forts[serverId]
        )
          continue;
        const fort = removed.corp.servers.find((s) => s.id === serverId);
        const scores = getLegalActions(removed, "corp").filter(
          (a) =>
            a.type === "score_agenda" &&
            fort?.root.includes(a.source) &&
            !initial.some(
              (prior) => prior.type === a.type && prior.source === a.source,
            ),
        );
        // A new decision between distinct score variants needs fresh evaluation.
        if (scores.length !== 1) continue;
        const score = scores[0]!;
        const scored = after(removed, score);
        if (
          !scored ||
          scored.winner === "runner" ||
          !scored.corp.scoreArea.includes(score.source)
        )
          continue;
        quotes.push({
          ...binding,
          removals: 1,
          grossAfter: corpMandatoryDrawCounts(scored).gross,
          effect: {
            kind: "score",
            serverId,
            agendaId: score.source,
            wins: scored.winner === "corp",
          },
        });
        continue;
      }
      const counterType = data.virusCounterType;
      const initialCount = data.singleVirusCounterTargetCount;
      const reduction = data.singleVirusCounterMandatoryDrawReduction;
      if (
        !shortfall ||
        data.singleVirusCounterTargetScope !== "side" ||
        typeof counterType !== "string" ||
        typeof initialCount !== "number" ||
        typeof reduction !== "number" ||
        reduction <= 0
      )
        continue;
      const key = JSON.stringify([action.source, abilityId, counterType]);
      if (covered.has(key)) continue;
      const count = Math.ceil((draw.gross - state.corp.rd.length) / reduction);
      if (
        count > initialCount ||
        count * cost > corpGeneralCreditAvailability(current)
      )
        continue;
      let frame = current,
        next: LegalAction | undefined = action;
      for (let n = 1; next && n <= count; n++) {
        const result = after(frame, next);
        if (
          !result ||
          result.winner ||
          corpGeneralCreditAvailability(frame) -
            corpGeneralCreditAvailability(result) !==
            cost
        )
          break;
        const grossAfter = corpMandatoryDrawCounts(result).gross;
        if (grossAfter <= result.corp.rd.length) {
          if (!funding || cost * n > balance) {
            quotes.push({
              ...binding,
              removals: n,
              grossAfter,
              effect: { kind: "draw", counterType, initialCount },
            });
            covered.add(key);
          }
          break;
        }
        if (n === count) break;
        frame = result;
        next = getLegalActions(frame, "corp").find(
          (a) =>
            a.source === action.source &&
            a.abilityRef?.sourceAbilityId === abilityId &&
            a.payload?.singleVirusCounterTargetKey ===
              data.singleVirusCounterTargetKey &&
            a.payload?.singleVirusCounterTargetCount === initialCount - n &&
            activationCost(a) === cost,
        );
      }
    }
    if (!shortfall || covered.size || current.corp.clicks <= 0) break;
    const gain = actions.find(
      (a) => a.type === "gain_credit" && a.source === "basic_action",
    );
    if (!gain) break;
    const funded = after(current, gain);
    if (
      !funded ||
      funded.winner ||
      funded.corp.clicks !== current.corp.clicks - 1 ||
      corpGeneralCreditAvailability(funded) !==
        corpGeneralCreditAvailability(current) + 1
    )
      break;
    funding ??= gain;
    fundingClicks++;
    current = funded;
    actions = getLegalActions(current, "corp");
  }
  return quotes;
}
