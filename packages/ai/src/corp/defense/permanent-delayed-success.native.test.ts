import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildMatchPlayerOffer } from "@netgrid/engine";
afterEach(resetResidentPlanPortfolioMemory);
import {
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  onrV1Game,
  toRunnerTurn,
  putCorpRootInRemote,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  nativeInput,
  apply,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { currentDelayedSuccessChoice } from "./temporary-ice-choice";
import { permanentEncounterInstallPreference } from "./permanent-encounter-install-preference";

// Synthetic board, all run transitions and the eventual choice use native actions.
function fixture(corpCredits = 20, remember = false) {
  let state = toRunnerTurn(onrV1Game("delayed-success-permanent-install"));
  state.runner.credits = 5;
  state.corp.credits = corpCredits;
  // Native helper places an agenda at r1; Jenny and the HQ ICE are synthetic additions.
  putCorpRootInRemote(state, 432);
  const server = "r1" as const;
  const jenny = addRezzedCorpRootForTest(state, 571, server, "jenny");
  Object.assign(state.cardInstances[jenny]!, { rezzed: false, faceup: false });
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  const ice = addCorpCardToHqForTest(state, 473, "jenny_quandary");
  const initial = structuredClone(state);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    ),
  );
  state = apply(
    state,
    offered(state, "runner", (a) => a.type === "continue_run"),
  );
  const rez = offered(
    state,
    "corp",
    (a) => a.type === "rez_card" && a.source === jenny,
  );
  const rezDecision = remember
    ? chooseAiAction(nativeInput(state, "corp"))
    : undefined;
  if (rezDecision) expect(rezDecision.actionId).toBe(rez.actionId);
  state = apply(state, rez);
  const input = nativeInput(state, "corp");
  const choice = input.playerView.pendingChoice!;
  const action = input.legalActions.find((a) => a.type === "resolve_choice")!;
  const offer = choice.options.find((o) => o.value === ice)!;
  return {
    state,
    initial,
    jenny,
    ice,
    server,
    input,
    choice,
    action,
    offer,
    rezDecision,
  };
}

it("quotes and binds the real innermost placement, selects proven funded protection and applies exactly that choice", () => {
  const f = fixture();
  const quote = JSON.parse(
    f.offer.metadata!.permanentEncounterInstallQuoteJson!,
  );
  expect(quote).toMatchObject({
    choiceId: f.choice.choiceId,
    actionId: f.action.actionId,
    cardId: f.ice,
    sourceCardId: f.jenny,
    serverId: f.server,
    installCredits: 0,
    iceInstallIndex: 0,
    status: "stops",
  });
  const binding = currentDelayedSuccessChoice(f.input, f.action, f.choice)!;
  expect(binding.sourceCardId).toBe(f.jenny);
  expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(f.state, "corp"))),
  ).not.toContain("permanentEncounterInstallQuoteJson");
  const selected = permanentEncounterInstallPreference(
    f.input,
    f.action,
    f.choice,
    binding,
    [f.offer],
  );
  expect(selected?.id).toBe(f.offer.id);
  const after = apply(f.state, f.action, {
    choiceId: f.choice.choiceId,
    selectedOptionIds: [selected!.id],
  });
  expect(after.corp.servers.find((s) => s.id === f.server)?.ice[0]).toBe(f.ice);
  expect(after.corp.credits).toBe(f.state.corp.credits);
  expect(after.run?.approachedIceId).toBe(f.ice);
  const rezzed = apply(
    after,
    offered(after, "corp", (a) => a.type === "rez_ice" && a.source === f.ice),
  );
  expect(rezzed.corp.credits).toBe(after.corp.credits - quote.rezCredits);
  expect(rezzed.cardInstances[f.ice]?.rezzed).toBe(true);
  expect(validateGameState(rezzed).ok).toBe(true);
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(f.initial, after.eventLog.slice(f.initial.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
});

it("rejects a stale source binding or a mismatched placement rather than reusing a legal-looking option", () => {
  const f = fixture();
  const binding = currentDelayedSuccessChoice(f.input, f.action, f.choice)!;
  const quote = JSON.parse(
    f.offer.metadata!.permanentEncounterInstallQuoteJson!,
  );
  f.offer.metadata!.permanentEncounterInstallQuoteJson = JSON.stringify({
    ...quote,
    serverId: "hq",
  });
  expect(() =>
    permanentEncounterInstallPreference(f.input, f.action, f.choice, binding, [
      f.offer,
    ]),
  ).toThrow();
  f.choice.source = f.choice.source.replace(/:\d+$/, ":0");
  expect(
    currentDelayedSuccessChoice(f.input, f.action, f.choice),
  ).toBeUndefined();
});

it("does not claim a stop when the native rez is not affordable", () => {
  const f = fixture(1);
  const quote = JSON.parse(
    f.offer.metadata!.permanentEncounterInstallQuoteJson!,
  );
  expect(quote).toMatchObject({
    status: "unknown",
    reason: "no_unique_payable_rez",
  });
  expect(
    permanentEncounterInstallPreference(
      f.input,
      f.action,
      f.choice,
      currentDelayedSuccessChoice(f.input, f.action, f.choice)!,
      [f.offer],
    ),
  ).toBeNull();
});

it("uses the same resident Defense owner for the positive native install", () => {
  const f = fixture(20, true);
  const d = chooseAiAction(f.input);
  expect(d).toMatchObject({
    actionId: f.action.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
    selectedChoices: {
      choiceId: f.choice.choiceId,
      selectedOptionIds: [f.offer.id],
    },
    reasonCode: "plan_first.corp.defend_servers",
  });
  expect(
    d.decisionDebug?.planFirstDecision?.executionOrigin?.rootPlanInstanceId,
  ).toBe(f.rezDecision?.decisionDebug?.planFirstDecision?.rootPlanInstanceId);
});
