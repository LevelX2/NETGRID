import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import {
  loanSetup,
  sellCards,
  mixedDeparture,
} from "../../../../tests/project-lion/loan-fixture";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  applyChoice,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { underworldFixture } from "../../../../tests/cards/underworld-resources/fixture";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const source = "Loan from Chiba";
function installedLoan(credits: number) {
  const initial = toRunnerTurn(
    createGameAfterSetup({
      seed: "p324-loan-end-turn-trash-lose",
      runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
      corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
    }),
  );
  const id = moveRunnerCardToGrip(initial, 380);
  const installed = apply(
    initial,
    "runner",
    (a) => a.type === "install_card" && a.source === id,
  );
  installed.runner.credits = credits;
  const before = apply(
    installed,
    "runner",
    (a) => a.payload?.runnerEndTurnActionsForgone === installed.runner.clicks,
  );
  return { before, id };
}
it("reports an early move to turn end separately from the final pass", () => {
  const { before } = installedLoan(10);
  for (const side of ["runner", "corp"] as const) {
    const event = getPlayerView(before, side).publicEvents.at(-1)!;
    expect(event.publicPayload.runnerEndTurnActionsForgone).toBe(3);
    expect(event.publicPayload.nextTurnSide).toBeUndefined();
    for (const locale of ["de", "en", "fr"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={[event]}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={{ 380: { title: source } }}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(accessibleCreditText(html)).toContain(
        {
          de: "auf 3 Aktionen verzichtet",
          en: "gave up 3 actions",
          fr: "renonce à 3 actions",
        }[locale],
      );
    }
  }
});

function leave(credits: number) {
  const { before, id } = installedLoan(credits);
  const final = apply(
    before,
    "runner",
    (a) =>
      a.type === "end_turn" &&
      a.payload?.cardImplementationLifecycleAction === "end_of_runner_turn" &&
      a.payload.cardId === id,
  );
  return { before, final, id };
}
it.each([9, 10])(
  "shows the amount due and the actual outcome with %i available",
  (credits) => {
    const { before, final, id } = leave(credits);
    const lost = credits < 10;
    expect(final.runner.heap).toContain(id);
    expect(final.runner.credits).toBe(lost ? credits : credits - 10);
    expect(final.winner).toBe(lost ? "corp" : null);
    expect(final.phase).toBe(lost ? "game_over" : "runner_action_phase");
    const replay = replayEvents(
      before,
      final.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(final, side).publicEvents;
      const event = events.at(-1)!;
      expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
        event,
      );
      expect(event.publicPayload.resolvedEffects).toMatchObject([
        {
          kind: "pay_credits_or_lose_game",
          side: "runner",
          sourceDefinitionId: 380,
          amount: 10,
          paidCredits: lost ? 0 : 10,
          gameLost: lost,
          ...(lost ? { winner: "corp" } : {}),
        },
        { kind: "trash_source", sourceDefinitionId: 380 },
      ]);
      expect(publicChronicleCardDefinitionIds(event)).toContain(380);
      const cards = { 380: { title: source } };
      const plain = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, undefined);
      expect(plain).toHaveLength(1);
      expect(plain[0]).toMatchObject({
        title: expect.stringContaining(lost
          ? "Zahlung von 10 Credits nicht möglich. Spiel verloren."
          : "10 Credits bezahlt."),
        cardDefinitionId: 380, category: lost ? "danger" : "economy",
      });
      expect(
        formatChronicleEvent(event, side, { cardPresentationsById: cards })
          .title,
      ).toContain("am Zugende getrasht");
      expect(event.publicPayload.creditChanges ?? []).toEqual(
        lost ? [] : [{ side: "runner", before: credits, after: credits - 10 }],
      );
      for (const locale of ["de", "en", "fr"] as const) {
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        });
        if (side === "corp" && !lost) {
          const cues = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(final, side),
            events: [event],
            translate: t as unknown as ChronicleTranslate,
            contextByEventId: {
              [event.eventId]: {
                cardPresentationsById: cards,
                turnSide: "runner",
              },
            },
          });
          expect(cues).toHaveLength(1);
          expect(cues[0]!.title.startsWith(t("actor.runner"))).toBe(true);
          expect(cues[0]!.title).toBe(
            t("event.endTurnSourceTrashed", {
              subject: t("actor.runner"),
              card: source,
            }),
          );
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                turnContextEvents={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = accessibleCreditText(html);
          const trash = {
            de: `${source} am Zugende getrasht.`,
            en: `Trashed ${source} at the end of the turn.`,
            fr: `A effacé ${source} à la fin du tour.`,
          }[locale];
          const regularEnd = t("event.turnEnded", {
            subject: t("actor.you"),
          }).replace(/^.*?:\s*/u, "");
          expect(text.replace(trash, "").toLowerCase()).not.toContain(
            regularEnd.toLowerCase(),
          );
          expect(text.split(trash)).toHaveLength(2);
          expect(text.match(/10 (?:Credits|crédits)/gi)).toHaveLength(1);
          expect(html).not.toContain('data-credit-amount="0"');
          const outcome = t(
            lost ? "details.leavePlayLost" : "details.leavePlayPaid",
            {
              subject: t("actor.you"),
              source,
              amount: 10,
              paid: lost ? 0 : 10,
            },
          ).replace(/^.*?:\s*/u, "");
          expect(text.split(outcome)).toHaveLength(2);
          expect(text.indexOf(trash)).toBeGreaterThan(text.indexOf(outcome));
        }
      }
    }
  },
);
it("keeps the real end of turn after voluntary repayment", () => {
  const { final } = leave(10);
  const end = apply(
    final,
    "runner",
    (a) =>
      a.type === "end_turn" &&
      a.payload?.cardImplementationLifecycleAction !== "end_of_runner_turn",
  );
  const events = getPlayerView(end, "runner").publicEvents;
  const html = renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <ChroniclePanel
        events={events.slice(-2)}
        turnContextEvents={events}
        side="runner"
        cardDetailsById={{}}
        cardPresentationsById={{ 380: { title: source } }}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage="en"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
  const text = accessibleCreditText(html);
  expect(text.split("Zug beendet.")).toHaveLength(2);
  expect(text.split("10 Credits bezahlt")).toHaveLength(2);
});

