import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  apply,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { stackInspectionFixture } from "../../../packages/engine/src/test-fixtures/stack-inspection";
import { setCardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each(["de", "en", "fr"] as const)(
  "offers all initial types, resolves the numbered choice and records both views in %s",
  (locale) => {
    let { state } = stackInspectionFixture("shell-types-" + locale, [388, 150]);
    const source = moveRunnerCardCopyToGrip(state, 388);
    const target = moveRunnerCardCopyToGrip(state, 150);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
    state = apply(
      state,
      "runner",
      (a) =>
        a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
        a.payload.targetCardId === target,
    );
    setCardCounter(state, target, "shell", 1);
    state = apply(
      state,
      "runner",
      (a) =>
        a.payload?.delayedInstallAbility === "remove_shell_counter" &&
        a.payload.targetCardId === target,
    );
    const view = getPlayerView(state, "runner");
    const offer = buildMatchPlayerOffer(view);
    const choice = offer.pendingChoice!;
    const labels = ["Code Gate", "Sentry", "Wall"];
    for (const shown of [view.pendingChoice!, choice]) {
      expect(
        shown.options.map((o) =>
          choiceOptionPresentationLabel(shown, o, locale).split(" · ").at(-1),
        ),
      ).toEqual(labels);
    }
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: { de, en, fr }[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const [index, option] of choice.options.entries()) {
      const result = applyMatchActionOffer(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: offer.legalActions.find((a) => a.type === "resolve_choice")!
          .actionId,
        clientKnownStateVersion: state.stateVersion,
        clientKnownMatchVersion: 0,
        idempotencyKey: "mode-" + index,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [option.id],
        },
      });
      if (!result.ok) throw Error(result.error.message);
      for (const side of ["runner", "corp"] as const) {
        const titles = getPlayerView(result.state, side)
          .publicEvents.slice(-2)
          .map(
            (event) =>
              formatChronicleEvent(event, side, {
                translate,
                cardPresentationsById: presentations,
              }).title,
          );
        for (const title of titles) {
          expect(title).toContain(presentations[388]!.title);
          expect(title).toContain(presentations[150]!.title);
        }
        expect(titles[0]).toMatch(
          /Installationswahl|installation choice|choix d’installation/,
        );
        expect(titles[1]).toContain(labels[index]!);
      }
    }
  },
);
