import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import { maxHandSize } from "../../../packages/engine/src/ability-engine/effective-values";
import { projectCurrentActivatedAbilityForQuote } from "../../../packages/engine/src/game/legal-actions";
import { visibleCorpCard } from "../../../packages/engine/src/game/view/card-view";
import { visibleEffectiveIceRunQuote } from "../../../packages/engine/src/game/view/visible-run-quote";
import {
  moveCorpCardCopyToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { activate, apply, fixture, localIce, offered, place } from "./fixture";

it("quotes passive hand-capacity loss after all costs and never spends installation reserves", () => {
  const f = fixture();
  f.state.corp.credits = 30;
  const capacity = moveCorpCardCopyToHq(f.state, 573);
  let state = apply(
    f.state,
    offered(
      f.state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === capacity &&
        a.payload?.serverId === "r1",
    ),
  );
  const hand = moveCorpCardCopyToHq(state, 534);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === hand &&
        a.payload?.serverId === "r1",
    ),
  );
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "rez_card" && a.source === hand),
  );
  state.corp.credits = 7;
  state.corpTemporaryInstallRezCredits = {
    sourceCardInstanceId: capacity,
    sourceDefinitionId: 674,
    remaining: 3,
    usableFor: "corp_install_or_rez",
    returnUnusedAtTurnEnd: true,
  };
  const action = offered(
    state,
    "corp",
    (a) => a.source === f.source && a.payload?.sacrificeCardId === hand,
  );
  expect(action.corpInstalledCardCostQuote).toMatchObject({
    handLimitBefore: 7,
    handLimitAfter: 5,
    removedInstalledCardIds: [hand],
    assumption: "after_full_activation_costs_before_effect",
  });
  const done = place(apply(state, action), f.target);
  expect(maxHandSize(done, "corp")).toBe(5);
  expect(done.corp.credits).toBe(3);
  expect(done.corpTemporaryInstallRezCredits?.remaining).toBe(3);
  state.corp.credits = 6;
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.source === f.source && a.type === "activated_card_ability",
    ),
  ).toBe(false);
});

it("rederives relative ICE strength and dynamic subroutines through the actual cost owner", () => {
  const f = fixture();
  const inner = putCorpIceOnServer(f.state, "r1", 79);
  f.state.cardInstances[inner]!.rezzed = true;
  f.state.cardInstances[inner]!.faceup = true;
  const outer = localIce(f.state, true);
  const quote = (state: typeof f.state) =>
    visibleEffectiveIceRunQuote(
      state,
      inner,
      visibleCorpCard(state, inner, "corp", "ice"),
    )!;
  const before = hashState(f.state);
  expect(quote(f.state).effectiveStrength).toBe(1);
  expect(
    quote(f.state).subroutines.find((s) => s.type === "do_damage")?.amount,
  ).toBe(1);
  const action = offered(
    f.state,
    "corp",
    (a) => a.source === f.source && a.payload?.sacrificeCardId === outer,
  );
  const projected = projectCurrentActivatedAbilityForQuote(f.state, action);
  expect(hashState(f.state)).toBe(before);
  const actual = apply(f.state, action);
  expect(quote(projected)).toEqual(quote(actual));
  expect(quote(actual).effectiveStrength).toBe(0);
  expect(
    quote(actual).subroutines.find((s) => s.type === "do_damage")?.amount,
  ).toBe(0);
  const done = place(actual, f.target);
  expect(validateGameState(done)).toEqual({ ok: true, errors: [] });
});

it("keeps the original fort receipt after a source sacrifice and rejects a forged paid continuation", () => {
  const f = fixture();
  const opened = activate(f.state, f.source, f.source);
  expect(opened.pendingChoice?.advancementDistribution?.sourceServerId).toBe(
    "r1",
  );
  const choice = opened.pendingChoice!;
  choice.advancementDistribution!.sourceServerId = "hq";
  const before = hashState(opened);
  const action = offered(opened, "corp", (a) => a.type === "resolve_choice");
  const result = applyAction(opened, {
    matchId: opened.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: opened.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options[0]!.id],
    },
  });
  expect(result.ok).toBe(false);
  expect(hashState(opened)).toBe(before);
});

it("uses the same paid ability in the Runner turn and during a run without ending that run", () => {
  const f = fixture();
  const ice = localIce(f.state);
  let state = apply(
    f.state,
    offered(f.state, "corp", (a) => a.type === "end_turn"),
  );
  const initial = structuredClone(state);
  state = place(activate(state, f.source, ice), f.target);
  expect(state.activeSide).toBe("runner");
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  const run = structuredClone(state.run);
  state = place(activate(state, f.source, f.source), f.target);
  expect(state.run).toMatchObject({ attackedServerId: run!.attackedServerId });
  expect(state.cardInstances[f.target]!.advancementCounters).toBe(2);
  expect(state.corp.credits).toBe(initial.corp.credits - 8);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});

it("does not claim numerical future scoring routes with an unproven opposing installed background", () => {
  const f = fixture();
  const concealed = f.state.runner.grip.shift()!;
  const card = f.state.cardInstances[concealed]!;
  card.zone = { side: "runner", zone: "rig", slot: "resources" };
  card.faceup = false;
  f.state.runner.rig.resources.push(concealed);
  const action = offered(
    f.state,
    "corp",
    (a) => a.source === f.source && a.type === "activated_card_ability",
  );
  expect(action.corpAdvancementSacrificeQuote).toMatchObject({
    stateVersion: f.state.stateVersion,
    actionId: action.actionId,
    sourceCardId: f.source,
    unknownReason: "private_background",
    routes: [],
  });
  expect(JSON.stringify(action.corpAdvancementSacrificeQuote)).not.toContain(
    concealed,
  );
});
