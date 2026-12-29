import { expect, it } from "vitest";
import { fixture, advance, choose, apply, offered, BANK } from "./fixture";
import { moveCorpCardCopyToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "../../../packages/engine/src/index";

it("composes both accelerators and the operation without inventing basic advances, renewed fort rewards or duplicated costs", () => {
  const f = fixture(1);
  let state = f.state;
  state.corp.credits = 30;
  state.corp.clicks = 12;
  const prototype = moveCorpCardCopyToHq(state, 721);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === prototype &&
        a.payload?.serverId === "new_remote",
    ),
  );
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "rez_card" && a.source === prototype,
    ),
  );
  const bank = moveCorpCardCopyToHq(state, BANK);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === bank &&
        a.payload?.serverId === "new_remote",
    ),
  );
  const operation = moveCorpCardCopyToHq(state, 720);
  state.corp.credits = 10;
  state.corp.clicks = 6;
  const before = structuredClone(state);
  expect(
    offered(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === f.target,
    ).costs,
  ).toEqual([{ clicks: 1, credits: 0 }]);
  state = advance(state, f.target);
  expect(state.corpDevelopment.basicAdvanceCount).toBe(1);
  state = choose(state, "pay");
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(state.corpDevelopment.basicAdvanceCount).toBe(1);
  expect(state.corp.credits).toBe(before.corp.credits - 1);
  state = advance(state, f.target);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corp.credits).toBe(before.corp.credits - 1);
  expect(state.corpDevelopment.basicAdvanceCount).toBe(2);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    ),
  );
  const option = state.pendingChoice!.options.find(
    (o) =>
      String(o.value).split("|").includes(`${f.target}:2`) &&
      String(o.value).split("|").includes(`${bank}:1`),
  )!;
  state = apply(state, getLegalActions(state, "corp")[0]!, {
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [option.id],
  });
  expect(state.pendingChoice).toBeUndefined();
  expect(state.corpDevelopment.basicAdvanceCount).toBe(2);
  expect(state.normalRootAdvanceThisTurn!.serverIds).toEqual(["r1"]);
  expect(state.corp.credits).toBe(before.corp.credits - 4);
  expect(
    offered(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === bank,
    ).costs,
  ).toEqual([{ clicks: 1, credits: 1 }]);
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(5);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashGameState(replay.state)).toBe(hashGameState(state));
  const publicEffects = getPlayerView(state, "runner")
    .publicEvents.slice(before.eventLog.length)
    .flatMap((e) => e.publicPayload.resolvedEffects ?? []);
  expect(
    publicEffects
      .filter((e) => e.counterMutation?.counterType === "advancement")
      .map((e) => e.counterMutation!.amount),
  ).toEqual([1, 2, 1]);
  expect(JSON.stringify(publicEffects)).not.toContain(f.target);
});
