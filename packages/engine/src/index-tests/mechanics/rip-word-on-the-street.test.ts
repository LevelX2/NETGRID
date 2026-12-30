import { expect, it } from "vitest";
import { bindChoiceSource, readRevealedSearchInstallReceipt } from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  derek,
  wordFixture,
} from "../../../../../tests/cards/word-on-the-street/fixture";

const begin = (f: ReturnType<typeof wordFixture>) =>
  apply(f.state, "runner", (a) => a.source === f.source);
function resolve(state: ReturnType<typeof begin>, selected: string[]) {
  const choice = state.pendingChoice!;
  const offer = buildMatchPlayerOffer(
    getPlayerView(state, "runner"),
  ).legalActions.find((a) => a.type === "resolve_choice")!;
  const b = bindMatchActionOffer(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: offer.actionId,
    selectedChoices: {
      choiceId: choice.stateVersion + 1,
      selectedOptionIds: selected.map(
        (id) => choice.options.findIndex((o) => o.value === id) + 1,
      ),
    },
    clientKnownStateVersion: state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "word-selection",
  });
  return "action" in b ? applyAction(state, b.action) : b;
}

it("takes up to three exact cyberpunk copies, publicly reveals only moved results, and deterministically shuffles", () => {
  const f = wordFixture();
  const offered = begin(f);
  expect(offered.runner.credits).toBe(0);
  expect(offered.pendingChoice).toMatchObject({
    minSelections: 0,
    maxSelections: 3,
  });
  expect(
    offered
      .pendingChoice!.options.filter((o) => o.selectable !== false)
      .map((o) => o.value),
  ).toEqual(f.targets);
  expect(getPlayerView(offered, "corp").pendingChoice).toBeUndefined();
  expect(resolve(offered, [f.control])).toMatchObject({
    errorCode: "ERR_INVALID_CHOICE",
  });
  expect(resolve(offered, f.targets)).toMatchObject({ ok: false });
  const picked = f.targets.slice(1);
  const result = resolve(offered, picked);
  if (!("ok" in result) || !result.ok) throw Error(JSON.stringify(result));
  const next = result.state;
  expect(next.runner.grip).toEqual(expect.arrayContaining(picked));
  expect(next.runner.stack.slice().sort()).toEqual(offered.runner.stack.filter((id) => !picked.includes(id)).sort());
  for (const id of picked) expect(next.cardInstances[id]!.zone).toEqual({ side: "runner", zone: "grip" });
  expect(next.runner.stack).toContain(f.targets[0]);
  expect(next.runner.grip).not.toContain(f.targets[0]);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(next, side).publicEvents;
    const facts = events.at(-1)!.publicPayload;
    const opening = getPlayerView(offered, side).publicEvents.at(-1)!;
    const openingPart = opening.publicPayload.chronicleParts?.find(part => part.receipt.kind === "revealedSearchInstall");
    const terminal = events.at(-1)!;
    const resultPart = terminal.publicPayload.chronicleParts?.find(part => part.receipt.kind === "revealedSearchInstall");
    expect(openingPart?.receipt).toEqual({ kind: "revealedSearchInstall", phase: "opened", searchOnly: true });
    expect(resultPart).toMatchObject({ status: "completed", step: 1, receipt: { kind: "revealedSearchInstall", phase: "searched" } });
    expect(resultPart && readRevealedSearchInstallReceipt(terminal, resultPart)).toMatchObject({ phase: "searched", foundDefinitionIds: [derek, derek, derek] });
    expect(openingPart && readRevealedSearchInstallReceipt(opening, openingPart)).toMatchObject({ phase: "opened", paidCredits: 1, searchOnly: true });
    expect(facts).toMatchObject({
      selectedCount: 3,
      movedCardCount: 3,
      revealedCount: 3,
      revealedCardDefinitionIds: [derek, derek, derek].join(","),
      shufflePerformed: true,
    });
    expect(JSON.stringify(events.slice(-2))).not.toContain(f.control);
  }
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
  const repeat = resolve(offered, picked);
  if (!("ok" in repeat) || !repeat.ok) throw Error(JSON.stringify(repeat));
  expect(hashState(repeat.state)).toBe(hashState(next));
  // Controlled JSON continuation of the actual native opening; only journal
  // retention changes, not the current choice or its source binding.
  const resumed = JSON.parse(JSON.stringify(offered)) as typeof offered;
  resumed.eventLog = [];
  const resumedResult = resolve(resumed, picked);
  if (!("ok" in resumedResult) || !resumedResult.ok) throw Error("current JSON continuation rejected");
  expect(hashState(resumedResult.state)).toBe(hashState(next));
  expect(replayEvents(resumed, resumedResult.state.eventLog).actualFinalStateHash).toBe(hashState(next));
  // Controlled current synthetic snapshot lacking the required presentation
  // provenance; rejection must preserve the untouched input.
  const incomplete = structuredClone(offered);
  delete incomplete.pendingChoice!.revealedSearchInstallChronicle;
  const damaged = structuredClone(offered);
  damaged.pendingChoice!.revealedSearchInstallChronicle!.lastReportedStateVersion = 0;
  const unrelated = structuredClone(offered);
  unrelated.pendingChoice!.revealedSearchOnlyOrigin!.sourceDefinitionId = derek;
  // Controlled inconsistent current continuations, independently of any prior journal.
  const missingAuthority = structuredClone(offered);
  delete missingAuthority.pendingChoice!.revealedSearchOnlyOrigin;
  const wrongProfile = structuredClone(offered);
  wrongProfile.pendingChoice!.revealedSearchOnlyOrigin!.maxSelections = 2;
  const wrongSource = structuredClone(offered);
  wrongSource.pendingChoice!.sourceCardInstanceId = f.control;
  wrongSource.pendingChoice!.sourceCardDefinitionId = wrongSource.cardInstances[f.control]!.definitionId;
  wrongSource.pendingChoice!.source = bindChoiceSource("p3_37.search_stack_to_grip", {
    sourceCardId: f.control, sourceDefinitionId: wrongSource.cardInstances[f.control]!.definitionId,
    filter: "cyberpunk_resource", reveal: "reveal", shuffle: "shuffle", stateVersion: offered.stateVersion,
  });
  const wrongAbility = structuredClone(offered);
  wrongAbility.pendingChoice!.revealedSearchOnlyOrigin!.sourceActionType = "activated_card_ability";
  expect(hashState(unrelated)).not.toBe(hashState(offered));
  expect(hashState(wrongProfile)).not.toBe(hashState(offered));
  for (const invalid of [incomplete, damaged, unrelated, missingAuthority, wrongProfile, wrongSource, wrongAbility]) {
    const beforeInvalid = JSON.stringify(invalid);
    const views = (["runner", "corp"] as const).map(side => JSON.stringify(getPlayerView(invalid, side)));
    const rejected = resolve(invalid, picked);
    expect(rejected).toMatchObject({ ok: false });
    expect(JSON.stringify(invalid) === beforeInvalid).toBe(true);
    expect((["runner", "corp"] as const).every((side,i)=>JSON.stringify(getPlayerView(invalid,side))===views[i])).toBe(true);
  }
});

