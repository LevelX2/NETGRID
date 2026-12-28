import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  encounterIce,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { beforeAll, expect, it } from "vitest";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const outcomes = new Map<number, { broken: GameState; ended: GameState }>();

function apply(state: GameState, predicate: (a: LegalAction) => boolean) {
  const action = getLegalActions(state, "runner").find(predicate);
  if (!action) throw Error("Missing native runner action");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

beforeAll(() => {
  for (let attempt = 0; attempt < 80 && outcomes.size < 6; attempt++) {
    let state = toRunnerTurn(
      createGameAfterSetup({
        seed: `blink-chronicle-${attempt}`,
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            { id: 219, quantity: 1 },
          ],
        },
        corpDeck: {
          ...DEMO_DECKS.demo_corp_001,
          cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 635, quantity: 1 }],
        },
      }),
    );
    state.runner.credits = 40;
    state.corp.credits = 40;
    const blink = moveRunnerCardToGrip(state, 219);
    state = apply(
      state,
      (a) => a.type === "install_card" && a.source === blink,
    );
    putCorpIceOnServer(state, "rd", 635);
    state = encounterIce(state, "rd", 635);
    const before = state;
    const broken = apply(
      state,
      (a) => a.type === "break_subroutine" && a.payload?.subroutineIndex === 0,
    );
    const payload = broken.eventLog.at(-1)!.publicPayload;
    const roll = payload.randomBreakOutcomeRoll;
    if (typeof roll !== "number") throw Error("Native die outcome missing");
    expect(payload.randomBreakOutcomeSuccess).toBe(roll >= 4);
    expect(broken.run!.brokenSubroutineIndexes.includes(0)).toBe(roll >= 4);
    expect(broken.runner.grip.length).toBe(
      before.runner.grip.length - (roll >= 4 ? 0 : roll),
    );
    const ended = apply(broken, (a) => a.type === "continue_run");
    expect(ended.run).toBeUndefined();
    expect(ended.eventLog.at(-1)!.publicPayload.resolvedEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "resolve_subroutine",
          subroutineIndex: roll >= 4 ? 1 : 0,
          endedRun: true,
        }),
      ]),
    );
    const replay = replayEvents(
      before,
      ended.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(ended));
    outcomes.set(roll, { broken, ended });
  }
  expect([...outcomes.keys()].sort()).toEqual([1, 2, 3, 4, 5, 6]);
}, 60_000);

it.each(["de", "en", "fr"] as const)(
  "renders the actual Blink roll, break result and damage in simple mode in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const breaker = presentations[219]!.title;
    const failure = {
      de: "nicht gebrochen",
      en: "failed to break",
      fr: "échec",
    }[locale];
    const success = {
      de: "gebrochen",
      en: "broke subroutine",
      fr: "neutralisée",
    }[locale];
    const damage = {
      de: "Netzwerkschaden",
      en: "net damage",
      fr: "dégâts réseau",
    }[locale];
    for (const [roll, { broken, ended }] of outcomes) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(broken, side).publicEvents.at(-1)!;
        const originalFacts = {
          roll: event.publicPayload.randomBreakOutcomeRoll,
          success: event.publicPayload.randomBreakOutcomeSuccess,
          damage: event.publicPayload.randomBreakOutcomeDamageAmount,
          subroutineIndex: event.publicPayload.subroutineIndex,
        };
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
          omitTurnActorPrefix: true,
          turnSide: "runner",
        });
        expect({
          roll: event.publicPayload.randomBreakOutcomeRoll,
          success: event.publicPayload.randomBreakOutcomeSuccess,
          damage: event.publicPayload.randomBreakOutcomeDamageAmount,
          subroutineIndex: event.publicPayload.subroutineIndex,
        }).toEqual(originalFacts);
        expect(item.title).toContain(breaker);
        expect(item.title).toContain("Bastion");
        expect(item.title).toContain(String(roll));
        expect(item.title.toLocaleLowerCase()).toContain(
          roll >= 4 ? success : failure,
        );
        if (roll < 4) {
          expect(item.title).toContain(`${roll} ${damage}`);
          expect(item.importance).toBe("critical");
        } else {
          expect(item.title.toLocaleLowerCase()).not.toContain(failure);
          expect(item.title).not.toContain(damage);
        }
        const standard = formatChronicleEvent(event, side);
        expect(standard.title).toContain(`Wurf ${roll}`);
        if (roll < 4) {
          expect(standard.title).toContain("nicht gebrochen");
          expect(standard.title).toContain(`${roll} Netzwerkschaden`);
        }
        const events = getPlayerView(ended, side).publicEvents.filter(
          (e) => e.stateVersionAfter >= event.stateVersionAfter,
        );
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
        const rendered = markupText(html);
        expect(rendered).toContain(breaker);
        expect(rendered).toContain("Bastion");
        expect(rendered).toContain(String(roll));
        expect(rendered.toLocaleLowerCase()).toContain(
          roll >= 4 ? success : failure,
        );
        if (roll >= 4)
          expect(rendered.toLocaleLowerCase()).not.toContain(failure);
        const ending = withChroniclePresentationForTest(events.at(-1)!, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
        expect(ending).toHaveLength(1);
        expect(rendered).toContain(ending[0]!.title);
        if (roll < 4) expect(rendered).toContain(`${roll} ${damage}`);
        expect(rendered).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
    }
  },
);

it.each([
  "randomBreakOutcomeKind",
  "randomBreakOutcomeRoll",
  "randomBreakOutcomeSuccess",
  "randomBreakOutcomeDamageAmount",
  "subroutineIndex",
  "damageResolved",
  "damageType",
  "damageAmount",
  "cardsTrashed",
])("rejects an incomplete Blink random-break result without %s", (field) => {
  const event = structuredClone(
    getPlayerView(outcomes.get(2)!.broken, "corp").publicEvents.at(-1)!,
  );
  delete event.publicPayload[field];
  expect(() => formatChronicleEvent(event, "corp")).toThrow(
    /chronicle_random_break_/,
  );
  const translate = createTranslator({
    locale: "de",
    messages: de,
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;
  expect(() => formatChronicleEvent(event, "corp", { translate })).toThrow(
    /chronicle_random_break_/,
  );
});
