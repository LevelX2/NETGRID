import type { ChoiceRequest, LegalAction, PlayerAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction, createGame, getLegalActions } from "../../index";
import {
  selectedBidAmount,
  selectedChoiceCardIds,
  validateChoiceAction,
} from "./choice-validation";
import { selectedHiddenCardChoiceIds } from "./hidden-zone-choice";
import { selectedChoiceCardIds as encounterCardIds } from "../run/encounter-resolution";

describe("choice validation", () => {
  function answer(...selectedOptionIds: string[]) {
    return playerChoiceAction({ choiceId: "choice_1", selectedOptionIds });
  }

  it("reads card values in selection order for public and hidden choices", () => {
    const choice = testChoice({
      maxSelections: 2,
      options: [
        { id: "one", label: "First", value: "card_A" },
        { id: "two", label: "Second", value: "card_B" },
      ],
    });
    const action = answer("two", "one");
    expect(validateChoiceAction(choice, resolveChoiceAction(), action)).toBeUndefined();
    expect(selectedChoiceCardIds(choice, action)).toEqual(["card_B", "card_A"]);
    expect(selectedHiddenCardChoiceIds(action.selectedChoices, choice)).toEqual([
      "card_B",
      "card_A",
    ]);
    expect(validateChoiceAction(choice, resolveChoiceAction(), answer())).toBeDefined();
    expect(selectedChoiceCardIds(choice, answer())).toEqual([]);
    expect(() => selectedChoiceCardIds(choice, answer("absent"))).toThrow(
      "Die gewaehlte Kartenoption ist ungueltig.",
    );
  });

  it("keeps strict card choices separate from encounter filtering", () => {
    const choice = testChoice({
      maxSelections: 2,
      options: [
        { id: "number", label: "Number", value: 1 },
        { id: "card", label: "Card", value: "card_A" },
      ],
    });
    const action = answer("number", "card");
    expect(() => selectedChoiceCardIds(choice, action)).toThrow(
      "Die gewaehlte Kartenoption ist ungueltig.",
    );
    expect(encounterCardIds(choice, action)).toEqual(["card_A"]);
  });

  it("reads zero and positive bids only from the selected option", () => {
    const choice = testChoice({
      options: [
        { id: "low", label: "Low", value: 0 },
        { id: "high", label: "High", value: 3 },
      ],
    });
    expect(selectedBidAmount(choice, answer("low"))).toBe(0);
    expect(selectedBidAmount(choice, answer("high"))).toBe(3);
    expect(() => selectedBidAmount(undefined, answer("low"))).toThrow(
      "Es ist keine Bid-Choice offen.",
    );
    expect(() => selectedBidAmount(choice, answer())).toThrow("Der Trace-Bid ist ungueltig.");
    expect(() => selectedBidAmount(choice, answer("wrong"))).toThrow("Der Trace-Bid ist ungueltig.");
  });

  it.each(["1", -1, 0.5, NaN, Infinity])("rejects malformed bid %s", (value) => {
    const choice = testChoice({ options: [{ id: "bid", label: "Bid", value }] });
    expect(() => selectedBidAmount(choice, answer("bid"))).toThrow(
      "Der Trace-Bid ist ungueltig.",
    );
  });

  it("accepts valid selectedChoices without mutating the choice", () => {
    const choice = testChoice();
    const before = JSON.stringify(choice);

    expect(
      validateChoiceAction(choice, resolveChoiceAction(), playerChoiceAction()),
    ).toBeUndefined();
    expect(JSON.stringify(choice)).toBe(before);
  });

  it("rejects ambiguous option IDs and invalid selection bounds before resolution", () => {
    const choice = testChoice();
    choice.options.push({ id: "ok", label: "Other" });
    expect(
      validateChoiceAction(choice, resolveChoiceAction(), playerChoiceAction()),
    ).toBe("Die Auswahl enthält mehrdeutige Options-IDs.");
    expect(
      validateChoiceAction(testChoice({ minSelections: -1 }), resolveChoiceAction(), playerChoiceAction()),
    ).toBe("Die Anzahl der gewaehlten Optionen ist ungueltig.");
  });

  it("rejects a previous setup choice combined with the current Corp offer without partial effects", () => {
    const initial = createGame({ seed: "native-choice-binding" });
    const runnerChoice = initial.pendingChoice;
    const runnerOffer = getLegalActions(initial, "runner").find(action => action.type === "resolve_choice");
    if (!runnerChoice || !runnerOffer) throw new Error("Missing Runner setup offer");
    const runnerKeep = runnerChoice.options.find(option => option.id === "keep");
    if (!runnerKeep) throw new Error("Missing keep option");
    const initialSnapshot = structuredClone(initial);
    const runnerResult = applyAction(initial, {
      matchId: initial.matchId, side: runnerOffer.side, actionId: runnerOffer.actionId,
      clientKnownStateVersion: initial.stateVersion,
      selectedChoices: { choiceId: runnerChoice.choiceId, selectedOptionIds: [runnerKeep.id] },
    });
    if (!runnerResult.ok) throw new Error(runnerResult.error.message);
    expect(initial).toEqual(initialSnapshot);
    const next = runnerResult.state;
    const corpChoice = next.pendingChoice;
    const corpOffer = getLegalActions(next, "corp").find(action => action.type === "resolve_choice");
    if (!corpChoice || !corpOffer) throw new Error("Missing Corp setup offer");
    const corpKeep = corpChoice.options.find(option => option.id === "keep");
    if (!corpKeep) throw new Error("Missing Corp keep option");
    const valid: PlayerAction = {
      matchId: next.matchId, side: corpOffer.side, actionId: corpOffer.actionId,
      clientKnownStateVersion: next.stateVersion,
      selectedChoices: { choiceId: corpChoice.choiceId, selectedOptionIds: [corpKeep.id] },
    };
    const before = structuredClone(next);
    const stale = applyAction(next, {
      ...valid,
      selectedChoices: { choiceId: runnerChoice.choiceId, selectedOptionIds: [runnerKeep.id] },
    });
    expect(stale).toMatchObject({ ok: false, error: { code: "ERR_INVALID_CHOICE" } });
    expect(stale.state).toEqual(before);
    expect(next).toEqual(before);

    const accepted = applyAction(next, valid);
    if (!accepted.ok) throw new Error(accepted.error.message);
    expect(accepted.state.setup?.resolved).toEqual({ runner: "keep", corp: "keep" });
    expect(accepted.state.corp.hq).toEqual(before.corp.hq);
    expect(accepted.state.runner.grip).toEqual(before.runner.grip);
    expect(accepted.state.stateVersion).toBe(before.stateVersion + 1);
    expect(next).toEqual(before);
  });

  it("rejects missing, wrong-side and stale choices with existing messages", () => {
    expect(
      validateChoiceAction(
        undefined,
        resolveChoiceAction(),
        playerChoiceAction(),
      ),
    ).toBe("Es ist keine Choice offen.");
    expect(
      validateChoiceAction(
        testChoice({ side: "corp" }),
        resolveChoiceAction(),
        playerChoiceAction(),
      ),
    ).toBe("Diese Choice gehoert der anderen Seite.");
    expect(
      validateChoiceAction(
        testChoice({ stateVersion: 2 }),
        resolveChoiceAction(),
        playerChoiceAction(),
      ),
    ).toBe("Diese Choice gehoert zu einem anderen Spielzustand.");
  });

  it("rejects non-choice actions while a choice is open", () => {
    expect(
      validateChoiceAction(
        testChoice(),
        { ...resolveChoiceAction(), type: "gain_credit" },
        playerChoiceAction(),
      ),
    ).toBe("Solange eine Choice offen ist, sind keine anderen Aktionen legal.");
  });

  it("rejects wrong choiceId, invalid option, unselectable option and duplicates", () => {
    expect(
      validateChoiceAction(
        testChoice(),
        resolveChoiceAction(),
        playerChoiceAction({ choiceId: "other", selectedOptionIds: ["ok"] }),
      ),
    ).toBe("Die ChoiceId ist ungueltig.");
    expect(
      validateChoiceAction(
        testChoice(),
        resolveChoiceAction(),
        playerChoiceAction({
          choiceId: "choice_1",
          selectedOptionIds: ["bad"],
        }),
      ),
    ).toBe("Eine gewaehlte Option ist nicht legal.");
    expect(
      validateChoiceAction(
        testChoice(),
        resolveChoiceAction(),
        playerChoiceAction({
          choiceId: "choice_1",
          selectedOptionIds: ["blocked"],
        }),
      ),
    ).toBe("Eine gewaehlte Option ist fuer diesen Effekt nicht auswaehlbar.");
    expect(
      validateChoiceAction(
        testChoice({ maxSelections: 2 }),
        resolveChoiceAction(),
        playerChoiceAction({
          choiceId: "choice_1",
          selectedOptionIds: ["ok", "ok"],
        }),
      ),
    ).toBe("Eine Option wurde doppelt gewaehlt.");
  });

  it("rejects malformed selectedChoices instead of filtering invalid values", () => {
    for (const selectedChoices of [
      { choiceId: "choice_1", selectedOptionIds: ["ok", 1] },
      { choiceId: "choice_1", selectedOptionIds: "ok" },
      { choiceId: "choice_1", selectedOptionIds: null },
      { choiceId: "choice_1", options: [null] },
      {
        choiceId: "choice_1",
        selectedOptionIds: ["ok"],
        optionIds: [1],
      },
    ]) {
      expect(
        validateChoiceAction(
          testChoice({ minSelections: 0, maxSelections: 2 }),
          resolveChoiceAction(),
          playerChoiceAction(selectedChoices),
        ),
      ).toBe("Die gewaehlten Optionen sind ungueltig.");
    }
  });

  it("preserves legacy selectedChoices array aliases", () => {
    for (const key of [
      "selectedOptionIds",
      "optionIds",
      "options",
      "selectedOptions",
    ] as const) {
      expect(
        validateChoiceAction(
          testChoice(),
          resolveChoiceAction(),
          playerChoiceAction({ choiceId: "choice_1", [key]: ["ok"] }),
        ),
      ).toBeUndefined();
    }
  });
});

function testChoice(overrides: Partial<ChoiceRequest> = {}): ChoiceRequest {
  return {
    choiceId: "choice_1",
    side: "runner",
    source: "setup.mulligan",
    kind: "select_option",
    prompt: "Test Choice",
    options: [
      { id: "ok", label: "OK" },
      { id: "blocked", label: "Blocked", selectable: false },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: 1,
    visibility: "public",
    ...overrides,
  };
}

function resolveChoiceAction(): LegalAction {
  return {
    actionId: "resolve_choice_choice_1",
    side: "runner",
    type: "resolve_choice",
    label: "Choice beantworten",
    source: "game_rule",
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
  };
}

function playerChoiceAction(
  selectedChoices: Record<string, unknown> = {
    choiceId: "choice_1",
    selectedOptionIds: ["ok"],
  },
): PlayerAction {
  return {
    matchId: "match",
    side: "runner",
    actionId: "resolve_choice_choice_1",
    clientKnownStateVersion: 1,
    selectedChoices,
  };
}
