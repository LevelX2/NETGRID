import { describe, expect, it } from "vitest";
import type { PlayerView } from "@netgrid/shared";
import { createTranslator } from "use-intl/core";

import {
  cardChoiceHeapPositionBadge,
  cardChoiceHeapPositionHint,
  cardChoiceOrderBadge,
  cardChoiceReadonlyPositionBadge,
  cardChoiceReadonlyPositionHint,
} from "../features/actions/card-choice-order-badge";
import {
  cardChoiceCounterLabel,
  cardChoiceQuestion,
  cardChoiceSubmitLabel,
  cardChoiceTitle,
} from "../features/actions/CardChoicePanel";
import { choicePromptPresentationLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

type VisibleChoice = NonNullable<PlayerView["pendingChoice"]>;
const orderT = createTranslator({
  locale: "de",
  messages: de,
  namespace: "Actions.cardChoice",
});

function orderedChoice(source: string): VisibleChoice {
  return {
    choiceId: "choice_1",
    side: "runner",
    source,
    prompt: "Stack-Spitze waehlen und anordnen",
    kind: "select_cards",
    options: [
      { id: "card_a", label: "A", value: "a" },
      { id: "card_b", label: "B", value: "b" },
      { id: "card_c", label: "C", value: "c" },
    ],
    minSelections: 3,
    maxSelections: 3,
    stateVersion: 1,
    visibility: "hidden_info_barrier",
  };
}

describe("cardChoiceOrderBadge", () => {
  it("numbers the Runner top-stack take-and-arrange choice from the grip card onward", () => {
    const choice = orderedChoice(
      "p3_37.runner_stack_top5_choose_one_arrange_rest:source:1",
    );

    expect(cardChoiceOrderBadge(choice, 0, orderT)).toEqual({
      label: "1",
      ariaLabel: "Auswahlposition 1: auf die Hand nehmen",
    });
    expect(cardChoiceOrderBadge(choice, 1, orderT)).toEqual({
      label: "2",
      ariaLabel: "Auswahlposition 2",
    });
  });

  it("keeps non-special ordered choices as plain numeric positions", () => {
    const choice = orderedChoice("v1922.corp_rd_arrange_top5:source:1");

    expect(cardChoiceOrderBadge(choice, 0, orderT)).toEqual({
      label: "1",
      ariaLabel: "Auswahlposition 1",
    });
  });

  it.each([
    ["de", de, "1 · Ziehen", "3 · Unten"],
    ["en", en, "1 · Draw", "3 · Bottom"],
    ["fr", fr, "1 · Pioche", "3 · Dessous"],
  ] as const)(
    "marks the next draw and the bottom of the reordered prefix in %s",
    (locale, messages, first, last) => {
      const t = createTranslator({
        locale,
        messages,
        namespace: "Actions.cardChoice",
      });
      const choice = {
        ...orderedChoice("generic_deck_effect"),
        deckTopOrderPresentation: { deck: "rd" as const, drawCount: 1 },
      };
      expect(cardChoiceOrderBadge(choice, 0, t).label).toBe(first);
      expect(cardChoiceOrderBadge(choice, 2, t).label).toBe(last);
      expect(
        cardChoiceOrderBadge(
          {
            ...choice,
            deckTopOrderPresentation: { deck: "stack", drawCount: 0 },
          },
          0,
          orderT,
        ).label,
      ).toBe("1 · Oben");
    },
  );
});

describe("read-only R&D position labels", () => {
  const choice: VisibleChoice = {
    ...orderedChoice("p3_33.private_look:successful_run:protocol_files:rd:2"),
    options: [
      { id: "card_a", label: "A", value: "a", selectable: false },
      { id: "card_b", label: "B", value: "b", selectable: false },
      { id: "card_c", label: "C", value: "c", selectable: false },
      { id: "card_d", label: "D", value: "d", selectable: false },
      { id: "card_e", label: "E", value: "e", selectable: false },
      { id: "done", label: "Fertig", value: "done" },
    ],
  };

  it("marks the R&D top, intermediate positions, and the bottom of the viewed cards", () => {
    expect(cardChoiceReadonlyPositionBadge(choice, "card_a")).toEqual({
      label: "1 · F&E-Spitze",
      ariaLabel: "Position 1: oberste Karte von F&E",
    });
    expect(cardChoiceReadonlyPositionBadge(choice, "card_c")).toEqual({
      label: "3",
      ariaLabel: "Position 3 von 5 in F&E",
    });
    expect(cardChoiceReadonlyPositionBadge(choice, "card_e")).toEqual({
      label: "5 · Unterste",
      ariaLabel: "Position 5: unterste der 5 angesehenen F&E-Karten",
    });
    expect(cardChoiceReadonlyPositionBadge(choice, "done")).toBeNull();
  });

  it("explains the same order and leaves single-card looks unmarked", () => {
    expect(cardChoiceReadonlyPositionHint(choice)).toBe(
      "Die Nummerierung folgt der F&E-Reihenfolge: 1 ist die F&E-Spitze; 5 ist die unterste der 5 angesehenen Karten.",
    );
    const singleCardChoice: VisibleChoice = {
      ...choice,
      options: [choice.options[0]!, choice.options.at(-1)!],
    };
    expect(
      cardChoiceReadonlyPositionBadge(singleCardChoice, "card_a"),
    ).toBeNull();
    expect(cardChoiceReadonlyPositionHint(singleCardChoice)).toBeNull();
  });
});

describe("Heap positions", () => {
  const choice: VisibleChoice = {
    ...orderedChoice("p3_37.search_trash_to_grip:source:definition:program:1"),
    cardSearchPresentation: {
      sourceZone: "heap",
      selectableFilter: "program",
      reveal: "hidden",
      destination: "grip",
      shuffleAfter: false,
      showNonMatchingCards: true,
    },
  };

  it("marks the source-order bottom and the Junkyard BBS-relevant top", () => {
    expect(cardChoiceHeapPositionBadge(choice, "card_a")).toEqual({
      label: "1 · Ablageboden",
      ariaLabel: "Position 1: unterste Karte der Ablage",
    });
    expect(cardChoiceHeapPositionBadge(choice, "card_b")).toEqual({
      label: "2",
      ariaLabel: "Position 2 von 3 in der Ablage",
    });
    expect(cardChoiceHeapPositionBadge(choice, "card_c")).toEqual({
      label: "3 · Ablagespitze",
      ariaLabel: "Position 3: oberste Karte der Ablage",
    });
  });

  it("explains the source order and keeps single-card searches explicit", () => {
    expect(cardChoiceHeapPositionHint(choice)).toBe(
      "Die Reihenfolge folgt der Ablage: 1 ist der Ablageboden; 3 ist die Ablagespitze und kann mit Junkyard BBS auf die Hand genommen werden.",
    );
    const singleCardChoice: VisibleChoice = {
      ...choice,
      options: [choice.options[0]!],
    };
    expect(cardChoiceHeapPositionHint(singleCardChoice)).toBe(
      "Die markierte Karte ist die Ablagespitze und kann mit Junkyard BBS auf die Hand genommen werden.",
    );
  });
});

describe("cardChoiceCounterLabel", () => {
  const translate = createTranslator({
    locale: "de",
    messages: de,
    namespace: "Actions.cardChoice",
  });

  it.each([
    [2, 2, "2 Karten auswählen"],
    [1, 1, "1 Karte auswählen"],
    [0, 3, "Bis zu 3 Karten auswählen"],
    [1, 3, "1 bis 3 Karten auswählen"],
  ] as const)(
    "shows the selection range %i–%i in the dialog",
    (min, max, label) => {
      expect(
        cardChoiceCounterLabel(
          orderedChoice("search_stack"),
          min,
          max,
          translate,
        ),
      ).toBe(label);
    },
  );
});

describe("draw replacement confirmation", () => {
  it.each([
    ["de", de, "Keeper unter F&E legen", "Unter F&E legen"],
    ["en", en, "Put Keeper on the bottom of R&D", "Put on the bottom of R&D"],
    ["fr", fr, "Placer Keeper sous R&D", "Placer sous R&D"],
  ] as const)(
    "names the selected card and its destination in %s",
    (locale, messages, question, submit) => {
      const translate = createTranslator({
        locale,
        messages,
        namespace: "Actions.cardChoice",
      });
      const choice: VisibleChoice = {
        ...orderedChoice(
          "card_implementation.strategic_planning_group_draw:source:1",
        ),
        presentationKey: "corp_draw_extra_then_bottom_one",
        minSelections: 1,
        maxSelections: 1,
        options: [{ id: "bottom_keeper", label: "Keeper", value: "keeper" }],
      };
      expect(
        cardChoiceQuestion(choice, [choice.options[0]!], translate),
      ).toContain(question);
      expect(cardChoiceQuestion(choice, [], translate)).not.toContain("Keeper");
      expect(cardChoiceQuestion(choice, [], translate)).toContain(
        locale === "de" ? "F&E" : "R&D",
      );
      expect(cardChoiceSubmitLabel(choice, 1, translate)).toBe(submit);
    },
  );

  it("asks for the source before a Sneak Preview search, not for a card", () => {
    const choice: VisibleChoice = {
      ...orderedChoice(
        "p3_38.stack_or_trash_program_install_source:source:322:7",
      ),
      // The Engine already describes the search that follows.
      stackSearchResolution: {
        reveal: "hidden",
        destination: "install_program",
        shuffleAfter: true,
      },
      options: [
        { id: "stack", label: "Stack", value: "stack" },
        { id: "heap", label: "Heap", value: "heap" },
      ],
      minSelections: 1,
      maxSelections: 1,
    };
    expect(cardChoiceTitle(choice, orderT)).toBe(
      de.Actions.cardChoice.title.chooseSource,
    );
    expect(cardChoiceQuestion(choice, [], orderT)).toBe(
      de.Actions.cardChoice.question.noSource,
    );
  });

  it("names the MU decision before an interrupted installation", () => {
    for (const source of [
      "runner.program_free_memory:target:source:7",
      "runner.program_install_memory:nonsearch:target:0:choice:trace%3A3",
    ])
      expect(
        choicePromptPresentationLabel(orderedChoice(source), "de"),
      ).toContain("MU freimachen");
  });
});
