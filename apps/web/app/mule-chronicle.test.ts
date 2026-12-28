import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { toPublicEventForSide } from "../../../packages/engine/src/game/view/public-event-view";
import {
  fixture,
  temporaryFixture,
  choose,
  apply,
  offer,
} from "../../../tests/maintenance-window/mule/fixture";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import {
  choicePromptPresentationLabel,
  choiceOptionPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

import { actionPresentationText } from "../i18n/action-presentation";
import { choiceOptionPresentationForEngineKey } from "@netgrid/shared";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "shows native Mule choices and outcomes in %s for both sides",
  (locale) => {
    const translate = createTranslator({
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
    const context = { translate, cardPresentationsById: titles };
    const f = fixture();
    for (const viewer of ["runner", "corp"] as const) {
      const event = toPublicEventForSide(f.state.eventLog.at(-1)!, viewer);
      expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      const source = titles[691]!.title;
      const rez = translate("event.cardRezzed", {
        subject: translate(viewer === "corp" ? "actor.you" : "actor.corp"),
        card: source,
      });
      const question = translate("details.encounterAugmentationOpened", { source });
      expect(formatChronicleEvent(event, viewer, context).title).toBe(
        `${rez} ${question}`,
      );
      for (const option of ["use", "decline"]) {
        const s = choose(f.state, option);
        const event = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        expect(formatChronicleEvent(event, viewer, context).title).toBe(
          translate(
            option === "use"
              ? "details.encounterAugmentationAccepted"
              : "details.encounterAugmentationDeclined",
            {
              source: titles[691]!.title,
              amount: option === "use" ? 1 : 0,
              total: option === "use" ? 1 : 0,
            },
          ),
        );
      }
      let s = choose(f.state, "use");
      s = apply(s, offer(s, "runner", "continue_run"));
      const opened = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
      const openedItems = withChroniclePresentationForTest(opened, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate);
      expect(
        openedItems.some((i) => i.title.includes(titles[691]!.title)),
      ).toBe(true);
      const target = s.runner.rig.programs[0]!;
      s = choose(
        s,
        s.pendingChoice!.options.find((o) => o.value === target)!.id,
      );
      const result = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
      const items = withChroniclePresentationForTest(result, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate);
      expect(
        items.some(
          (i) =>
            i.title.includes(titles[691]!.title) &&
            i.title.includes(titles[266]!.title),
        ),
      ).toBe(true);
    }
    for (const viewer of ["runner", "corp"] as const) {
      const empty = fixture([]);
      let s = choose(empty.state, "use");
      s.runner.credits = 1;
      s = apply(s, offer(s, "runner", "continue_run"));
      const event = toPublicEventForSide(s.eventLog.at(-1)!, viewer);
      const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate);
      expect(s.runner.credits).toBe(0);
      expect(s.run).toBeUndefined();
      expect(s.runner.rig.programs).toHaveLength(0);
      expect(effects.map((i) => i.title).join(" ")).toContain(
        titles[691]!.title,
      );
      expect(event.publicPayload.resolvedEffects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            subroutineType: "trash_installed_program",
            cardsTrashed: 0,
          }),
          expect.objectContaining({
            subroutineType: "runner_lose_credits",
            amount: 1,
          }),
          expect.objectContaining({
            subroutineType: "end_the_run",
            endedRun: true,
          }),
        ]),
      );
      expect(
        effects.every(
          (i) => !/Aktion ausgeführt|Auswahl aufgelöst/.test(i.title),
        ),
      ).toBe(true);
    }
    const protectedRun = fixture([266, 250]);
    let protectedState = choose(protectedRun.state, "use");
    protectedState = apply(
      protectedState,
      offer(protectedState, "runner", "continue_run"),
    );
    const protectedTarget = protectedState.runner.rig.programs.find(
      (id) => protectedState.cardInstances[id]!.definitionId === 266,
    )!;
    protectedState = choose(
      protectedState,
      protectedState.pendingChoice!.options.find(
        (o) => o.value === protectedTarget,
      )!.id,
    );
    protectedState = choose(
      protectedState,
      protectedState.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
    );
    protectedState = choose(protectedState, protectedTarget);
    expect(protectedState.runner.rig.programs).toContain(protectedTarget);
    expect(protectedState.runner.heap).not.toContain(protectedTarget);
    for (const viewer of ["runner", "corp"] as const) {
      const event = toPublicEventForSide(
        protectedState.eventLog.at(-1)!,
        viewer,
      );
      const rendered = [
        ...(!withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
          ? [formatChronicleEvent(event, viewer, context)]
          : []),
        ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), viewer, titles, translate),
      ];
      expect(rendered.some(i => i.title.includes(titles[266]!.title))).toBe(true);
      expect(rendered.map((i) => i.title).join(" ")).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst/,
      );
    }
    const choice = getPlayerView(f.state, "corp").pendingChoice!;
    expect(choice.presentationKey).toBe("encounter_counter_subroutine");
    expect(choicePromptPresentationLabel(choice, locale)).not.toBe(
      choice.prompt,
    );
    for (const shown of [
      choice,
      {
        ...choice,
        choiceId: 1,
        options: choice.options.map((option, index) => {
          const presentation = choiceOptionPresentationForEngineKey(option.id);
          if (!presentation) throw Error("missing match option presentation");
          return { ...option, id: index + 1, presentation };
        }),
      },
    ]) {
      expect(
        choiceOptionPresentationLabel(shown, shown.options[0]!, locale),
      ).toBe(
        actionPresentationText(locale, "choiceEncounterAugmentationAdd", {
          amount: 1,
        }),
      );
      expect(
        choiceOptionPresentationLabel(shown, shown.options[1]!, locale),
      ).toBe(
        actionPresentationText(locale, "choiceEncounterAugmentationDecline"),
      );
    }
    const temporary = temporaryFixture();
    for (const viewer of ["corp", "runner"] as const) {
      const event = toPublicEventForSide(
        temporary.state.eventLog.at(-1)!,
        viewer,
      );
      expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
      expect(formatChronicleEvent(event, viewer, context).title).toBe(
        translate("details.encounterAugmentationOpened", {
          source: titles[691]!.title,
        }),
      );
    }
  },
);
