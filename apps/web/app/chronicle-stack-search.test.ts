import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent } from "@netgrid/shared";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };
const cards = {
  311: { title: "Mantis, Fixer-at-Large", type: "event" },
  326: { title: "Temple Microcode Outlet", type: "event" },
  251: { title: "Krash", type: "program" },
};

function event(
  actionType: string,
  payload: PublicGameEvent["publicPayload"],
): PublicGameEvent {
  return {
    eventId: 50,
    type: actionType,
    stateVersionBefore: 48,
    stateVersionAfter: 49,
    stateHashAfter: "fnv1a:stack-search",
    publicPayload: {
      actor: "runner",
      actionType,
      hiddenZoneBarrier: true,
      hiddenZoneAction: "p3_37_search_stack_to_grip",
      searchedZone: "runner_stack",
      redactedKind: "hidden_zone",
      aiReasonCode: "plan_first.runner.rig_and_coverage",
      ...payload,
    },
  };
}

describe.each([
  ["de", "Die Runner-KI: {card} gespielt; Stack-Suche begonnen."],
  ["en", "The Runner AI: played {card}; opened a stack search."],
  ["fr", "L'IA Runner : {card} joué ; recherche dans la pile commencée."],
] as const)("stack search chronicle in %s", (locale, playedTitle) => {
  const translate = createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
  const context = { translate, cardPresentationsById: cards };

  it.each([311, 326] as const)(
    "names played card %s while its stack search is still open",
    (sourceDefinitionId) => {
      const title = cards[sourceDefinitionId].title;
      const played = event("play_event", {
        sourceDefinitionId,
        cardDefinitionId: sourceDefinitionId,
        title,
        shufflePerformed: false,
        actionCostClicks: 1,
        turnActionOrdinalStart: 3,
        turnActionOrdinalEnd: 3,
      });
      const before = structuredClone(played);
      const item = formatChronicleEvent(played, "corp", context);

      expect(item).toMatchObject({
        title: playedTitle.replace("{card}", title),
        category: "card",
        visibility: "public",
        cardDefinitionId: sourceDefinitionId,
        cardTitle: title,
        actionUse: { label: "3" },
      });
      expect(item.description).toBeUndefined();
      expect(item.title).not.toMatch(/unbekannt|unknown|inconnu|Krash/);
      expect(played).toEqual(before);
    },
  );

  it("reports only the public count and shuffle after Mantis resolves", () => {
    const resolved = event("resolve_choice", {
      sourceDefinitionId: 311,
      selectedCount: 1,
      movedCardCount: 1,
      searchDestination: "runner_grip",
      shufflePerformed: true,
      shuffled: true,
    });
    const item = formatChronicleEvent(resolved, "corp", context);

    expect(item.title).toBe(
      translate("details.privateStackToHand", {
        subject: translate("actor.runnerAi"),
        count: 1,
      }),
    );
    expect(item.description).toBe(translate("details.stackShuffled"));
    expect(item.visibility).toBe("redacted");
    expect(item.cardDefinitionId).toBeUndefined();
    expect(item.cardTitle).toBeUndefined();
    expect(item.cardDetailLines).toEqual([]);
    expect(JSON.stringify(item)).not.toMatch(/Krash|unbekannt|unknown|inconnu/);
  });

  it("names Temple's selected program only after the public reveal", () => {
    const resolved = event("resolve_choice", {
      sourceDefinitionId: 326,
      selectedCount: 1,
      movedCardCount: 1,
      searchDestination: "runner_grip",
      publicRevealKind: "reveal",
      publicRevealDefinitionId: 251,
      cardDefinitionId: 251,
      shufflePerformed: true,
      shuffled: true,
    });
    const item = formatChronicleEvent(resolved, "corp", context);

    expect(item.title).toContain("Temple Microcode Outlet");
    expect(item.title).toContain("Krash");
    expect(item.description).toBe(translate("details.stackShuffled"));
    expect(item).toMatchObject({
      visibility: "public",
      cardDefinitionId: 251,
      cardTitle: "Krash",
    });
  });
});
