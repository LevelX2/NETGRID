import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { beforeAll, describe, expect, it } from "vitest";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  angelGibsonFixture,
  angelGibsonId,
} from "../../../tests/cards/discard-price-hq-inspection/fixture";
import { addRunnerHandCard } from "../../../tests/cards/electronic-interference/fixture";
import {
  choose,
  fixture,
  installOption,
  play,
} from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { chronicleEventProjectionPlan } from "../features/chronicle/model/projection";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const languages = [
  [
    "de",
    de,
    /unvollständig/g,
    /1 (?:Credit )?für die Suche/,
    /für 4\b[^.]*installiert/,
    /Installation ohne zusätzliche Aktion möglich/,
    /gedruckte Kosten: 5/,
    /zeigt ihm 2 HQ-Karten/,
  ],
  [
    "en",
    en,
    /does not contain the full sequence/g,
    /Paid 1\b[^.]*to search/i,
    /installed[^.]*for 4\b/,
    /may install/,
    /printed cost: 5/,
    /shows the Runner 2 HQ cards/,
  ],
  [
    "fr",
    fr,
    /ne contient pas la séquence complète/g,
    /Recherche payée : 1\b/i,
    /Installation[^.]*pour 4\b/,
    /Installation possible/,
    /coût imprimé : 5/,
    /lui montre 2 cartes du QG/,
  ],
] as const;

const sides = ["corp", "runner"] as const;
const publicLimit = 80;

