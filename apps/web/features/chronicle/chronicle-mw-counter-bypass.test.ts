import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { markupAttributes, markupText } from "../../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  applyChoice,
  breakCurrentSubroutine,
  onrV1Game,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "../cards/CardView";
import { enrichVisibleCard } from "../cards/card-view-model";
import { ChroniclePanel } from "./ChroniclePanel";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";

const messages = { de, en, fr };
const cards = listPublicCardViews();
const localeLabels = {
  de: [
    "Virusmarker",
    "2 Virusmarker ausgeben",
    "Dieses ICE umgehen",
    "umgeht",
    "Verschleißmarker",
  ],
  en: [
    "virus counters",
    "Spend 2 virus counters",
    "Bypass this ICE",
    "bypasses",
    "wear counter",
  ],
  fr: [
    "marqueurs Virus",
    "Dépenser 2 marqueurs Virus",
    "Contourner cette glace",
    "contourne",
    "marqueur de tension",
  ],
};
function activate() {
  let s = toRunnerTurn(onrV1Game("ghost-town-chronicle"));
  const source = addInstalledRunnerProgramForTest(
    s,
    1323,
    "ghost-town-chronicle",
  );
  s.cardInstances[source]!.counters = { virus: 2 };
  s.runner.memoryUsed = 2;
  const ice = addRezzedCorpIceForTest(
    s,
    449,
    "hq",
    "ghost-town-hidden-chronicle",
  );
  Object.assign(s.cardInstances[ice]!, { rezzed: false, faceup: false });
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const allocation = getPlayerView(s, "runner");
  s = applyChoice(s, "runner", "spend_1");
  const paid = s;
  const approaching = getPlayerView(s, "runner");
  s = applyChoice(s, "runner", "bypass");
  return { allocation, approaching, source, ice, paid, passed: s };
}
function exactBreak() {
  let s = toRunnerTurn(onrV1Game("prometheus-chronicle"));
  addInstalledRunnerProgramForTest(s, 1322, "prometheus-chronicle");
  s.runner.memoryUsed = 3;
  s.runner.credits = 4;
  addRezzedCorpIceForTest(s, 449, "hq", "prometheus-chronicle-wall");
  s = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  s = breakCurrentSubroutine(s, 1322, 0);
  return apply(s, "runner", (a) => a.type === "continue_run");
}

