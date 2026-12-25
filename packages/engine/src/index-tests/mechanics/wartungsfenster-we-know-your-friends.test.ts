import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  installRunnerResourceForTest,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const operation = 663;
const contact = 677;
const cyberpunk = 1265;
const hiddenContact = 678;
const unrelated = 634;

function setup() {
  let state = createGameAfterSetup({
    seed: "we-know-your-friends",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards.filter((c) => c.id !== operation), { id: operation, quantity: 1 }],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards.filter((c) => ![contact, cyberpunk, unrelated, hiddenContact].includes(c.id)),
        { id: contact, quantity: 1 },
        { id: hiddenContact, quantity: 1 },
        { id: cyberpunk, quantity: 1 },
        { id: unrelated, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const source = moveCorpCardToHq(state, operation);
  state.corp.credits = 2;
  const offers = () => getLegalActions(state, "corp").filter((a) => a.type === "play_operation" && a.source === source);
  return { state, source, offers };
}

it("offers private inspection at zero recent runs even without a trash target", () => {
  const { state, source, offers } = setup();
  const poor = structuredClone(state);
  poor.corp.credits = 1;
  expect(getLegalActions(poor, "corp").some((a) => a.type === "play_operation" && a.source === source)).toBe(false);
  for (const id of state.runner.grip) expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain('"' + id + '"');
  const options = offers();
  expect(options.map((a) => a.payload?.runnerPublicZoneMode)).toEqual(["look_grip"]);
  const initialGrip = state.runner.grip.map((id) => state.cardInstances[id]!.definitionId);
  const opened = apply(state, "corp", (a) => a.actionId === options[0]!.actionId);
  expect(opened.corp.credits).toBe(0);
  expect(opened.corp.clicks).toBe(state.corp.clicks - 1);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  const ownerChoice = getPlayerView(opened, "corp").pendingChoice!;
  expect(ownerChoice.options.filter((o) => o.selectable === false).map((o) => o.value)).toEqual(state.runner.grip.map((_, i) => "inspection-" + (i + 1)));
  for (const id of state.runner.grip) expect(JSON.stringify(ownerChoice)).not.toContain(id);
  expect(opened.corp.archives).toContain(source);
  const next = applyChoice(opened, "corp", "done");
  expect(next.runner.grip).toEqual(state.runner.grip);
  expect(next.pendingChoice).toBeUndefined();
  expect(getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload.knownRunnerGripDefinitionIds).toEqual(initialGrip);
  expect(getPlayerView(next, "runner").publicEvents.at(-1)?.publicPayload).not.toHaveProperty("knownRunnerGripDefinitionIds");
  expect(next.eventLog.at(-1)?.publicPayload).not.toHaveProperty("knownRunnerGripDefinitionIds");
  expect(replayEvents(state, next.eventLog.slice(state.eventLog.length))).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
});

it("offers only open Contacts and Cyberpunks and does not also inspect the grip", () => {
  const { state, offers } = setup();
  const open = installRunnerResourceForTest(state, contact);
  const openCyberpunk = installRunnerResourceForTest(state, cyberpunk);
  const other = installRunnerResourceForTest(state, unrelated);
  const hidden = Object.values(state.cardInstances).find((card) =>
    card.definitionId === hiddenContact,
  )!;
  state.runner.stack = state.runner.stack.filter((id) => id !== hidden.instanceId);
  state.runner.grip = state.runner.grip.filter((id) => id !== hidden.instanceId);
  state.runner.rig.resources.push(hidden.instanceId);
  hidden.zone = { side: "runner", zone: "rig" };
  hidden.faceup = false;
  const actions = offers();
  const trashChoices = actions.filter((a) => a.payload?.runnerPublicZoneMode === "trash_resource");
  expect(trashChoices.map((a) => a.payload?.targetCardId).sort()).toEqual([open, openCyberpunk].sort());
  expect(actions.some((a) => a.payload?.runnerPublicZoneMode === "look_grip")).toBe(true);
  const native = trashChoices.find((a) => a.payload?.targetCardId === open)!;
  const publicChoices = getPlayerView(state, "corp").legalActions.filter(
    (a) => a.source === native.source && a.payload?.runnerPublicZoneMode === "trash_resource",
  );
  expect(publicChoices).toHaveLength(2);
  const selected = publicChoices.find((a) => a.actionId === native.actionId);
  expect(selected).toBeDefined();
  expect(selected).toMatchObject({ costs: [{ clicks: 1, credits: 2 }], expiresAtStateVersion: state.stateVersion });
  expect(selected!.payload?.targetCardId).not.toBe(open);
  expect(JSON.stringify(publicChoices)).not.toContain('"' + open + '"');
  const initialHash = hashState(state);
  const marker = ":trash_resource:";
  expect(selected!.actionId).toContain(marker);
  const rawId = selected!.actionId.slice(0, selected!.actionId.lastIndexOf(marker)) + marker + open;
  expect(applyAction(state, {
    matchId: state.matchId, side: "corp", actionId: rawId,
    clientKnownStateVersion: state.stateVersion,
  })).toMatchObject({ ok: false, error: { code: "ERR_UNKNOWN_ACTION" } });
  expect(hashState(state)).toBe(initialHash);
  const result = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId: selected!.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  const next = result.state;
  expect(next.corp.credits).toBe(state.corp.credits - 2);
  expect(next.corp.clicks).toBe(state.corp.clicks - 1);
  expect(next.runner.heap).toContain(open);
  expect(next.runner.rig.resources).toEqual(state.runner.rig.resources.filter((id) => id !== open));
  expect(next.cardInstances[open]?.zone).toEqual({ side: "runner", zone: "heap" });
  expect(next.runner.rig.resources).toEqual(expect.arrayContaining([openCyberpunk, hidden.instanceId, other]));
  expect(next.corp.badPublicity).toBe(state.corp.badPublicity);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.runner.grip).toEqual(state.runner.grip);
  expect(replayEvents(state, next.eventLog.slice(state.eventLog.length))).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
});