function nextFiller(state: GameState) {
  const request = state.pendingChoice;
  if (request?.source === "discard_phase") {
    return applyChoices(
      state,
      request.side,
      request.options.slice(0, request.minSelections).map((o) => o.id),
    );
  }
  const actions = getLegalActions(state, state.activeSide);
  const action =
    actions.find(
      (a) => a.type === "mandatory_draw" || a.type === "gain_credit",
    ) ?? actions.find((a) => a.type === "end_turn");
  if (!action) throw Error(`No native filler action at ${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `window-fixture-${state.stateVersion}`,
  });
  if (!result.ok) throw Error(result.error.code);
  return result.state;
}

// Advance real Engine actions until the oldest of 80 *public* events is the
// opening, then move exactly one event at a time across the three receipts.
function nativeWindows(initial: GameState, completed: GameState) {
  const initialReceiptIds = getPlayerView(completed, "corp", {
    publicEventLimit: 3,
  }).publicEvents.map((e) => e.eventId);
  let current = completed;
  const windows: Record<Side, PublicGameEvent[][]> = { corp: [], runner: [] };
  // No need to compute twice per filler action. Ask the actual PlayerView
  // only at the independently calculated cutoff, confirming its public IDs.
  const firstCutoff =
    completed.eventLog.length - initialReceiptIds.length + publicLimit;
  for (const firstStep of [0, 1, 2]) {
    const cutoff = firstCutoff + firstStep;
    while (current.eventLog.length < cutoff) current = nextFiller(current);
    expect(current.eventLog).toHaveLength(cutoff);
    for (const side of sides) {
      const events = getPlayerView(current, side, {
        publicEventLimit: publicLimit,
      }).publicEvents;
      expect(events).toHaveLength(publicLimit);
      expect(events[0]?.eventId).toBe(initialReceiptIds[firstStep]);
      expect(
        events
          .filter((e) => initialReceiptIds.includes(e.eventId))
          .map((e) => e.publicPayload.chronicleSequence?.step),
      ).toEqual([0, 1, 2].slice(firstStep));
      windows[side].push(events);
    }
  }
  return { initial, current, windows };
}

function checkNativeReplay({
  initial,
  current,
  windows,
}: ReturnType<typeof nativeWindows>) {
  const replay = replayEvents(
    initial,
    current.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Native replay failed");
  expect(replay.actualFinalStateHash).toBe(hashState(current));
  for (const side of sides)
    expect(
      getPlayerView(replay.state, side, { publicEventLimit: publicLimit })
        .publicEvents,
    ).toEqual(windows[side][2]);
}

function catalogueWindows() {
  const initial = fixture(5);
  const search = play(initial);
  const offered = choose(search, ["card_found"]);
  const completed = choose(offered, [installOption(offered, "found")]);
  expect(initial.runner.credits - search.runner.credits).toBe(1);
  expect(offered.runner.credits - completed.runner.credits).toBe(4);
  return nativeWindows(initial, completed);
}

function angelWindows() {
  const f = angelGibsonFixture({ targetCards: [493, 432] });
  const discard = "thane-for-window";
  addRunnerHandCard(f.before, discard, 1270);
  const opening = apply(
    f.before,
    "runner",
    (a) => a.payload?.runnerDiscardPriceInspectionTarget === discard,
  );
  const choice = getPlayerView(opening, "corp").pendingChoice!;
  const shown = applyChoices(
    opening,
    "corp",
    choice.options.map((o) => o.id),
  );
  return nativeWindows(f.before, applyChoices(shown, "runner", ["done"]));
}

function sequenceReceipts(events: PublicGameEvent[]) {
  return events.filter((event) => event.publicPayload.chronicleSequence);
}

const publicCards = listPublicCardViews();

function forLanguage(
  locale: (typeof languages)[number][0],
  messages: (typeof languages)[number][1],
) {
  const cards = Object.fromEntries(
    publicCards.map((c) => [
      c.cardDefinitionId,
      { ...c, title: c.localizations?.[locale]?.title ?? c.title },
    ]),
  );
  const render = (events: PublicGameEvent[], side: Side) =>
    renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={cards}
          displayMode="text-card"
          detailMode="full"
          cardLanguage={locale}
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    )
      .replace(/<[^>]+>/gu, " ")
      .replace(/&amp;/gu, "&")
      .replace(/\s+/gu, " ");
  return { cards, render };
}

describe("native catalogue receipts at the 80-event boundary", () => {
  let scenario: ReturnType<typeof catalogueWindows>;
  beforeAll(() => {
    scenario = catalogueWindows();
  });
  it("replays the native path through the last 80-event cutoff", () => {
    checkNativeReplay(scenario);
  });
  it.each(languages)(
    "shows only the available facts for %s",
    (locale, messages, incomplete, searchPrice, install, offered) => {
      const { cards, render } = forLanguage(locale, messages);
      for (const side of sides) {
        const [full, suffix, last] = scenario.windows[side];
        const renderCutoff = (events: PublicGameEvent[]) =>
          render(
            locale === "de" && side === "corp"
              ? events
              : sequenceReceipts(events),
            side,
          );
        expect(renderCutoff(full!)).toMatch(searchPrice);
        for (const missing of [suffix!, last!]) {
          const html = renderCutoff(missing);
          expect(html).toContain(cards[351]!.title);
          expect(html).toMatch(install);
          expect(html).not.toMatch(searchPrice);
          expect(html.match(incomplete)).toHaveLength(1);
        }
        // A delivery stopping at the genuine open receipt has no installation.
        const open = suffix!.filter(
          (e) => e.publicPayload.chronicleSequence?.step !== 2,
        );
        const openHtml = render(sequenceReceipts(open), side);
        expect(openHtml).toContain(cards[351]!.title);
        expect(openHtml).toMatch(offered);
        expect(openHtml).not.toMatch(install);
        expect(openHtml).not.toMatch(searchPrice);
        expect(openHtml.match(incomplete)).toHaveLength(1);

        // Drop only the native middle receipt to simulate an interior delivery gap.
        const gap = full!.filter(
          (e) => e.publicPayload.chronicleSequence?.step !== 1,
        );
        const plan = chronicleEventProjectionPlan(gap);
        expect(
          plan.sequences.diagnostics.some((d) => d.code === "step_gap"),
        ).toBe(true);
        expect(plan.suppressedEventIds.size).toBe(0);
        const gapHtml = render(sequenceReceipts(gap), side);
        expect(gapHtml).toMatch(searchPrice);
        expect(gapHtml).toMatch(install);
        expect(gapHtml.match(incomplete)).toHaveLength(1);
      }
    },
  );
});

describe("native Angel Gibson receipts at the 80-event boundary", () => {
  let scenario: ReturnType<typeof angelWindows>;
  beforeAll(() => {
    scenario = angelWindows();
  });
  it("replays the native path through the last 80-event cutoff", () => {
    checkNativeReplay(scenario);
  });
  it.each(languages)(
    "preserves the public card, printed price and outcome for %s",
    (
      locale,
      messages,
      incomplete,
      _search,
      _install,
      _offered,
      paid,
      result,
    ) => {
      const { cards, render } = forLanguage(locale, messages);
      for (const side of sides) {
        for (const [index, events] of scenario.windows[side].entries()) {
          const html = render(
            locale === "de" && side === "corp"
              ? events
              : sequenceReceipts(events),
            side,
          );
          expect(html).toContain(cards[angelGibsonId]!.title);
          expect(html).toContain(cards[1270]!.title);
          expect(html).toMatch(paid);
          expect(html).toMatch(result);
          const review = render(
            events.filter((e) => e.publicPayload.chronicleSequence),
            side,
          );
          expect(review).not.toContain(cards[493]!.title);
          expect(review).not.toContain(cards[432]!.title);
          expect(html.match(incomplete)?.length ?? 0).toBe(index === 0 ? 0 : 1);
        }
      }
    },
  );
});