describe.each(["de", "en", "fr"] as const)(
  "MW run counter choices and chronicle in %s",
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
      cards.map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const [prompt, payment, bypassAction, bypassWord, strainWord] =
      localeLabels[locale]!;
    it("shows authentic allocation, paid counters and the hidden ICE bypass to both viewers", () => {
      const f = activate();
      expect(f.paid.cardInstances[f.source]!.counters?.virus ?? 0).toBe(0);
      expect(f.paid.run?.runnerRunCounterBypass?.budgets[0]?.remaining).toBe(1);
      expect(f.passed.run?.runnerRunCounterBypass?.budgets[0]?.remaining).toBe(0);
      expect(f.passed.cardInstances[f.ice]!.rezzed).toBe(false);
      expect(f.passed.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
      for (const view of [f.allocation, buildMatchPlayerOffer(f.allocation)]) {
        const choice = view.pendingChoice!;
        expect(choice.presentationKey).toBe("run_counter_bypass_allocate");
        expect(choicePromptPresentationLabel(choice, locale)).toContain(prompt);
        const pay = choice.options.find(
          (option) => option.metadata?.amount === 2,
        )!;
        expect(choiceOptionPresentationLabel(choice, pay, locale)).toBe(
          payment,
        );
      }
      for (const view of [
        f.approaching,
        buildMatchPlayerOffer(f.approaching),
      ]) {
        const choice = view.pendingChoice!;
        expect(choice.presentationKey).toBe("run_counter_bypass_approach");
        expect(JSON.stringify(choice)).not.toContain(f.ice);
        const use = choice.options.find((option) => option.value === true)!;
        expect(use.metadata).toMatchObject({ targetServerId: "hq", targetIcePosition: 0 });
        expect(choiceOptionPresentationLabel(choice, use, locale)).toBe(
          bypassAction,
        );
      }
      for (const viewer of ["runner", "corp"] as const) {
        for (const [state, needle] of [
          [f.paid, "2"],
          [f.passed, bypassWord],
        ] as const) {
          const event = getPlayerView(state, viewer).publicEvents.at(-1)!;
          const main = formatChronicleEvent(event, viewer, {
            translate,
            cardPresentationsById: presentations,
            turnSide: "runner",
            omitTurnActorPrefix: true,
          });
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate);
          if (state === f.paid) {
            expect(event.publicPayload.resolvedEffects?.find(effect => effect.kind === "counter_change")).toMatchObject({
              sourceDefinitionId: 1323,
              counterMutation: {
                operation: "remove",
                counterType: "virus",
                amount: 2,
                before: 2,
                after: 0,
                scope: {
                  kind: "public_card",
                  side: "runner",
                  cardInstanceId:
                    viewer === "runner" ? f.source : publicInstallationOf(state, f.source),
                },
              },
            });
          } else {
            const bypass = event.publicPayload.resolvedEffects?.find(effect => effect.kind === "bypass_ice");
            expect(bypass).toMatchObject({ sourceDefinitionId: 1323, serverId: "hq", icePosition: 1 });
            expect(bypass?.targetCardDefinitionId).toBeUndefined();
          }
          const text = [main, ...effects].flatMap(item => [item.title, item.description, item.cardTitle, ...item.chips]).join(" ");
          expect(text).toContain(presentations[1323]!.title);
          expect(text).toContain(needle);
          expect(text).not.toContain(presentations[449]!.title);
        }
      }
    });
    it("shows the two wear targets in the chronicle and the worn breaker on the rig", () => {
      const state = exactBreak();
      const render = (children: ReactElement) =>
        renderToStaticMarkup(
          createElement(IntlProvider, {
            locale,
            messages: messages[locale],
            timeZone: "UTC",
            children,
          }),
        );
      const program = cards.find((card) => card.cardDefinitionId === 1322)!;
      for (const viewer of ["runner", "corp"] as const) {
        const view = getPlayerView(state, viewer);
        const event = view.publicEvents.at(-1)!;
        const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, presentations, translate, { omitTurnActorPrefix: true }).filter((item) => item.title.includes(strainWord!));
        expect(effects).toHaveLength(2);
        const breaker = presentations[1322]!.title;
        const wall = presentations[449]!.title;
        expect(effects.some((item) => item.title.includes(wall))).toBe(true);
        expect(
          effects.some((item) => item.title.split(breaker).length === 3),
        ).toBe(true);
        for (const detailMode of ["simple", "full"] as const) {
          const text = markupText(
            render(
              createElement(ChroniclePanel, {
                events: [event],
                side: viewer,
                cardDetailsById: {},
                cardPresentationsById: presentations,
                displayMode: "text-card",
                detailMode,
                cardLanguage: locale,
                onFocusCard: () => {},
              }),
            ),
          );
          for (const { title } of effects) {
            expect(title).toContain(breaker);
            expect(title).toContain(`1 ${strainWord}`);
            expect(text).toContain(title);
          }
        }
        const rig = viewer === "runner" ? view.own.rig : view.opponent.rig;
        const installed = rig!.find((card) => card.definitionId === 1322)!;
        const card = enrichVisibleCard(
          installed,
          {
            1322: {
              catalogCardId: 1322,
              title: breaker,
              side: "runner",
              type: "program",
              subtypes: [...program.subtypes],
              text: program.rulesText,
              setId: "maintenance_window",
              setName: "Maintenance Window",
              collectorNumber: "MW-R78",
              numeric: { strength: 5 },
            },
          },
          view,
        );
        expect(card.strength).toBe(4);
        const markup = render(
          createElement(CardView, { card, displayMode: "text-card" }),
        );
        expect(markup).toContain('data-testid="strain-counter-badge"');
        expect(markup).toContain('data-testid="strength-modifier-badge"');
        expect(markup).toContain("−1");
        expect(
          markupAttributes(markup, "span", "aria-label").join(" "),
        ).toContain(
          {
            de: "Stärke dieser Karte",
            en: "this card's strength",
            fr: "la force de cette carte",
          }[locale],
        );
      }
    });
  },
);
