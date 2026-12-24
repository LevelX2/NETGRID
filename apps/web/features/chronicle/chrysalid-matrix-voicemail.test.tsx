import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  enter,
  proceed,
  voicemail,
} from "../../../../tests/chrysalid-matrix/voicemail/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1024: {
    title: "Voicemail",
    type: "ice",
    localizations: { de: { title: "Sprachbox", rulesText: "" } },
  },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows both choices, the actual paid credit, and the random fort to $side in $locale",
  ({ locale, side }) => {
    const f = voicemail();
    const encounter = enter(f.s, f.ice);
    const corpChoice = proceed(encounter);
    const paid = choose(corpChoice, "pay");
    const moved = choose(paid, "redirect");
    expect(paid.corp.credits).toBe(corpChoice.corp.credits - 1);
    expect(moved.corp.credits).toBe(paid.corp.credits);
    expect(paid.randomCounter).toBe(encounter.randomCounter);
    expect(moved.randomCounter).toBe((encounter.randomCounter ?? 0) + 1);
    expect(moved.run?.runId).toBe(encounter.run?.runId);
    expect(moved.run?.attackedServerId).not.toBe(
      encounter.run?.attackedServerId,
    );
    const expectedFort =
      moved.randomDrawRecords.at(-1)!.value < 0.5 ? "archives" : "rd";
    expect(moved.run?.attackedServerId).toBe(expectedFort);
    const events = getPlayerView(moved, side).publicEvents;
    expect(
      events.some(
        (e) =>
          e.publicPayload.randomFortRedirected === true &&
          e.publicPayload.selectedServerId === moved.run?.attackedServerId,
      ),
    ).toBe(true);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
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
      text.replace(/\s+/gu, " ").replace(/\s+([.,;:])/gu, "$1");
    const visible = normalize(accessibleCreditText(html));
    expect(visible).toContain(locale === "de" ? "Sprachbox" : "Voicemail");
    expect(
      events.some(
        (e) =>
          e.publicPayload.randomFortRunnerChoiceOpened === true &&
          e.publicPayload.paidCredits === 1,
      ),
    ).toBe(true);
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.details",
    });
    const source = locale === "de" ? "Sprachbox" : "Voicemail";
    const subroutine = 1; // Fixture resolves the first subroutine.
    expect(visible).toContain(
      normalize(
        t("randomFortRunnerChoice", { source, paid: 1, number: subroutine }),
      ).replace(/\.$/u, ""),
    );

    expect(visible).toContain(
      {
        de: "Der Runner muss den Run abbrechen oder sich zufällig umleiten lassen",
        en: "The Runner chooses between jacking out",
        fr: "Le Runner choisit entre se déconnecter",
      }[locale],
    );
    const redirect = events.find(
      (e) => e.publicPayload.randomFortRedirected === true,
    )!.publicPayload;
    const target =
      typeof redirect.selectedServerLabel === "string"
        ? redirect.selectedServerLabel
        : expectedFort;
    expect(visible).toContain(
      normalize(
        t("randomFortRedirected", {
          source,
          number: subroutine,
          server: target,
          hasIce: "no",
        }),
      ).replace(/\.$/u, ""),
    );
  },
);
