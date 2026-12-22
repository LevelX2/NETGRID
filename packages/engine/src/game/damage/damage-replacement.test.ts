import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type ReplacementCandidate,
  type ReplacementWindow,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  moveCorpCardToHq,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { replacementChoice } from "./damage-replacement";

describe("damage replacement choice", () => {
  it("offers every applicable replacement candidate plus one explicit decline", () => {
    const candidates = [
      candidate("replacement_a", 82),
      candidate("replacement_b", 80),
    ];
    const window = {
      windowId: 4,
      originalEventId: "damage_1",
      eventType: "damage",
      candidates,
      consumedCandidateIds: [],
      createdAtStateVersion: 4,
      optional: true,
    } as ReplacementWindow;
    const choice = replacementChoice({} as GameState, window, 4);

    expect(choice.options.map((option) => option.id)).toEqual([
      "pass",
      "replacement_a",
      "replacement_b",
    ]);
    expect(choice.options[1]?.metadata).not.toHaveProperty("cardTitle");
    expect(choice.options[2]?.metadata).not.toHaveProperty("cardTitle");
  });

  it.each(["use", "decline"] as const)(
    "offers both private Identity Donors and executes the current %s option",
    (decision) => {
      const printedDamage = 4;
      const donorDefinition = 170;
      const damageOperation = 514;
      const { corp, runner } = ORIGINALSET_DEFAULT_DECKS;
      let state = createGameAfterSetup({
        seed: "two-private-damage-replacements",
        corpDeck: {
          ...corp,
          cards: [...corp.cards, { id: damageOperation, quantity: 1 }],
        },
        runnerDeck: {
          ...runner,
          cards: [...runner.cards, { id: donorDefinition, quantity: 2 }],
        },
      });
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      const operation = moveCorpCardToHq(state, damageOperation);
      state.corp.credits = 20;
      state.runner.tags = 1;
      const donors = Object.values(state.cardInstances)
        .filter((card) => card.definitionId === donorDefinition)
        .map((card) => card.instanceId);
      expect(donors).toHaveLength(2);
      for (const id of donors) {
        if (state.runner.grip.includes(id)) continue;
        state.runner.stack = state.runner.stack.filter((card) => card !== id);
        state.runner.grip.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      }
      const initial = state;
      const startingGrip = initial.runner.grip.length;
      state = apply(
        state,
        "corp",
        (a) => a.type === "play_operation" && a.source === operation,
      );
      const options = getPlayerView(state, "runner").pendingChoice!.options;
      const decline = options.find(
        (option) => option.metadata?.optionKind === "do_not_replace",
      )!;
      const sources = options.filter((option) => option.id !== decline.id);
      expect(
        sources.map((option) => option.metadata?.sourceCardInstanceId).sort(),
      ).toEqual([...donors].sort());
      const corpView = getPlayerView(state, "corp");
      expect(corpView.pendingChoice).toBeUndefined();
      const publicOpening = JSON.stringify({
        offer: buildMatchPlayerOffer(corpView),
        receipt: state.eventLog.at(-1)?.publicPayload,
      });
      for (const donor of donors) expect(publicOpening).not.toContain(donor);
      expect(publicOpening).not.toContain("Identity Donor");

      const chosen = sources.find(
        (option) => option.metadata?.sourceCardInstanceId === donors[1],
      )!;
      const originalEventId = state.imminentEvent!.eventId;
      state = applyChoice(
        state,
        "runner",
        decision === "use" ? chosen.id : decline.id,
      );
      expect(state.replacementWindow).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        originalEventId,
        replacementOutcome:
          decision === "use" ? "replaced" : "original_resolved",
        originalAmount: printedDamage,
      });
      if (decision === "use") {
        expect(state.runner.heap).toContain(donors[1]);
        expect(state.runner.grip).toContain(donors[0]);
        expect(state.runner.grip).toHaveLength(startingGrip - 1);
        expect(state.corp.badPublicity).toBe(initial.corp.badPublicity + 2);
      } else {
        expect(state.runner.grip).toHaveLength(startingGrip - printedDamage);
        expect(state.corp.badPublicity).toBe(initial.corp.badPublicity);
      }
      const replay = replayEvents(
        initial,
        state.eventLog.slice(initial.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    },
  );

  it("rejects a card replacement without its actual source instance", () => {
    const source = candidate("replacement_card", 80);
    source.sourceRef = { kind: "card", label: "Unbound card" };
    const window = {
      windowId: 4,
      candidates: [candidate("valid_first", 70), source],
    } as ReplacementWindow;
    expect(() => replacementChoice({} as GameState, window, 4)).toThrow(
      /damage_replacement_source_binding_missing/,
    );
  });
});

function candidate(
  candidateId: string,
  priority: number,
): ReplacementCandidate {
  return {
    candidateId,
    controller: "runner",
    sourceRef: { kind: "test_harness", label: candidateId },
    replacesEventType: "damage",
    replacementEventType: "add_tag",
    priority,
    visibility: "hidden_info_barrier",
    optional: true,
    tagAmount: 1,
  };
}
