import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import type { GameState } from "../../../packages/shared/src/index";
import { apply, vaultPosition, VAULT,NIGHT } from "./fixture";

function decide(state: GameState, id: string) {
  const input = buildAiDecisionInput(state,"corp",{
    difficulty:"hard",decisionId:id,ownDeckSnapshot:{
      deckSnapshotId:`vault-deck:${state.matchId}`,side:"corp",cards:[
        { cardId:VAULT,quantity:1 },{ cardId:NIGHT,quantity:1 },
      ],
    },
  });
  const ai = chooseAiAction(input);
  const a = input.legalActions.find(l=>l.actionId===ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a).toBeDefined();
  return { action: a!, chosen: ai.selectedChoices?.selectedOptionIds, state:apply(state,a!,ai.selectedChoices) };
}

function trimHand(state:GameState,keep:string[] = []) {
  for (const id of state.corp.hq.slice()) {
    if (keep.includes(id)) continue;
    state.corp.hq=state.corp.hq.filter(x=>x!==id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone={side:"corp",zone:"rd"};
  }
}

export function installVaultNativeRegressions() {
  it("natively scores, recovers a usable Archives Operation and then plays it from that exact host", () => {
    const f = vaultPosition(5,"ai-archives");
    trimHand(f.state);
    f.state.corp.credits=0;
    const scored=decide(f.state,"vault-score");
    expect(scored.action.type).toBe("score_agenda");
    const stored=decide(scored.state,"vault-recovery");
    expect(stored.chosen).toEqual([`host:${f.archives}`]);
    expect(stored.state.cardInstances[f.archives]?.hostedOn).toBe(f.vault);
    const played=decide(stored.state,"vault-play");
    expect(played.action.type).toBe("play_operation");
    expect(played.action.source).toBe(f.archives);
    expect(played.state.corp.archives).toContain(f.archives);
    expect(played.state.corp.credits).toBe(2);
  });
  it("natively declines a legal HQ choice rather than exposing it when the hand has room", () => {
    const f=vaultPosition(5,"ai-hq-pass");
    trimHand(f.state,[f.hq]);
    f.state.corp.archives=f.state.corp.archives.filter(id=>id!==f.archives);
    f.state.corp.rd.push(f.archives);
    f.state.cardInstances[f.archives]!.zone={side:"corp",zone:"rd"};
    const scored=decide(f.state,"vault-score-no-benefit");
    expect(scored.action).toMatchObject({ type: "score_agenda", source: f.vault });
    expect(scored.state.pendingChoice?.options.some(o=>o.value===f.hq)).toBe(true);
    const declined=decide(scored.state,"vault-keep-hq-hidden");
    expect(declined.chosen).toEqual([]);
    expect(declined.state.corp.hq).toContain(f.hq);
    expect(declined.state.cardInstances[f.hq]?.hostedOn).toBeUndefined();
  });
}
