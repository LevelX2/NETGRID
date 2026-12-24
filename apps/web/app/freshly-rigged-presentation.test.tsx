import { markupText, markupElementTexts } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  freshlyRiggedFixture,
  freshlyRiggedAccess,
} from "../../../packages/engine/src/test-fixtures/freshly-rigged-fixture";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  boardCardActionLabel,
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardSpec as rigged } from "../../../packages/cards/src/specs/maintenance-window/mw_r70_freshly-rigged.card-spec";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each([
  ["de", "hardware"],
  ["en", "hardware"],
  ["fr", "hardware"],
  ["de", "program"],
  ["en", "program"],
  ["fr", "program"],
] as const)(
  "renders the required installation, central choices and real access count in %s with a %s from Grip",
  (locale, origin) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    });
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const provider = (child: ReactNode) =>
      createElement(IntlProvider, {
        locale,
        messages: messages[locale],
        timeZone: "UTC",
        children: child,
      });
    const f = freshlyRiggedFixture(false);
    const target = moveRunnerCardCopyToGrip(
      f.state,
      origin === "hardware" ? 351 : 220,
    );
    const rule = rigged.engine.runnerEventLongtail;
    const native = getPlayerView(f.state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === f.id);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(actions).toHaveLength(1);
      expect(actions[0]!.type).toBe("play_event");
      expect(actions[0]!.costs.map((c) => ({ clicks: c.clicks, credits: c.credits }))).toEqual([
        {
          clicks: 1 + rule.additionalClicks,
          credits: rigged.engine.characteristics.playCost.credits,
        },
      ]);
      expect(labels[0]).toBeTruthy();
      for (const label of labels)
        expect(label).not.toContain(presentations[1240]!.title);
      const menu = renderToStaticMarkup(
        provider(
          createElement(CardActionsPopover, {
            actions,
            anchorRef: { current: null },
            disabled: false,
            actionLabelForAction: (a) =>
              boardCardActionLabel(view, a, presentations, locale),
            onAction: () => {},
          }),
        ),
      );
      for (const label of labels) expect(markupText(menu)).toContain(label);
      expect(markupElementTexts(menu, "button", { name: "role", value: "menuitem" })).toHaveLength(1);
    }
    const opening = apply(
      f.state,
      "runner",
      (a) => a.source === f.id && a.type === "play_event",
    );
    expect(opening.run).toBeUndefined();
    expect(
      getPlayerView(opening, "corp").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const selected = opening.pendingChoice!.options.find(
      (o) => o.runnerInstallAction?.payload?.cardId === target,
    );
    expect(selected, "Required installation from Grip").toBeDefined();
    expect(opening.runner.grip).toContain(target);
    expect(opening.runner.rig.hardware).not.toContain(target);
    expect(opening.runner.rig.programs).not.toContain(target);
    const installed = applyChoice(opening, "runner", selected!.id);
    const installedZone = origin === "hardware" ? installed.runner.rig.hardware : installed.runner.rig.programs;
    expect(installedZone).toContain(target);
    expect(installed.runner.grip).not.toContain(target);
    for (const id of opening.runner.grip.filter((id) => id !== target)) {
      expect(installed.runner.grip).toContain(id);
    }
    expect(installed.run).toBeUndefined();
    const selection = getPlayerView(installed, "runner");
    for (const view of [selection, buildMatchPlayerOffer(selection)]) {
      const choice = view.pendingChoice!;
      expect(choice.presentationKey).toBe("runner_install_then_central_run");
      expect(choicePromptPresentationLabel(choice, locale)).toContain(
        locale === "fr" ? "QG" : "HQ",
      );
      expect(choice.options.map((o) => o.value).sort()).toEqual([...rule.allowedServers].sort());
      const labels = choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, presentations, view),
      );
      expect(labels.sort()).toEqual([
        locale === "fr" ? "QG" : "HQ",
        locale === "de" ? "F&E" : "R&D",
      ].sort());
    }
    for (const server of ["hq", "rd"])
      for (const side of ["runner", "corp"] as const)
        for (const detailMode of ["simple", "full"] as const) {
          const state = freshlyRiggedAccess(
            applyChoice(installed, "runner", server),
          );
          expect(state.run?.attackedServerId).toBe(server);
          const stored =
            1 +
            rule.additionalAccesses +
            (origin === "hardware" && server === "rd" ? 1 : 0);
          expect(
            state.run!.breach!.queue.filter((entry) => entry.zone === server),
          ).toHaveLength(stored);
          const events = getPlayerView(state, side).publicEvents.slice(
            f.state.eventLog.length,
          );
          const html = renderToStaticMarkup(
            provider(
              createElement(ChroniclePanel, {
                events,
                side,
                cardDetailsById: {},
                cardPresentationsById: presentations,
                displayMode: "text-card",
                detailMode,
                cardLanguage: "en",
                onFocusCard: () => {},
              }),
            ),
          );
          const text = markupText(html);
          expect(text).toContain(presentations[1240]!.title);
          expect(text).toContain(
            server === "hq" ? locale === "fr" ? "QG" : "HQ" : locale === "de" ? "F&E" : "R&D",
          );
          if (detailMode === "full")
            expect(text).toContain(
              translate("details.storedAccessCount", { amount: stored }),
            );
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          for (const id of [...state.corp.hq, ...state.corp.rd]) {
            expect(html).not.toContain(id);
            expect(JSON.stringify(events)).not.toContain(id);
          }
        }
  },
);