it.each([9, 10])(
  "keeps the Runner payment separate when Corp trashes the resource with %i available",
  (credits) => {
    const { before: runner, id } = installedLoan(credits);
    runner.runner.tags = 1;
    const draw = apply(
      runner,
      "runner",
      (a) =>
        a.type === "end_turn" &&
        a.payload?.cardImplementationLifecycleAction !== "end_of_runner_turn",
    );
    const before = apply(draw, "corp", (a) => a.type === "mandatory_draw");
    const final = apply(
      before,
      "corp",
      (a) => a.type === "trash_resource" && a.payload?.cardId === id,
    );
    const replay = replayEvents(
      before,
      final.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    expect(final.corp.credits).toBe(before.corp.credits - 2);
    expect(final.runner.credits).toBe(credits < 10 ? 9 : 0);
    expect(final.winner).toBe(credits < 10 ? "corp" : null);
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(final, side).publicEvents.at(-1)!;
      expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
        event,
      );
      expect(event.publicPayload.actor).toBe("corp");
      for (const locale of ["de", "en", "fr"] as const) {
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
        }) as unknown as ChronicleTranslate;
        const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, { 380: { title: source } }, t, { turnSide: "corp", omitTurnActorPrefix: true });
        const subject = t(side === "runner" ? "actor.you" : "actor.runner");
        expect(effects).toMatchObject([
          {
            actor: "runner",
            title: t(
              credits < 10 ? "details.leavePlayLost" : "details.leavePlayPaid",
              { subject, source, amount: 10, paid: credits < 10 ? 0 : 10 },
            ),
          },
        ]);
        const cards = { 380: { title: source } };
        expect(event.publicPayload.trashCostPaid).toBe(2);
        expect(
          formatChronicleEvent(event, side, { cardPresentationsById: cards })
            .title,
        ).toContain("Loan from Chiba für 2 Credits getrasht");
        const paid = t("details.corpResourceTrashed", {
          subject: t(side === "corp" ? "actor.you" : "actor.corp"),
          card: source,
          amount: 2,
        });
        if (side === "runner") {
          const cues = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(final, side),
            events: [event],
            translate: t,
            contextByEventId: {
              [event.eventId]: {
                cardPresentationsById: cards,
                turnSide: "corp",
              },
            },
          });
          expect(cues[0]?.title).toBe(paid);
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                turnContextEvents={getPlayerView(final, side).publicEvents}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html.match(/data-credit-amount="2"/gu)).toHaveLength(1);
          const text = accessibleCreditText(html);
          const main = paid
            .replace(/^.*?:\s*/u, "")
            .replace(/^trashed /u, "Trashed ");
          expect(text.split(main), text).toHaveLength(2);
          expect(text.split(effects[0]!.title)).toHaveLength(2);
          expect(text.match(/\b2 (?:Credits|crédits)/gi)).toHaveLength(1);
        }
      }
    }
  },
);
it("binds the base payment to the actual reveal of the hidden resource", () => {
  const { state, hidden } = underworldFixture();
  state.runner.tags = 1;
  const before = getPlayerView(state, "corp").legalActions.find(
    (a) => a.type === "trash_resource" && a.payload?.hiddenRunnerResource,
  )!;
  expect(JSON.stringify(before)).not.toContain(hidden);
  expect(JSON.stringify(before)).not.toContain("Sandbox Dig");
  const final = apply(
    state,
    "corp",
    (a) =>
      a.type === "trash_resource" && a.payload?.hiddenRunnerResource === true,
  );
  expect(final.runner.heap).toContain(hidden);
  const replay = replayEvents(
    state,
    final.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(final));
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(final, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      trashCostPaid: 2,
      cardDefinitionId: 54,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 54,
    });
    expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
      event,
    );
    expect(JSON.stringify(event)).not.toContain(hidden);
    expect(publicChronicleCardDefinitionIds(event)).toContain(54);
    const cards = { 54: { title: "Sandbox Dig" } };
    expect(
      formatChronicleEvent(event, side, { cardPresentationsById: cards }).title,
    ).toContain("Sandbox Dig für 2 Credits getrasht");
    // Controlled corruptions must not infer the price from the debit or publish a concealed target.
    for (const [patch, code] of [
      [
        { trashCostPaid: undefined },
        "chronicle_corp_resource_trash_payment_missing",
      ],
      [
        { hiddenRunnerResourceRevealed: false },
        "chronicle_corp_resource_trash_result_missing",
      ],
    ] as const) {
      const invalid = {
        ...event,
        publicPayload: { ...event.publicPayload, ...patch },
      };
      expect(() =>
        formatChronicleEvent(invalid, side, { cardPresentationsById: cards }),
      ).toThrow(code);
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
      }) as unknown as ChronicleTranslate;
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: { 54: { title: "Sandbox Dig" } },
      });
      expect(item.title).toBe(
        translate("details.corpResourceTrashed", {
          subject: translate(side === "corp" ? "actor.you" : "actor.corp"),
          card: "Sandbox Dig",
          amount: 2,
        }),
      );
    }
  }
});
it("rejects a partial payment falsely reporting a settled obligation (controlled corruption)", () => {
  const event = getPlayerView(leave(10).final, "corp").publicEvents.at(-1)!;
  event.publicPayload.resolvedEffects![0]!.paidCredits = 9;
  expect(() =>
    withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "corp", { 380: { title: source } }, undefined),
  ).toThrow("chronicle_leave_play_payment_invalid");
});

