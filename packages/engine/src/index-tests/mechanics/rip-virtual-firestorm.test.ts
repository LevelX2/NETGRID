import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import {
  apply,
  applyChoice,
  setCardCounterForTest,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { firestorm, firestormEncounter } from "../../../../../tests/cards/virtual-firestorm/fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";
import { publicInstallationOf } from "../../game/state/public-installation";

it.each(
  [false, true].flatMap((temporary) =>
    [0, 1, 2, 4].map((amount) => ({ temporary, amount })),
  ),
)(
  "selects exactly the RIP-scaled group, capped by the rig ($amount, Dreff $temporary)",
  ({ temporary, amount }) => {
    const { before, encounter, ice, breaker, secondBreaker, secondCopy } =
      firestormEncounter({ temporary, amount });
    const quantity = Math.min(amount, 3);
    expect(encounter.corp.credits).toBe(0);
    expect(encounter.run?.encounteredIceId).toBe(ice);
    expect(encounter.cardInstances[ice]?.definitionId).toBe(firestorm);
    for (const side of ["corp", "runner"] as const) {
      const shown = getPlayerView(encounter, side);
      if (side === "runner")
        expect(JSON.stringify(shown)).not.toContain(secondCopy);
      const quote = shown.run?.encounteredIce?.effectiveRunQuote;
      expect(quote?.subroutines[0]).toMatchObject({
        type: "trash_installed_program",
        amount,
        eligibleProgramTargetCount: 3,
      });
    }
    const opening = apply(
      encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    if (quantity === 0) {
      expect(opening.pendingChoice).toBeUndefined();
      expect(opening.run).toBeUndefined();
      expect(opening.runner.heap).toEqual(encounter.runner.heap);
      return;
    }
    expect(getPlayerView(opening, "runner").pendingChoice).toBeUndefined();
    const view = buildMatchPlayerOffer(getPlayerView(opening, "corp"));
    const choice = view.pendingChoice!;
    expect(choice).toMatchObject({
      minSelections: quantity,
      maxSelections: quantity,
    });
    const nativeTargets = encounter.runner.rig.programs;
    expect(opening.pendingChoice!.options.map((o) => o.value).sort()).toEqual([...nativeTargets].sort());
    expect(opening.runner.rig.programs).toEqual(nativeTargets);
    const targetByReference = new Map<string, string>(
      nativeTargets.map((id) => [publicInstallationOf(opening, id), id] as const),
    );
    expect(targetByReference.size).toBe(nativeTargets.length);
    for (const reference of targetByReference.keys())
      expect(nativeTargets).not.toContain(reference);
    expect(choice.options.map((o) => o.value).sort()).toEqual([...targetByReference.keys()].sort());
    const breakerReferences = [breaker, secondBreaker].map((id) =>
      publicInstallationOf(opening, id),
    );
    const names = choice.options
      .filter((o) => breakerReferences.some((reference) => o.value === reference))
      .map((o) => o.label);
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(1);
    const offer = view.legalActions.find((a) => a.type === "resolve_choice")!;
    expect(offer).toBeDefined();
    for (const selected of [
      choice.options.slice(0, quantity),
      choice.options.slice(-quantity),
    ]) {
      const binding = bindMatchActionOffer(opening, {
        matchId: opening.matchId,
        side: "corp",
        actionId: offer.actionId,
        clientKnownStateVersion: opening.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "firestorm-numbered-" + selected[0]!.id,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: selected.map((o) => o.id),
        },
      });
      if (!("action" in binding)) throw Error(binding.errorCode);
      const selectedIds = selected.map((option) => {
        if (typeof option.value !== "string")
          throw Error("Selected public installation must be a string");
        const target = targetByReference.get(option.value);
        if (!target)
          throw Error("Missing native target for selected public installation");
        return target;
      });
      const removed = structuredClone(opening);
      removeFromAllZones(removed, selectedIds[0]!);
      expect(applyAction(removed, binding.action).ok).toBe(false);
      const noCounter = structuredClone(opening);
      setCardCounterForTest(noCounter, breaker, "rip", 0);
      setCardCounterForTest(noCounter, secondBreaker, "rip", 0);
      expect(applyAction(noCounter, binding.action).ok).toBe(false);
      const result = applyAction(opening, binding.action);
      if (!result.ok) throw Error(result.error.message);
      expect(result.state.runner.heap).toEqual([
        ...opening.runner.heap,
        ...selectedIds,
      ]);
      expect(result.state.runner.rig.programs).toEqual(
        opening.runner.rig.programs.filter((id) => !selectedIds.includes(id)),
      );
      for (const id of selectedIds) expect(result.state.cardInstances[id]?.zone).toEqual({ side: "runner", zone: "heap" });
      for (const id of opening.runner.rig.programs.filter((id) => !selectedIds.includes(id)))
        expect(result.state.cardInstances[id]?.zone).toEqual(opening.cardInstances[id]?.zone);
      const finished = apply(
        result.state,
        "runner",
        (a) => a.type === "continue_run",
      );
      expect(finished.run).toBeUndefined();
      if (temporary) expect(finished.corp.archives).toContain(ice);
      const replay = replayEvents(
        before,
        finished.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(finished));
    }
  },
);

it("passes both bound targets into Code-Net's public one-target prevention", () => {
  const f = firestormEncounter({ amount: 2, utilityDefinitionId: 1182 });
  const opening = apply(
    f.encounter,
    "runner",
    (a) => a.type === "continue_run",
  );
  const button = getPlayerView(opening, "corp").legalActions.find(
    (a) => a.type === "resolve_choice",
  )!;
  const selected = applyAction(opening, {
    matchId: opening.matchId,
    side: "corp",
    actionId: button.actionId,
    clientKnownStateVersion: opening.stateVersion,
    idempotencyKey: "firestorm-code-net",
    selectedChoices: {
      choiceId: opening.pendingChoice!.choiceId,
      selectedOptionIds: [f.breaker, f.secondBreaker].map((id) => "card_" + id),
    },
  });
  if (!selected.ok) throw Error(selected.error.message);
  const candidate = selected.state.eventModificationWindow!.candidates.find(
    (c) => c.sourceRef.instanceId === f.nonBreaker,
  )!;
  expect(candidate.preventedTrashTargetIds).toEqual([
    f.breaker,
    f.secondBreaker,
  ]);
  const protect = applyChoice(selected.state, "runner", candidate.candidateId);
  const target = protect.pendingChoice!.options.find(
    (o) => o.id === f.breaker,
  )!;
  const resolved = applyChoice(protect, "runner", target.id);
  expect(resolved.runner.grip).toContain(f.nonBreaker);
  expect(resolved.runner.rig.programs).toContain(f.breaker);
  expect(resolved.runner.heap).toContain(f.secondBreaker);
  const finished = apply(resolved, "runner", (a) => a.type === "continue_run");
  expect(finished.run).toBeUndefined();
  expect(
    replayEvents(f.before, finished.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(finished));
});
