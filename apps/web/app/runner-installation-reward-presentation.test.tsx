import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { markupText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import * as registry from "../../../packages/engine/src/card-implementations/registry";
import { runnerInstallationRewardFixture } from "../../../packages/engine/src/test-fixtures/runner-installation-reward-fixture";
import {
  apply,
  applyChoice,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
afterEach(() => vi.restoreAllMocks());

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered choices and real chronicle outcomes in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const source = titles[1228]!.title,
      target = titles[220]!.title;
    const context = { translate: t, cardPresentationsById: titles };
    const rendered = (state: GameState, expected: string) => {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        const event = events.at(-1)!;
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        expect(formatChronicleEvent(event, side, context).title).toContain(
          expected,
        );
        for (const detailMode of ["simple", "full"] as const) {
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
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text).toContain(expected);
          if ((event.publicPayload.actionType ?? event.type) === "install_card") {
            const originalEffect = {
              ...event,
              publicPayload: Object.fromEntries(
                Object.entries(event.publicPayload).filter(
                  ([key]) => !key.startsWith("runnerInstallation"),
                ),
              ),
            };
            const originalTitle = formatChronicleEvent(
              originalEffect,
              side,
              context,
            ).title;
            const prompt = event.publicPayload.crashEverettChoiceOpened === true
              ? t("details.drawReplacementChoiceOpened", { source: titles[369]!.title }) : undefined;
            const initial = prompt ? originalTitle.replace(prompt, "").trim() : originalTitle;
            const cost = t("details.installCost", { total: 0 });
            const hasCost = initial.endsWith(" " + cost);
            const action = hasCost ? initial.slice(0, -cost.length - 1) : initial;
            const combined = formatChronicleEvent(event, side, context).title;
            const outcome = prompt ? combined.replace(prompt, "").trim() : combined;
            expect(outcome).toContain(action);
            if (hasCost) expect(outcome.endsWith(" " + cost)).toBe(true);
            if (prompt) expect(combined.endsWith(prompt)).toBe(true);
            for (const part of [action, ...(hasCost ? [cost] : []), ...(prompt ? [prompt] : [])])
              expect(text).toContain(part.replace(/\s(?:Credits?|credits?|crédits?)\b/g, ""));
          }
          expect(formatChronicleEvent(event, side, context).title).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined/,
          );
        }
      }
    };
    const original = registry.cardImplementationForDefinitionId;
    for (const amount of [1, 3]) {
      const spy = vi
        .spyOn(registry, "cardImplementationForDefinitionId")
        .mockImplementation((id) => {
          const rule = original(id);
          return id === 1228
            ? {
                ...rule!,
                runnerInstallationReward: {
                  ...rule!.runnerInstallationReward!,
                  effect: { kind: "draw_cards", amount },
                },
              }
            : rule;
        });
      const f = runnerInstallationRewardFixture();
      expect(f.state.cardInstances[f.target]!.programReserve).toBeDefined();
      expect(f.state.runner.rig.programs).not.toContain(f.target);
      let state = apply(
        f.state,
        "runner",
        (a) => a.type === "install_card" && a.source === f.target,
      );
      expect(state.runner.rig.programs).toContain(f.target);
      expect(state.cardInstances[f.target]!.programReserve).toBeUndefined();
      expect(state.firstRunnerReinstallationThisTurn?.targetCardId).toBe(f.target);
      expect(state.firstRunnerReinstallationThisTurn?.origin).toBe("spare_parts");
      const firstSource = state.pendingChoice!.sourceCardInstanceId;
      expect(f.sources).toContain(firstSource);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      for (const view of [
        getPlayerView(state, "runner"),
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        expect(choicePromptPresentationLabel(choice, locale)).toBe(
          actionPresentationText(locale, "choicePromptRunnerInstallationDraw", {
            amount,
          }),
        );
        expect(
          choice.options.map((o) =>
            choiceOptionPresentationLabel(choice, o, locale),
          ).sort(),
        ).toEqual([
          actionPresentationText(locale, "choiceNormalMaintenanceDraw", {
            amount,
          }),
          actionPresentationText(locale, "choiceNormalMaintenanceDecline"),
        ].sort());
      }
      rendered(
        state,
        t("details.runnerInstallationDraw_opened", { source, target, amount }),
      );
      const beforeDraw = state;
      const drawIds = beforeDraw.runner.stack.slice(0, amount);
      state = applyChoice(state, "runner", "draw");
      expect(state.runner.grip).toHaveLength(beforeDraw.runner.grip.length + amount);
      for (const id of drawIds) {
        expect(state.runner.grip).toContain(id);
        expect(state.runner.stack).not.toContain(id);
      }
      expect(state.pendingChoice?.sourceCardInstanceId).not.toBe(firstSource);
      expect(f.sources).toContain(state.pendingChoice?.sourceCardInstanceId);
      rendered(
        state,
        t("details.runnerInstallationDraw_completed", {
          source,
          target,
          amount,
        }),
      );
      const beforeDecline = state;
      state = applyChoice(state, "runner", "decline");
      expect(state.runner.grip.slice().sort()).toEqual(beforeDecline.runner.grip.slice().sort());
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.rig.programs).toContain(f.target);
      rendered(
        state,
        t("details.runnerInstallationDraw_declined", {
          source,
          target,
          amount: 0,
        }),
      );
      spy.mockRestore();
    }
    const f = runnerInstallationRewardFixture(1, true);
    const city = putCorpRootInRemote(f.state, 525);
    f.state.cardInstances[city]!.faceup = f.state.cardInstances[city]!.rezzed =
      true;
    f.state.corp.credits = 20;
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.target,
    );
    state = applyChoice(state, "runner", "draw");
    rendered(
      state,
      t("details.runnerInstallationDraw_pending", {
        source,
        target,
        amount: 1,
      }),
    );
    for (const option of ["pay_credit", "take_tag"]) {
      state = applyChoice(state, "runner", option);
      rendered(
        state,
        t("details.runnerInstallationDraw_pending", {
          source,
          target,
          amount: 2,
        }),
      );
    }
    state = applyChoice(
      state,
      "runner",
      state.pendingChoice!.options.find((o) => o.id.startsWith("top_"))!.id,
    );
    rendered(
      state,
      t("details.runnerInstallationDraw_completed", {
        source,
        target,
        amount: 2,
      }),
    );
  },
);
