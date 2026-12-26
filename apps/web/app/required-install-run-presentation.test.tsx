import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  hashState,
  replayEvents,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { actionButtonLabel } from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

const wording = [
  ["de", "Ein Run ist Pflicht", "Pflicht-Run", "Kein zulässiges"],
  [
    "en",
    "A run is required",
    "started the run required",
    "no legal, affordable",
  ],
  [
    "fr",
    "Une exécution est obligatoire",
    "exécution obligatoire",
    "aucun fort légal",
  ],
] as const;
it.each(
  [1178, 1180, 1179].flatMap((cardId) =>
    wording.map((entry) => [...entry, cardId] as const),
  ),
)(
  "shows native fort offers and the real installation/run outcomes in %s to both sides",
  (locale, onInstall, onRun, unavailable, cardId) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const cardPresentationsById = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const cardTitle = cardPresentationsById[cardId]!.title;
    function verify(
      state: GameState,
      stage: string,
      wording: string,
      fort?: string,
    ) {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        const event = events
          .filter((e) => e.publicPayload.requiredInstallRun === stage)
          .at(-1)!;
        expect(event).toBeDefined();
        expect(event.publicPayload.sourceDefinitionId).toBe(cardId);
        if (stage === "start") expect(event.publicPayload.serverId).toBe(state.run?.attackedServerId);
        const title = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById,
        }).title;
        expect(title).toContain(wording);
        expect(title).toContain(cardTitle);
        if (fort) expect(title).toContain(fort);
        if (stage === "start") {
          const label = translate("server." + event.publicPayload.serverId);
          const alternate = formatChronicleEvent(event, side, {
            translate, cardPresentationsById, runGroupServerId: "r7",
          });
          expect(alternate.title).toBe(title);
          expect(title).toContain(label);
          for (const detailMode of ["simple", "medium", "full"] as const) {
            const panel = renderToStaticMarkup(
              <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
                <ChroniclePanel events={[event]} side={side} cardDetailsById={{}}
                  cardPresentationsById={cardPresentationsById} displayMode="text-card"
                  detailMode={detailMode} cardLanguage={locale} onFocusCard={() => {}} />
              </IntlProvider>,
            );
            const text = markupText(panel);
            expect(text.split(label), text).toHaveLength(2);
            expect(text).toContain(translate("group.run", { server: label }));
            expect(text).toContain(cardTitle);
            expect(text.toLowerCase()).toContain(wording.toLowerCase());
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
              cardPresentationsById={cardPresentationsById}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(
          markupText(html).toLocaleLowerCase(locale),
        ).toContain(wording.toLocaleLowerCase(locale));
      }
    }

    let state = createGameAfterSetup({
      seed: "public-required-run",
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: cardId, quantity: 1 },
        ],
      },
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = toRunnerTurnFromCorpMain(state);
    const card = moveRunnerCardCopyToGrip(state, cardId);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === card,
    );
    expect(state.runner.rig.programs).toContain(card);
    expect(state.run).toBeUndefined();
    expect(state.runnerTurnFlags?.requiredInstallRuns?.[0]?.sourceCardId).toBe(card);
    const native = getLegalActions(state, "runner");
    expect(
      native.every(
        (a) =>
          a.type === "start_run" && a.source === card &&
          a.costs.every((cost) => !cost.clicks) &&
          a.payload?.requiredInstallRun === "start",
      ),
    ).toBe(true);
    const offer = buildMatchPlayerOffer(getPlayerView(state, "runner"));
    expect(offer.legalActions.map((a) => a.payload?.serverId).sort()).toEqual([
      "archives",
      "hq",
      "rd",
    ]);
    expect(
      offer.legalActions
        .map((a) => actionButtonLabel(a, cardPresentationsById, locale))
        .some(
          (label) =>
            label.includes(locale === "fr" ? "QG" : "HQ") &&
            /Pflicht-Run|required run|obligatoire/i.test(label),
        ),
    ).toBe(true);
    verify(state, "pending", onInstall);
    const locked = structuredClone(state);
    locked.runnerTurnFlags!.runnerRunLockCreditCost = 9;
    const noRun = apply(
      locked,
      "runner",
      (a) => a.payload?.requiredInstallRun === "unavailable",
    );
    expect(noRun.run).toBeUndefined();
    expect(noRun.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
    expect(noRun.runner.rig.programs).toContain(card);
    verify(noRun, "unavailable", unavailable);
    const alternate = apply(state, "runner", (a) => a.payload?.serverId === "rd" && a.payload?.requiredInstallRun === "start");
    const replay = replayEvents(state, alternate.eventLog.slice(state.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(alternate));
    expect(alternate.run?.attackedServerId).toBe("rd");
    expect(alternate.runner.clicks).toBe(state.runner.clicks);
    expect(alternate.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
    verify(alternate, "start", onRun);
    const selected = offer.legalActions.find(
      (a) => a.payload?.serverId === "hq",
    )!;
    const submitted = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "required-install-run-numbered",
    });
    if (!submitted.ok) throw Error(submitted.error.message);
    const numberedReplay = replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length));
    expect(numberedReplay.ok).toBe(true);
    expect(numberedReplay.actualFinalStateHash).toBe(hashState(submitted.state));
    const clicksBefore = state.runner.clicks;
    state = submitted.state;
    expect(state.run?.attackedServerId).toBe("hq");
    expect(state.runner.clicks).toBe(clicksBefore);
    expect(state.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
    verify(state, "start", onRun, locale === "fr" ? "QG" : "HQ");
  },
);
