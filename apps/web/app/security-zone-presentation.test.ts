import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  accessSecurityZoneTarget,
  prepareSecurityZone,
} from "../../../packages/engine/src/test-fixtures/security-zone-fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "shows Security Zone’s choices and the paid or declined result in %s",
  (locale) => {
    const f = prepareSecurityZone("security-zone-presentation-" + locale);
    const target = accessSecurityZoneTarget(f.state, f.target);
    const offered = apply(
      target,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    const view = getPlayerView(offered, "corp");
    const choice = view.pendingChoice!;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const trad = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    expect(choicePromptPresentationLabel(choice, locale)).toBe(
      actionPresentationText(locale, "choicePromptFortTrashDamage"),
    );
    expect(
      choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, titles, view),
      ).sort(),
    ).toEqual([
      actionPresentationText(locale, "choicePayFortTrashDamage", {
        credits: 1,
        amount: 1,
      }),
      actionPresentationText(locale, "choiceDeclineFortTrashDamage"),
    ].sort());
    const paid = applyChoice(offered, "corp", "pay_damage");
    const declined = applyChoice(offered, "corp", "decline");
    expect(offered.corp.archives).toContain(f.target);
    expect(offered.corp.credits).toBe(target.corp.credits);
    expect(offered.pendingChoice?.sourceCardInstanceId).toBe(f.sources[0]);
    expect(paid.corp.credits).toBe(offered.corp.credits - 1);
    expect(paid.runner.grip).toHaveLength(offered.runner.grip.length - 1);
    expect(declined.corp.credits).toBe(offered.corp.credits);
    expect(declined.runner.grip).toEqual(offered.runner.grip);
    const source = titles[626]!.title;
    for (const side of ["corp", "runner"] as const) {
      for (const [state, expected] of [
        [offered, "Offered"],
        [paid, "Paid"],
        [declined, "Declined"],
      ] as const) {
        const pub = getPlayerView(state, side).publicEvents.at(-1)!;
        const effect = pub.publicPayload.resolvedEffects?.find((effect) => effect.kind === "fort_trash_damage");
        expect(effect?.sourceDefinitionId).toBe(626);
        expect(effect?.serverId).toBe("r1");
        expect(effect?.reason).toBe(expected.toLowerCase());
        expect(effect?.amount).toBe(1);
        expect(effect?.paidCredits ?? 0).toBe(expected === "Paid" ? 1 : 0);
        expect(
          [
            formatChronicleEvent(pub, side, {
              translate: trad,
              cardPresentationsById: titles,
            }),
            ...withChroniclePresentationForTest(pub, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, trad),
          ]
            .map((item) => item.title)
            .join(" · "),
        ).toContain(
          trad(`details.fortTrashDamage${expected}`, {
            source,
            credits: 1,
            amount: 1,
          }),
        );
      }
    }
  },
);
