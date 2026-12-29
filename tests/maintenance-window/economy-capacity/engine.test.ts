import { it, expect } from "vitest";
import { cardSpec as morrow } from "../../../packages/cards/src/specs/maintenance-window/mw_r12_memory-bank.card-spec";
import { cardSpec as vesper } from "../../../packages/cards/src/specs/maintenance-window/mw_r14_reserve-compartment.card-spec";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
  applyAction,
} from "../../../packages/engine/src/index";
import {
  apply,
  actionFor,
  corpStart,
  runnerStart,
  moveNextHardware,
} from "./fixture";
import {
  putCorpRootInRemote,
  moveRunnerCardToGrip,
  toRunnerTurn,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it.each([
  [638, "Wir nennen das Effizienz", "We Call It Efficiency"],
  [639, "Der Vorstand sagt Ja", "The Board Says Yes"],
  [640, "Morrow M-4", "Morrow M-4"],
  [641, "Vesper H-4", "Vesper H-4"],
])("projects native bilingual definition %s", (id, de, en) => {
  const view = getPublicCardView(Number(id))!,
    spec = authoredCardSpecByDefinitionId(Number(id))!;
  expect(view.localizations!.de.title).toBe(de);
  expect(view.localizations!.en.title).toBe(en);
  expect(view.localizations!.en.rulesText).toBe(spec.text.rulesText);
  expect(view.localizations!.de.rulesText).toBe(
    spec.text.localizations!.de!.rulesText,
  );
});
it.each([11, 12])(
  "enforces the exact 12-credit The Board Says Yes threshold at %s",
  (credits) => {
    const before = corpStart(639, credits);
    const offer = getLegalActions(before, "corp").find(
      (a) =>
        a.type === "play_operation" &&
        before.cardInstances[a.source]?.definitionId === 639,
    );
    expect(!!offer).toBe(credits === 12);
    if (offer) {
      const after = apply(before, offer);
      expect(after.corp.credits).toBe(18);
      expect(after.corp.clicks).toBe(before.corp.clicks - 1);
      expect(after.corp.archives).toContain(offer.source);
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
    }
  },
);
it("revalidates current payment, side and version for the operation", () => {
  const state = corpStart(639, 12),
    offer = actionFor(state, "corp", "play_operation", 639);
  const command = {
    matchId: state.matchId,
    actionId: offer.actionId,
    clientKnownStateVersion: state.stateVersion,
  };
  expect(applyAction(state, { ...command, side: "runner" }).ok).toBe(false);
  expect(
    applyAction(state, {
      ...command,
      side: "corp",
      clientKnownStateVersion: state.stateVersion - 1,
    }).ok,
  ).toBe(false);
  state.corp.credits = 11;
  const before = hashState(state);
  expect(applyAction(state, { ...command, side: "corp" }).ok).toBe(false);
  expect(hashState(state)).toBe(before);
});
it("scores Liquidity Release through real normal actions and gains exactly three free credits", () => {
  let state = corpStart(638);
  state.corp.clicks = 5; // Explicit setup fixture; no complete game is claimed.
  state = apply(state, actionFor(state, "corp", "install_card", 638));
  for (let n = 0; n < 4; n++)
    state = apply(state, actionFor(state, "corp", "advance_card", 638));
  const before = state,
    score = actionFor(state, "corp", "score_agenda", 638);
  state = apply(state, score);
  expect(state.corp.credits).toBe(before.corp.credits + 3);
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(
    getPlayerView(before, "corp").own.agendaPoints + 2,
  );
  expect(state.corp.scoreArea).toContain(score.source);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});
it.each([
  [
    640,
    morrow.engine.characteristics.numeric.installCost,
    "memoryLimit",
    morrow.engine.modifiers[0]!.amount,
  ],
  [
    641,
    vesper.engine.characteristics.numeric.installCost,
    "maxHandSize",
    vesper.engine.modifiers[0]!.amount,
  ],
] as const)(
  "installs hardware %s once, paying its full price and applying exactly one bonus",
  (id, cost, field, bonus) => {
    const before = runnerStart(),
      after = apply(before, actionFor(before, "runner", "install_card", id));
    expect(after.runner.credits).toBe(before.runner.credits - cost);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(getPlayerView(after, "runner").own[field]).toBe(
      getPlayerView(before, "runner").own[field]! + bonus,
    );
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
  },
);
it.each([
  [640, "memoryLimit"],
  [641, "maxHandSize"],
] as const)("stacks two nonunique copies of %s", (id, field) => {
  let state = runnerStart();
  const before = getPlayerView(state, "runner").own[field]!;
  state = apply(state, actionFor(state, "runner", "install_card", id));
  moveNextHardware(state, id);
  state = apply(state, actionFor(state, "runner", "install_card", id));
  expect(getPlayerView(state, "runner").own[field]).toBe(before + 8);
  expect(
    state.runner.rig.hardware.filter(
      (ref) => state.cardInstances[ref]!.definitionId === id,
    ),
  ).toHaveLength(2);
});
it("keeps hidden prototype names out of the opposing views", () => {
  const corpView = JSON.stringify(getPlayerView(runnerStart(), "corp"));
  for (const name of [
    "Morrow M-4",
    "Morrow M-4",
    "Reserve Compartment",
    "Reservefach",
  ])
    expect(corpView).not.toContain(name);
  const runnerView = JSON.stringify(getPlayerView(corpStart(638), "runner"));
  expect(runnerView).not.toContain("Liquidity Release");
  expect(runnerView).not.toContain("Liquiditätsfreigabe");
});

it("cannot pay for The Board Says Yes from installation/rez-only money", () => {
  const state = corpStart(639, 17),
    source = state.corp.hq[0]!;
  state.corpTemporaryInstallRezCredits = {
    sourceCardInstanceId: source,
    sourceDefinitionId: 639,
    remaining: 6,
    usableFor: "corp_install_or_rez",
    returnUnusedAtTurnEnd: true,
  };
  expect(
    getLegalActions(state, "corp").filter(
      (a) =>
        a.type === "play_operation" &&
        state.cardInstances[a.source]?.definitionId === 639,
    ),
  ).toEqual([]);
});

it("does not grant either side three credits when Liquidity Release is stolen", () => {
  let state = runnerStart();
  const agenda = putCorpRootInRemote(state, 638),
    corpCash = state.corp.credits,
    runnerCash = state.runner.credits;
  const start = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  )!;
  state = apply(state, start);
  const before = state;
  for (let n = 0; n < 8 && !state.runner.scoreArea.includes(agenda); n++) {
    const actions = getLegalActions(state, "runner"),
      corpActions = getLegalActions(state, "corp");
    const action =
      actions.find((a) => a.type === "access_card") ??
      actions.find((a) => a.type === "steal_agenda") ??
      actions.find((a) => a.type === "continue_run") ??
      corpActions.find((a) => a.type === "decline_rez");
    if (!action)
      throw Error(
        "Unexpected unprotected single-agenda access phase: " +
          state.timingPoint,
      );
    state = apply(state, action);
  }
  expect(state.runner.scoreArea).toContain(agenda);
  expect(state.corp.credits).toBe(corpCash);
  expect(state.runner.credits).toBe(runnerCash);
  expect(getPlayerView(state, "runner").own.agendaPoints).toBe(
    getPlayerView(before, "runner").own.agendaPoints + 2,
  );
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});

