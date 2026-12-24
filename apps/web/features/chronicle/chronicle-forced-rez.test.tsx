import { markupText } from "../../test-utils/markup";
import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { coalesceForcedRezTargetPresentationEvents } from "./model/forced-rez-presentation";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  298: {
    title: "Forged Activation Orders",
    localizations: {
      de: { title: "Gefälschte Startbefehle", rulesText: "" },
      fr: { title: "Faux ordres d’activation", rulesText: "" },
    },
  },
};

describe("Forged Activation Orders chronicle", () => {
  it.each(["rez_ice", "trash_ice"])(
    "combines the real card play and target while retaining the %s decision",
    (decision) => {
      let state = toRunnerTurn(
        createGameAfterSetup({
          seed: `chronicle-forged-${decision}`,
          runnerDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.runner,
            cards: [
              { id: 298, quantity: 1 },
              ...MECHANIC_SMOKE_DECKS.globalModifiers.runner.cards,
            ],
          },
          corpDeck: {
            ...MECHANIC_SMOKE_DECKS.globalModifiers.corp,
            cards: [
              { id: 589, quantity: 1 },
              ...MECHANIC_SMOKE_DECKS.globalModifiers.corp.cards,
            ],
          },
        }),
      );
      const targetId = putCorpIceOnServer(state, "rd", 589);
      const cardId = moveRunnerCardToGrip(state, 298);
      state.corp.credits = 10;
      const start = state.eventLog.length;
      state = apply(
        state,
        "runner",
        (action) => action.type === "play_event" && action.source === cardId,
      );
      state = applyChoice(state, "runner", "ice_1");
      state = applyChoice(state, "corp", decision);
      expect(state.corp.archives.includes(targetId)).toBe(decision === "trash_ice");
      expect(state.corp.servers.find(s => s.id === "rd")!.ice.includes(targetId)).toBe(decision === "rez_ice");
      if (decision === "rez_ice") expect(state.cardInstances[targetId]!.rezzed).toBe(true);

      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(start);
        const binding = (e: PublicGameEvent) => ({
          id: e.eventId,
          stateVersionBefore: e.stateVersionBefore,
          stateVersionAfter: e.stateVersionAfter,
          target: e.publicPayload.targetIcePositionLabel,
          decision: e.publicPayload.corpDecision,
        });
        const before = events.map(binding);
        const presented = coalesceForcedRezTargetPresentationEvents(events);
        expect(presented).toHaveLength(2);
        expect(presented.reduce((sum, event) => sum + Number(event.publicPayload.actionCostClicks ?? 0), 0)).toBe(1);
        expect(presented[0]?.publicPayload).toMatchObject({
          actionType: "play_event",
          cardDefinitionId: 298,
          actionCostClicks: 1,
          targetIcePositionLabel: "ICE 1 in R&D",
        });
        expect(
          presented[0]?.publicPayload.targetCardDefinitionId,
        ).toBeUndefined();
        expect(presented[1]?.publicPayload.corpDecision).toBe(decision);
        expect(events.map(binding)).toEqual(before);
        expect(JSON.stringify(presented[0])).not.toContain(targetId);
        for (const locale of ["de", "en", "fr"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const visible = markupText(html);
          expect(visible).toContain("Forged Activation Orders");
          expect(visible).toContain("ICE 1 in R&D");
          if (decision === "trash_ice")
            expect(html).not.toContain("Simple Barrier ICE");
        }
      }
    },
  );

  it.each([
    ["de", "fr", "Faux ordres d’activation"],
    ["en", "de", "Gefälschte Startbefehle"],
    ["fr", "en", "Forged Activation Orders"],
  ] as const)(
    "renders one AI entry in %s with the %s card name",
    (locale, cardLanguage, title) => {
      const events = pair();
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events}
            side="corp"
            cardDetailsById={{}}
            cardPresentationsById={presentations}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={cardLanguage}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
      expect(html).toContain("ICE 4 in Remote 1");
      expect(html).toContain("chronicleCardName");
      expect(html).toContain(title);
      expect(html).toContain('class="turnActionBadge ');
    },
  );

  it("keeps unfinished plays, isolated choices and nonconsecutive events", () => {
    const [play, target] = pair();
    expect(coalesceForcedRezTargetPresentationEvents([play!])).toEqual([play]);
    expect(coalesceForcedRezTargetPresentationEvents([target!])).toEqual([
      target,
    ]);
    const separated = [play!, { ...target!, eventId: 13 }];
    expect(coalesceForcedRezTargetPresentationEvents(separated)).toEqual(
      separated,
    );
    const sideEffect = [
      play!,
      {
        ...target!,
        publicPayload: {
          ...target!.publicPayload,
          creditChanges: [{ side: "runner" as const, before: 5, after: 4 }],
        },
      },
    ];
    expect(coalesceForcedRezTargetPresentationEvents(sideEffect)).toEqual(
      sideEffect,
    );
  });
});

function pair(): PublicGameEvent[] {
  return [
    event(11, "play_event", {
      cardDefinitionId: 298,
      title: "Forged Activation Orders",
      sourceDefinitionId: 298,
      actionCostClicks: 1,
      turnActionOrdinalStart: 1,
      turnActionOrdinalEnd: 1,
      aiExplanation: "Choose an unrezzed ICE.",
    }),
    event(12, "resolve_choice", {
      targetServerLabel: "Remote 1",
      targetIcePositionLabel: "ICE 4 in Remote 1",
      targetVisibility: "installed_ice_position",
      aiExplanation: "Choose the fourth ICE.",
    }),
  ];
}

function event(
  eventId: number,
  actionType: string,
  payload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId,
    stateVersionAfter: eventId + 1,
    publicPayload: {
      actor: "runner",
      actionType,
      abilityId: "force_rez_or_trash_ice",
      ...payload,
    },
  };
}
