import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { firestormEncounter } from "../../../tests/cards/virtual-firestorm/fixture";
import {
  apply,
  applyChoice,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { actionPresentationText } from "../i18n/action-presentation";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "shows Magpie’s native choice and public result in %s",
  (locale) => {
    const f = firestormEncounter({ amount: 1, utilityDefinitionId: 1324 });
    const opening = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    const trashed = applyChoice(opening, "corp", "card_" + f.breaker);
    const view = getPlayerView(trashed, "runner");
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
    const target =
      titles[trashed.cardInstances[f.breaker]!.definitionId]!.title;
    expect(choicePromptPresentationLabel(choice, locale)).toBe(
      actionPresentationText(locale, "choicePromptTrashedProgramReserve"),
    );
    expect(
      choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, titles, view),
      ),
    ).toEqual([
      actionPresentationText(locale, "choicePrepareProgramReserve", {
        card: target,
      }),
      actionPresentationText(locale, "choiceDeclineTrashedProgramReserve"),
    ]);
    const kept = applyChoice(trashed, "runner", "store:" + f.breaker);
    const declined = applyChoice(trashed, "runner", "decline");
    const source = titles[1324]!.title;
    for (const side of ["corp", "runner"] as const) {
      for (const [state, expected] of [
        [trashed, "opened"],
        [kept, "prepared"],
        [declined, "declined"],
      ] as const) {
        const pub = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(
          pub.publicPayload.programReserveChanges?.some(
            (change) => change.status === expected,
          ),
        ).toBe(true);
        expect(
          formatChronicleEvent(pub, side, {
            translate: trad,
            cardPresentationsById: titles,
          }).title,
        ).toContain(
          trad(`details.programReserve_${expected}`, { source, target }),
        );
      }
    }
  },
);
