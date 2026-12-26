import { markupText, markupElementTexts } from "../../test-utils/markup";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { publicEventIdentity, type PublicGameEvent } from "@netgrid/shared";
import { chronicleDeliveries } from "./model/chronicle-deliveries";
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
import { ChroniclePanel, chronicleContextByEventId } from "./ChroniclePanel";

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
      const initial = state;
      const start = state.eventLog.length;
      state = apply(
        state,
        "runner",
        (action) => action.type === "play_event" && action.source === cardId,
      );
      state = applyChoice(state, "runner", "ice_1");
      state = applyChoice(state, "corp", decision);
      expect(state.corp.archives.includes(targetId)).toBe(
        decision === "trash_ice",
      );
      expect(
        state.corp.servers.find((s) => s.id === "rd")!.ice.includes(targetId),
      ).toBe(decision === "rez_ice");
      if (decision === "rez_ice")
        expect(state.cardInstances[targetId]!.rezzed).toBe(true);

      expect(
        replayEvents(initial, state.eventLog.slice(start)).actualFinalStateHash,
      ).toBe(hashState(state));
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
        expect(
          presented.reduce(
            (sum, event) =>
              sum + Number(event.publicPayload.actionCostClicks ?? 0),
            0,
          ),
        ).toBe(1);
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
          const [play, target] = events;
          for (const detailMode of ["simple", "medium", "full"] as const) {
            for (const deliveries of [
              [play!, structuredClone(play!), target!],
              [play!, target!, structuredClone(target!)],
            ]) {
              const entry = panel(deliveries, locale, side, detailMode);
              expect(entry.match(/class="chronicleEntry /g)).toHaveLength(1);
              expect(entry.match(/class="turnActionBadge /g)).toHaveLength(1);
              expect(markupText(entry)).toContain("ICE 1 in R&D");
              expect(markupText(entry)).toContain("Forged Activation Orders");
              expect(entry).not.toContain(targetId);
            }
          }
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

  it("uses the current snapshot across undo and rejects mixed branches (synthetic)", () => {
    const [opening, old] = pair() as [PublicGameEvent, PublicGameEvent];
    const replacement = {
      ...old,
      historyRevision: 2,
      publicPayload: {
        ...old.publicPayload,
        targetIcePositionLabel: "ICE 1 in R&D",
        targetServerLabel: "R&D",
      },
    };
    const accepted = [opening, replacement];
    expect(markupText(panel([opening, old]))).toContain("ICE 4 in Remote 1");
    const html = panel(accepted);
    expect(markupText(html)).toContain("ICE 1 in R&D");
    expect(html).not.toContain("Remote 1");
    expect(
      publicEventIdentity(
        coalesceForcedRezTargetPresentationEvents(accepted)[0]!,
      ),
    ).toEqual(publicEventIdentity(opening));
    expect(chronicleDeliveries([opening, old], accepted).diagnostic).toEqual({
      code: "outside_history",
      eventId: 12,
      historyRevision: 0,
    });
    for (const mixed of [
      [opening, old, replacement],
      [opening, replacement, old],
    ]) {
      expect(panel(mixed)).toContain(
        'data-chronicle-error="ambiguous_history"',
      );
      expect(panel(mixed)).not.toContain("Remote 1");
    }
  });

  it("preserves compatible server context in either order, even in a separate window (synthetic)", () => {
    const [play, target] = pair() as [PublicGameEvent, PublicGameEvent];
    const enriched = {
      ...play,
      historyRevision: 0,
      publicPayload: {
        ...Object.fromEntries(Object.entries(play.publicPayload).reverse()),
        chronicleTurnSide: "runner",
        chronicleTurnNumber: 8,
      },
    };
    for (const [a, b] of [
      [play, enriched],
      [enriched, play],
    ] as const) {
      const deliveries = [a, target, b];
      expect(chronicleDeliveries(deliveries)).toEqual({
        events: [enriched, target],
        context: [enriched, target],
      });
      expect(chronicleDeliveries([a], [b, target])).toEqual({
        events: [enriched],
        context: [enriched, target],
      });
      expect(panel(deliveries)).toEqual(panel([enriched, target]));
    }
    const otherTurn = {
      ...enriched,
      publicPayload: { ...enriched.publicPayload, chronicleTurnNumber: 7 },
    };
    expect(chronicleDeliveries([enriched, otherTurn]).diagnostic?.code).toBe(
      "conflicting_delivery",
    );
  });

  it("keeps an isolated target in its delivered turn even when the context folds it", () => {
    const [opening, target] = pair() as [PublicGameEvent, PublicGameEvent];
    target.publicPayload.chronicleTurnSide = "runner";
    target.publicPayload.chronicleTurnNumber = 8;
    for (const side of ["runner", "corp"] as const)
      for (const locale of ["de", "en", "fr"] as const) {
        const html = panel([target], locale, side, "simple", [opening, target]);
        expect(html).toEqual(panel([target], locale, side));
        expect(html).not.toContain('class="turnActionBadge ');
        if (locale === "en") expect(html).toContain("Collapse Turn 8 - Runner");
      }
  });

  it("counts a subsequent action after a folded play and target", () => {
    const [opening, target] = pair() as [PublicGameEvent, PublicGameEvent];
    const credit = event(13, "gain_credit", { actionCostClicks: 1 });
    delete credit.publicPayload.abilityId;
    const html = panel([opening, target, credit]);
    expect(
      markupElementTexts(html, "span", {
        name: "class",
        value: "turnActionBadge side-runner",
      }).map((l) => l[0]),
    ).toEqual(["2", "1"]);
  });

  it("uses the only delivered turn context before folding a target (synthetic)", () => {
    const [opening, target] = pair() as [PublicGameEvent, PublicGameEvent];
    const enriched = {
      ...target,
      publicPayload: {
        ...target.publicPayload,
        chronicleTurnSide: "runner",
        chronicleTurnNumber: 8,
      },
    };
    for (const events of [
      [opening, target, enriched],
      [opening, enriched, target],
    ]) {
      const html = panel(events);
      expect(html).toContain("Collapse Turn 8 - Runner");
      expect(markupText(html)).toContain("ICE 4 in Remote 1");
    }
    expect(opening.publicPayload).not.toHaveProperty("chronicleTurnNumber");
  });

  it("uses the only delivered turn context for both contiguous credits (synthetic)", () => {
    const credit = event(11, "gain_credit", { actionCostClicks: 1 });
    const enriched = {
      ...credit,
      publicPayload: {
        ...credit.publicPayload,
        chronicleTurnSide: "runner",
        chronicleTurnNumber: 8,
      },
    };
    const next = event(12, "gain_credit", { actionCostClicks: 1 });
    const html = panel([credit, enriched, next]);
    expect(html.match(/Collapse Turn [^"]+/g)).toEqual([
      "Collapse Turn 8 - Runner",
    ]);
    expect(html.match(/class="chronicleEntry /g)).toHaveLength(2);
  });

  it("does not extend a turn backwards over a gap or a turn boundary (synthetic)", () => {
    const anchor = event(13, "gain_credit", {
      chronicleTurnSide: "runner",
      chronicleTurnNumber: 8,
    });
    const credit = event(11, "gain_credit", {});
    const end = event(12, "end_turn", {
      nextTurnSide: "runner",
      actor: "corp",
    });
    for (const window of [
      [credit, anchor],
      [credit, end, anchor],
    ]) {
      const turns = chronicleContextByEventId(window, {});
      expect(turns[credit.eventId]?.turnNumber).toBeNull();
      expect(turns[anchor.eventId]?.turnNumber).toBe(8);
    }
    const partial = chronicleContextByEventId(
      [end, event(13, "gain_credit", {})],
      {},
    );
    expect(partial[13]).toMatchObject({ turnSide: "runner", turnNumber: null });
    const closed = event(12, "end_turn", {
      nextTurnSide: "runner",
      actor: "corp",
      chronicleTurnSide: "corp",
      chronicleTurnNumber: 7,
    });
    const turns = chronicleContextByEventId(
      [credit, closed, event(13, "gain_credit", {})],
      {},
    );
    expect(turns[11]).toMatchObject({ turnSide: "corp", turnNumber: 7 });
    expect(turns[13]).toMatchObject({ turnSide: "runner", turnNumber: 8 });
  });

  it("rejects contradictory receipts before merging, without printing their payload (synthetic)", () => {
    const [play, target] = pair() as [PublicGameEvent, PublicGameEvent];
    const conflict = {
      ...target,
      publicPayload: {
        ...target.publicPayload,
        targetIcePositionLabel: "PRIVATE_SENTINEL",
      },
    };
    for (const locale of ["de", "en", "fr"] as const) {
      for (const side of ["corp", "runner"] as const) {
        for (const html of [
          panel([play, target, conflict], locale, side),
          panel([play, conflict], locale, side, "full", [play, target]),
        ]) {
          expect(html).toContain('role="alert"');
          expect(html).toContain('data-chronicle-error="conflicting_delivery"');
          expect(markupText(html)).toContain(
            messages[locale].Chronicle.panel.historyConflict,
          );
          expect(html).not.toMatch(/PRIVATE_SENTINEL|ICE 4|turnActionBadge/);
        }
      }
    }
    expect(
      chronicleDeliveries([play, { ...play, stateVersionAfter: 500 }])
        .diagnostic?.code,
    ).toBe("conflicting_delivery");
    expect(
      chronicleDeliveries([
        play,
        {
          ...play,
          publicPayload: { ...play.publicPayload, normalCreditsSpent: 2 },
        },
      ]).diagnostic?.code,
    ).toBe("conflicting_delivery");
  });

  it("keeps two real equal actions even with a late redelivery of the first", () => {
    const initial = toRunnerTurn(
      createGameAfterSetup({
        seed: "repeat-credit",
        runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
        corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
      }),
    );
    const first = apply(initial, "runner", (a) => a.type === "gain_credit");
    const second = apply(first, "runner", (a) => a.type === "gain_credit");
    expect(second.runner.credits).toBe(initial.runner.credits + 2);
    expect(
      replayEvents(initial, second.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(second));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(second, side).publicEvents.slice(
        initial.eventLog.length,
      );
      expect(events).toHaveLength(2);
      for (const locale of ["de", "en", "fr"] as const) {
        const html = panel(
          [...events, structuredClone(events[0]!)],
          locale,
          side,
        );
        expect(html.match(/class="chronicleEntry /g)).toHaveLength(2);
        expect(html.match(/class="turnActionBadge /g)).toHaveLength(2);
        expect(html).toEqual(panel(events, locale, side));
      }
    }
  });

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

function panel(
  events: PublicGameEvent[],
  locale: keyof typeof messages = "en",
  side: "runner" | "corp" = "runner",
  detailMode: "simple" | "medium" | "full" = "simple",
  context = events,
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(e) => {
        throw e;
      }}
    >
      <ChroniclePanel
        events={events}
        turnContextEvents={context}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={presentations}
        displayMode="text-card"
        detailMode={detailMode}
        cardLanguage="en"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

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