it.each([
  [640, "memoryLimit"],
  [641, "maxHandSize"],
] as const)(
  "removes the effective %s bonus when the real Pawnshop choice trashes the installed card",
  (id, field) => {
    let state = runnerStart();
    const base = getPlayerView(state, "runner").own[field]!;
    moveRunnerCardToGrip(state, 392);
    const install = actionFor(state, "runner", "install_card", id),
      source = install.source;
    state = apply(state, install);
    state = apply(state, actionFor(state, "runner", "install_card", 392));
    state = apply(state, actionFor(state, "runner", "end_turn"));
    state = toRunnerTurn(state);
    if (state.pendingChoice?.source.startsWith("runner_start.order:")) {
      const option = state.pendingChoice.options.find(
        (o) =>
          typeof o.value === "string" &&
          state.cardInstances[o.value]?.definitionId === 392,
      );
      if (!option) throw Error("Missing offered Pawnshop source order");
      state = applyChoice(state, "runner", String(option.id));
    }
    expect(state.pendingChoice?.source).toMatch(
      /^runner.installed_resource_trash_for_credits/,
    );
    const option = state.pendingChoice!.options.find((o) => o.value === source);
    if (!option) throw Error("Missing actual installed hardware target");
    const before = state;
    state = applyChoice(state, "runner", String(option.id));
    expect(state.runner.heap).toContain(source);
    expect(getPlayerView(state, "runner").own[field]).toBe(base);
    expect(state.runner.credits).toBe(before.runner.credits + 2);
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
  },
);
