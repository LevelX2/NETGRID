import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import { RandomPurposeCode, type CardInstanceId, type CorpServer, type GameState, type LegalAction } from "@netgrid/shared";
import { isActionQuoteTransition } from "../action-quote-projection";
import { definitionFor } from "../state/card-server-lookup";
import { rollDeterministicDie } from "../state/draw-random";
import { runJackOutAdditionalCost } from "./run-duration-payment";

export function resolveFortLastIceLoop(
  state: GameState, server: CorpServer, passedIceId: CardInstanceId, action?: LegalAction,
): number | undefined {
  const run = state.run;
  const passage = run?.lastIcePassage;
  if (!run || run.attackedServerId !== server.id || server.ice[0] !== passedIceId ||
      !passage || passage.iceId !== passedIceId || passage.runId !== run.runId) return;
  for (const id of server.root.slice().sort()) {
    const c = state.cardInstances[id];
    if (!c?.rezzed || c.maintenance || c.zone.side !== "corp" ||
        c.zone.zone !== "serverRoot" || c.zone.serverId !== server.id) continue;
    const rule = engineCardByDefinitionId(c.definitionId)?.engine.corpFortLastIceLoop;
    if (!rule) continue;
    if (isActionQuoteTransition(state)) {
      run.lastIceLoopQuoteBoundary = true;
      return;
    }
    const roll = rollDeterministicDie(state, [RandomPurposeCode.FortLastIceLoopDie, id, run.runId, passage.passageNumber]);
    const loop = roll === rule.hit;
    if (loop && !run.lastIceLoopSurchargeSourceIds?.includes(id)) {
      (run.lastIceLoopSurchargeSourceIds ??= []).push(id);
      run.jackOutAdditionalCostForRun = (run.jackOutAdditionalCostForRun ?? 0) + rule.extraJackOutCredits;
    }
    if (action) (action.resolvedEffects ??= []).push({
      effectId: `${run.runId}.last_ice_loop.${passage.passageNumber}.${id}`,
      kind: "counter_change", visibility: "public", side: "corp",
      reason: "corp_fort_last_ice_loop", dieRoll: roll, dieSize: 6,
      sourceDefinitionId: c.definitionId, sourceTitle: definitionFor(state, id).title,
      randomPurpose: RandomPurposeCode.FortLastIceLoopDie, randomCounterAfter: state.randomCounter,
      randomEffectOutcome: loop ? "restart_outermost" : "none",
      amount: loop ? runJackOutAdditionalCost(run, state) : 0,
      runId: run.runId, serverId: server.id,
    });
    return loop ? server.ice.length - 1 : undefined;
  }
}
