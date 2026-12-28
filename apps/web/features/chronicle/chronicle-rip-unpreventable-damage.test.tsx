import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  drawRunnerCardsForTest,
  encounterIce,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const publicCards = listPublicCardViews();
const unpreventableText = {
  de: "kann nicht verhindert werden.",
  en: "cannot be prevented.",
  fr: "ne peuvent pas être évités.",
};

function resolveIce(definitionId: number) {
  let state = createGameAfterSetup({
    seed: `chronicle-rip-unpreventable-${definitionId}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: definitionId, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 240, quantity: 1 },
        { id: 273, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 40;
  const ice = moveCorpCardToHq(state, definitionId);
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "install_card" &&
      action.source === ice &&
      action.payload?.serverId === "rd" &&
      action.payload?.placement === "ice",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 30;
  for (const id of [240, 273]) {
    const source = moveRunnerCardToGrip(state, id);
    state = apply(
      state,
      "runner",
      (action) => action.type === "install_card" && action.source === source,
    );
  }
  drawRunnerCardsForTest(state, Math.max(0, 5 - state.runner.grip.length));
  state = encounterIce(state, "rd", definitionId);
  const start = state.eventLog.length;
  const gripBefore = state.runner.grip.length;
  const coreBefore = state.runner.coreDamage;
  state = apply(state, "runner", (action) => action.type === "continue_run");
  if (state.pendingChoice) {
    expect(state.pendingChoice).toMatchObject({
      side: "corp",
      presentationKey: "trash_installed_program",
    });
    const target = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 273,
    )!;
    const option = state.pendingChoice.options.find(
      (entry) => entry.value === target,
    )!;
    state = applyChoice(state, "corp", option.id);
    if (state.run?.phase === "encounter_ice")
      state = apply(
        state,
        "runner",
        (action) => action.type === "continue_run",
      );
  }
  expect(state.pendingChoice).toBeUndefined();
  return { state, start, gripBefore, coreBefore };
}

describe("RIP unpreventable damage chronicle", () => {
  it.each([
    { definitionId: 1113, damageTypes: ["core", "net"] },
    { definitionId: 1127, damageTypes: ["net"] },
  ])(
    "shows the actual damage of $definitionId in DE/EN/FR to both players",
    ({ definitionId, damageTypes }) => {
      const { state, start, gripBefore, coreBefore } = resolveIce(definitionId);
      expect(state.runner.grip).toHaveLength(gripBefore - damageTypes.length);
      expect(state.runner.coreDamage).toBe(coreBefore + damageTypes.filter((type) => type === "core").length);
      const stateHash = hashState(state);
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(start);
        const original = structuredClone(events);
        const effects = events.flatMap((event) =>
          (event.publicPayload.resolvedEffects ?? [])
            .filter((effect) => effect.subroutineType === "do_damage")
            .map((effect) => ({ event, effect })),
        );
        expect(effects.map(({ effect }) => effect.damageType)).toEqual(
          damageTypes,
        );
        for (const locale of ["de", "en", "fr"] as const) {
          const cards = Object.fromEntries(
            publicCards.map((card) => [
              card.cardDefinitionId,
              {
                ...card,
                title: card.localizations?.[locale]?.title ?? card.title,
              },
            ]),
          );
          const source = cards[definitionId]!.title;
          const translate = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
            onError: (error) => {
              throw error;
            },
          }) as unknown as ChronicleTranslate;
          for (const { event, effect } of effects) {
            expect(effect.preventable).toBe(false);
            expect(effect.cardsTrashed).toBe(1);
            const item = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate).find(
              (entry) =>
                entry.id === `${event.eventId}:effect:${effect.effectId}`,
            );
            expect(item?.title).toContain(source);
            expect(item?.title).toContain(
              translate(`damageType.${effect.damageType}`),
            );
            expect(item?.description).toBe([
              translate("details.damageUnpreventable", { source }),
              translate("details.damageCardsTrashed", { count: 1 }),
            ].join(" "));
          }
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="Europe/Berlin"
              onError={(error) => {
                throw error;
              }}
            >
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
          );
          expect(html).toContain(source);
          expect(html).toContain(unpreventableText[locale]);
          expect(html).not.toContain("UNKNOWN_FUNCTION");
          expect(html).not.toContain("MISSING_MESSAGE");
        }
        expect(events).toEqual(original);
      }
      expect(hashState(state)).toBe(stateHash);
    },
  );
});
