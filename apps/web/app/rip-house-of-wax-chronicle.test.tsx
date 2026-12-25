import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  oldSentry,
  wax,
  waxEncounter,
} from "../../../tests/cards/house-of-wax/fixture";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Stärke 5", "2 Credits"],
  ["en", en, "strength 5", "2 credits"],
  ["fr", fr, "force 5", "2 crédits"],
] as const)(
  "shows the chosen copy, total payment and free refusal in %s",
  (locale, messages, strength, credits) => {
    const f = waxEncounter();
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const choice = getPlayerView(f.encounter, "corp").pendingChoice!;
    const o = choice.options.find((o) => o.value === f.copyTarget)!;
    expect(o.metadata).toMatchObject({
      targetCardInstanceId: f.copyTarget,
      targetDefinitionId: oldSentry,
      strength: 5,
      creditCost: 2,
    });
    expect(choiceOptionPresentationLabel(choice, o, locale)).toContain(
      strength,
    );
    expect(choiceOptionPresentationLabel(choice, o, locale)).toContain(credits);
    const yes = applyChoice(f.encounter, "corp", o.id);
    const no = applyChoice(f.encounter, "corp", "decline");
    expect(yes.corp.credits).toBe(f.encounter.corp.credits - 2);
    expect(no.corp.credits).toBe(f.encounter.corp.credits);
    const encounterRef = publicInstallationOf(f.encounter, f.ice);
    expect(f.encounter.run?.encounteredIceId).toBe(f.ice);
    expect(getPlayerView(f.encounter, "runner").run?.encounteredIce?.instanceId).toBe(encounterRef);
    expect(getPlayerView(yes, "runner").run?.encounteredIce).toMatchObject({
      instanceId: encounterRef,
      definitionId: wax,
      strength: 5,
    });
    expect(getPlayerView(no, "runner").run?.encounteredIce).toMatchObject({
      instanceId: encounterRef,
      definitionId: wax,
      strength: 0,
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof yes) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(state, side).publicEvents.slice(-1)}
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
      const source = cards[wax]!.title;
      const copy = getPlayerView(yes, side)
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.find(
          (e) => e.reason === "encounter_end" && e.kind === "ice_strength_copy",
        );
      expect(copy).toMatchObject({
        sourceDefinitionId: wax,
        cardDefinitionId: oldSentry,
        amount: 5,
        paidCredits: 2,
      });
      const refused = getPlayerView(no, side)
        .publicEvents.at(-1)
        ?.publicPayload.resolvedEffects?.find(
          (e) => e.reason === "copy_declined" && e.kind === "ice_strength_copy",
        );
      expect(refused).toMatchObject({ sourceDefinitionId: wax, amount: 0 });
      expect(refused?.paidCredits).toBeUndefined();
      expect(accessibleCreditText(render(f.encounter))).toContain(
        t("encounterStrengthCopyOffered", { source, amount: 2 }).replace(
          /\.$/u,
          "",
        ),
      );
      expect(accessibleCreditText(render(yes))).toContain(
        t("encounterStrengthCopied", {
          source,
          target: cards[oldSentry]!.title,
          amount: 5,
          paid: 2,
        }).replace(/\.$/u, ""),
      );
      expect(accessibleCreditText(render(no))).toContain(
        t("encounterStrengthCopyDeclined", { source, amount: 0 }).replace(
          /\.$/u,
          "",
        ),
      );
    }
  },
);