it.each([278, 223])(
  "LION-23 renders the sale and the payment outcome after %i",
  (def) => {
    const { s, loan, event } = loanSetup(def);
    const open = apply(
      s,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    const end = sellCards(open, [loan]);
    const lost = def === 278;
    checkSaleChronicle(end, loan, lost, 2);
  },
);
it.each([true, false])(
  "LION-28 renders ordered payment and sale outcomes (immediate loss %s)",
  (lost) => {
    const { opening, ids } = mixedDeparture();
    const held = sellCards(opening, ids);
    let end = applyChoice(held, "runner", lost ? "payment" : "damage");
    if (!lost)
      end = applyChoice(
        end,
        "runner",
        end.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
      );
    checkSaleChronicle(end, ids[1]!, lost, lost ? 3 : 4);
  },
);
function checkSaleChronicle(
  end: ReturnType<typeof sellCards>,
  loan: string,
  lost: boolean,
  count: number,
) {
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(end, side).publicEvents;
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError(e) {
          throw e;
        },
      });
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={events.slice(-count)}
            turnContextEvents={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={{
              380: { title: source },
              1064: { title: "Mateo, Apprentice Incompetent" },
              290: { title: "Arasaka" },
              402: { title: "Agenda" },
              312: { title: "misc.for-sale" },
            }}
            displayMode="text-card"
            detailMode="full"
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = accessibleCreditText(html);
      const outcome = t(
        lost ? "details.leavePlayLost" : "details.leavePlayPaid",
        { subject: t("actor.you"), source, amount: 10, paid: lost ? 0 : 10 },
      ).replace(/^.*?:\s*/u, "");
      expect(text.split(outcome)).toHaveLength(2);
      expect(text).toContain("misc.for-sale");
      expect(text).not.toContain(loan);
    }
  }
}
