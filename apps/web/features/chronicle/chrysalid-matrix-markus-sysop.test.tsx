import { createTranslator } from "use-intl/core";
import { accessibleCreditText } from "../../test-utils/markup";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  markusFixture,
  markusRun,
  throughMarkusAccess,
} from "../../../../tests/chrysalid-matrix/markus-sysop/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the printed payment and actual Corp installation to $side in $locale",
  ({ locale, side }) => {
    const f = markusFixture();
    const opened = throughMarkusAccess(markusRun(f.state, f.markus, f.breaker));
    const option = opened.pendingChoice!.options.find(
      (o) => o.metadata?.targetServerId === "archives",
    )!;
    const after = choose(opened, option.id);
    expect(
      opened.cardInstances[f.breaker]?.counters?.breaker_strength_penalty,
    ).toBe(1);
    expect(after.corp.credits).toBe(opened.corp.credits);
    expect(
      after.corp.servers.find((s) => s.id === "archives")?.ice.at(-1),
    ).toBe(f.targetIce);
    expect(after.cardInstances[f.targetIce]?.rezzed).toBe(true);
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const source =
      locale === "de"
        ? "Markus, Sysop in Ausbildung"
        : "Markus, Apprentice Sysop";
    const server = t("server.archives");
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const cases = [
      normalize(
        t("details.strengthMarkerCentralRun", { source, breaker: "Fracter" }),
      ).replace(/\.$/u, ""),
      normalize(
        t("details.accessedIceInstallationRezzed", {
          source,
          ice: "Bastion",
          server,
        }),
      ).replace(/\.$/u, ""),
      normalize(
        t("details.accessedIceInstallationAdditionalCosts", {
          source,
          ice: locale === "de" ? "Gletscher" : "Glacier",
          server,
          installCredits: 1,
          rezCredits: 0,
          agendaPoints: 1,
        }),
      ).replace(/\.$/u, ""),
    ];
    function render(state: typeof after) {
      return renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <ChroniclePanel
            events={getPlayerView(state, side).publicEvents}
            cardDetailsById={{}}
            cardPresentationsById={{
              1059: {
                title:
                  locale === "de"
                    ? "Markus, Sysop in Ausbildung"
                    : "Markus, Apprentice Sysop",
                type: "resource",
              },
              597: { title: "Fracter", type: "program" },
              635: { title: "Bastion", type: "ice" },
              15: {
                title: locale === "de" ? "Gletscher" : "Glacier",
                type: "ice",
              },
            }}
            side={side}
            cardLanguage={locale === "de" ? "de" : "en"}
            displayMode="text-card"
            detailMode="simple"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
    }
    const text = (state: typeof after) =>
      normalize(accessibleCreditText(render(state)));
    expect(text(opened)).toContain(cases[0]);
    expect(text(opened)).not.toContain(cases[1]);
    expect(text(after)).toContain(cases[1]);

    const taxed = markusFixture({ glacier: true });
    taxed.state.corpBonusAgendaPoints = 1;
    taxed.state.corp.credits = 1;
    taxed.state.poxCountersByServer = { archives: 2 };
    const taxedChoice = throughMarkusAccess(
      markusRun(taxed.state, taxed.markus, taxed.breaker),
    );
    const taxedOption = taxedChoice.pendingChoice!.options.find(
      (o) => o.metadata?.targetServerId === "archives",
    )!;
    const afterTaxed = choose(taxedChoice, taxedOption.id);
    expect(taxedChoice.corp.credits - afterTaxed.corp.credits).toBe(1);
    expect(
      (taxedChoice.corpBonusAgendaPoints ?? 0) -
        (afterTaxed.corpBonusAgendaPoints ?? 0),
    ).toBe(1);
    expect(
      afterTaxed.corp.servers.find((s) => s.id === "archives")?.ice.at(-1),
    ).toBe(taxed.targetIce);
    expect(afterTaxed.cardInstances[taxed.targetIce]?.rezzed).toBe(true);
    const result = getPlayerView(afterTaxed, side).publicEvents.find(
      (e) => e.publicPayload.accessedIceInstallation,
    )?.publicPayload.accessedIceInstallation;
    expect(result).toMatchObject({
      sourceDefinitionId: 1059,
      iceDefinitionId: 15,
      serverId: "archives",
      rezzed: true,
      additionalCosts: { installCredits: 1, rezCredits: 0, agendaPoints: 1 },
    });
    expect(text(taxedChoice)).not.toContain(cases[2]);
    expect(text(afterTaxed)).toContain(cases[2]);
  },
);
