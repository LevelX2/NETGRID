import { expect, it } from "vitest";
import { projectChronicleSequences } from "@netgrid/shared";
import { createGameAfterSetup, getPlayerView, hashState, replayEvents } from "../../index";
import {
  apply, applyChoice, toRunnerTurn, moveRunnerCardToGrip, putCorpRootInRemote,
  ONR_V1_RUNNER_DECK, ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
} from "../../test-fixtures/mechanic-smoke-fixtures";

it.each((["off", "active", "hidden"] as const).flatMap(tax =>
  [undefined, 307].flatMap(source => (["trash", "top"] as const).map(disposition => [tax, source, disposition] as const)),
))("binds the replacement across %s interruptions, source %s and %s", (tax, source, disposition) => {
  let state = toRunnerTurn(createGameAfterSetup({
    seed: "public-draw-replacement",
    runnerDeck: { ...ONR_V1_RUNNER_DECK, cards: [...ONR_V1_RUNNER_DECK.cards, { id: 369, quantity: 1 }] },
    corpDeck: ONR_V1_9_20_GLOBAL_MODIFIER_CORP_DECK,
  }));
  state.runner.credits = 12;
  const crash = moveRunnerCardToGrip(state, 369);
  state = apply(state, "runner", a => a.type === "install_card" && a.source === crash);
  if (tax !== "off") {
    const city = putCorpRootInRemote(state, 525);
    state.corp.credits = 5;
    if (tax === "active") Object.assign(state.cardInstances[city]!, { faceup: true, rezzed: true });
  }
  const card = source && moveRunnerCardToGrip(state, source), start = state;
  state = apply(state, "runner", a => card ? a.type === "play_event" && a.source === card : a.type === "draw_card");
  while (state.runnerDrawSequence) {
    const side = state.pendingChoice!.side;
    state = applyChoice(state, side, side === "corp" ? "pass" : "pay_credit");
  }
  const opened = state;
  expect(opened.pendingChoice!.presentationKey).toBe("crash_draw");
  const option = opened.pendingChoice!.options.find(o => o.id.startsWith(disposition + "_"))!;
  const target = String(option.value).split(":")[0]!;
  state = applyChoice(opened, "runner", option.id);
  expect(state.cardInstances[target]).toMatchObject({
    faceup: disposition === "trash", rezzed: false,
    zone: { side: "runner", zone: disposition === "trash" ? "heap" : "stack" },
  });
  for (const side of ["corp", "runner"] as const) {
    const history = getPlayerView(state, side).publicEvents.slice(start.eventLog.length);
    const parts = history.flatMap(e => e.publicPayload.chronicleParts ?? []);
    expect(parts).toMatchObject([
      { originStateVersion: opened.stateVersion, startId: 0, owner: "runner", sourceDefinitionId: 369, step: 0, status: "open", receipt: { kind: "drawReplacementOpened" } },
      { originStateVersion: opened.stateVersion, startId: 0, owner: "runner", sourceDefinitionId: 369, step: 1, status: "completed", receipt: { kind: "drawReplacementResolved" } },
    ]);
    const result = projectChronicleSequences(history);
    expect(result.diagnostics).toEqual([]);
    expect(result.sequences).toMatchObject([{ condition: "continuous" }]);
    for (const id of start.runner.stack) expect(JSON.stringify(history)).not.toContain(id);
    const payload = history.at(-1)!.publicPayload;
    expect(payload).not.toHaveProperty("crashEverettDrawnCardCount");
    if (disposition === "trash") {
      const effect = payload.resolvedEffects?.find(e => e.effectId === payload.drawReplacementTrashEffectId);
      expect(effect).toMatchObject({
        kind: "trash_card", visibility: "public", side: "runner",
        sourceDefinitionId: 369, cardDefinitionId: state.cardInstances[target]!.definitionId,
      });
    } else expect(payload).not.toHaveProperty("drawReplacementTrashEffectId");
  }
  if (disposition === "top") {
    const otherOption = opened.pendingChoice!.options.find(o => o.id.startsWith("top_") && o.id !== option.id)!;
    expect(otherOption).toBeDefined();
    const other = applyChoice(opened, "runner", otherOption.id);
    expect(other.runner.stack[0]).not.toBe(state.runner.stack[0]);
    for (const side of ["corp", "runner"] as const)
      expect(getPlayerView(other, side).publicEvents.at(-1)).toEqual(getPlayerView(state, side).publicEvents.at(-1));
    expect(replayEvents(start, other.eventLog.slice(start.eventLog.length)).actualFinalStateHash).toBe(hashState(other));
  }
  const replay = replayEvents(start, state.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