it.each([0, 2])(
  "allows an empty selection and still shuffles with %i matches",
  (copyCount) => {
    const f = wordFixture(copyCount);
    const offered = begin(f);
    expect(offered.pendingChoice?.maxSelections).toBe(copyCount);
    const result = resolve(offered, []);
    if (!("ok" in result) || !result.ok) throw Error(JSON.stringify(result));
    expect(result.state.runner.grip).not.toContain(f.source);
    expect(result.state.runner.stack).toEqual(
      expect.arrayContaining(f.targets),
    );
    expect(
      getPlayerView(result.state, "corp").publicEvents.at(-1)!.publicPayload,
    ).toMatchObject({ selectedCount: 0, shufflePerformed: true });
    const resultEvent = getPlayerView(result.state, "corp").publicEvents.at(-1)!;
    const part = resultEvent.publicPayload.chronicleParts?.find(p => p.receipt.kind === "revealedSearchInstall");
    expect(part).toMatchObject({ step: 1, status: "completed", receipt: { kind: "revealedSearchInstall", phase: "searched", foundDefinitionIds: [] } });
    expect(part && readRevealedSearchInstallReceipt(resultEvent, part)).toMatchObject({ phase: "searched", foundDefinitionIds: [] });
  },
);

it("can install the retrieved Derek normally and count him for the existing Teamwork event", () => {
  const f = wordFixture(1, true);
  f.state.runner.credits = 2;
  const offered = begin(f);
  const result = resolve(offered, f.targets);
  if (!("ok" in result) || !result.ok) throw Error(JSON.stringify(result));
  const installed = apply(
    result.state,
    "runner",
    (a) => a.source === f.targets[0] && a.type === "install_card",
  );
  expect(installed.runner.credits).toBe(0);
  expect(installed.runner.rig.resources).toContain(f.targets[0]);
  const paid = apply(installed, "runner", (a) => a.source === f.teamwork);
  expect(paid.runner.credits).toBe(1);
});
