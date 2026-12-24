import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  choose,
  offer,
  jukeboxFixture,
  nextRunnerTurn,
  pile,
} from "../../../../tests/chrysalid-matrix/tenebrum-jukebox/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1052: {
    title: "TENEBRUM™ Jukebox",
    type: "hardware",
    localizations: { de: { title: "TENEBRUM™ Musikbox", rulesText: "" } },
  },
  273: {
    title: "Shield",
    type: "program",
    localizations: { de: { title: "Schutzschild", rulesText: "" } },
  },
  257: {
    title: "Newsgroup Filter",
    type: "program",
    localizations: { de: { title: "Newsgroup-Filter", rulesText: "" } },
  },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows install, paid rotation, and upkeep to $side in $locale",
  ({ locale, side }) => {
    const f = jukeboxFixture();
    const before = pile(f.state, f.host, f.filter, f.shield);
    const paid = apply(
      before,
      offer(
        before,
        "runner",
        (a) => a.source === f.host && a.type === "activated_card_ability",
      ),
    );
    expect(before.cardInstances[f.host]?.orderedHostedProgramIds).toEqual([
      f.shield,
      f.filter,
    ]);
    expect(before.runner.credits - paid.runner.credits).toBe(1);
    expect(paid.cardInstances[f.host]?.orderedHostedProgramIds).toEqual([
      f.filter,
      f.shield,
    ]);
    expect(paid.runner.rig.programs).toContain(f.filter);
    const start = nextRunnerTurn(paid);
    const after = choose(start, "rotate");
    expect(start.runner.credits).toBe(after.runner.credits);
    expect(after.cardInstances[f.host]?.orderedHostedProgramIds).toEqual([
      f.shield,
      f.filter,
    ]);
    expect(after.runner.rig.programs).toContain(f.shield);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={getPlayerView(after, side).publicEvents}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const details = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source = locale === "de" ? "TENEBRUM™ Musikbox" : "TENEBRUM™ Jukebox";
    const shield = locale === "de" ? "Schutzschild" : "Shield";
    const filter = locale === "de" ? "Newsgroup-Filter" : "Newsgroup Filter";
    expect(text).toContain(
      normalize(
        details("orderedProgramInstalled", { source, program: shield }),
      ).replace(/\.$/u, ""),
    );
    expect(text).toContain(
      normalize(
        details("orderedProgramPaidRotation", {
          source,
          credits: 1,
          prior: shield,
          program: filter,
        }),
      ).replace(/\.$/u, ""),
    );
    const effects = getPlayerView(after, side).publicEvents.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    expect(effects).toContainEqual(
      expect.objectContaining({
        reason: "ordered_program_paid_rotation",
        paidCredits: 1,
        cardDefinitionId: 257,
      }),
    );
    expect(effects).toContainEqual(
      expect.objectContaining({
        reason: "ordered_program_upkeep_rotated",
        sourceDefinitionId: 1052,
        cardDefinitionId: 273,
        targetCardDefinitionId: 257,
      }),
    );
    expect(text).toContain(
      normalize(
        details("orderedProgramUpkeepRotated", {
          source,
          prior: filter,
          program: shield,
        }),
      ).replace(/\.$/u, ""),
    );
  },
);
