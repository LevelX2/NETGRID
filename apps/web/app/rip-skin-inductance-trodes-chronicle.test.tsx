import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { trodesDamageAccessFixture } from "../../../tests/cards/skin-inductance-trodes/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Hautinduktionselektroden",
    "Hardware trashen",
    "in Begegnungen erhält +2 Stärke",
    "Ignorierte AP-Subroutinen: 1",
    "Ignorierter Netzwerkschaden: 2",
  ],
  [
    "en",
    en,
    "Skin Inductance",
    "Trash hardware",
    "Encountered ICE gains +2 strength",
    "Ignored AP subroutines: 1",
    "Ignored Net damage: 2",
  ],
  [
    "fr",
    fr,
    "Skin Inductance",
    "Détruire le matériel",
    "Les glaces rencontrées gagnent +2 en force",
    "sous-routines AP ignorées : 1",
    "Dégâts réseau ignorés : 2",
  ],
] as const)(
  "shows the exact activated run, ignored subroutine and damage, to both viewers in %s",
  (locale, messages, title, clientLabel, started, kept, damaged) => {
    const f = trodesDamageAccessFixture();
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const own = getPlayerView(f.state, "runner");
    for (const actions of [
      own.legalActions,
      buildMatchPlayerOffer(own).legalActions,
    ]) {
      const a = actions.find(
        (a) => a.source === f.source && a.payload?.serverId === "rd",
      )!;
      const label = actionButtonLabel(a, catalog, locale);
      expect(label).toContain(clientLabel);
      expect(label).toContain("+2");
    }
    let s = apply(
      f.state,
      "runner",
      (a) => a.source === f.source && a.payload?.serverId === "rd",
    );
    expect(s.run).toMatchObject({ attackedServerId: "rd", encounterIceStrengthDelta: 2, ignoreApSubroutinesAndNetCoreDamage: true });
    const runId = s.run!.runId;
    expect(s.runner.heap).toContain(f.source);
    expect(s.runner.rig.hardware).not.toContain(f.source);
    const gripBeforeDamage = s.runner.grip.slice();
    for (let i = 0; i < 8 && s.run && !s.run.accessedCardId; i++)
      s = apply(
        s,
        s.activeSide,
        (a) => a.type === "continue_run" || a.type === "access_card",
      );
    expect(s.run?.accessedCardId).toBe(f.fetal);
    expect(s.run?.runId).toBe(runId);
    expect(s.runner.grip).toEqual(gripBeforeDamage);
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-8);
      expect(events.map(e => e.publicPayload)).toContainEqual(expect.objectContaining({
        protectedRunSourceDefinitionId: 1279, protectedRunEncounterStrengthIncrease: 2,
      }));
      expect(events.map(e => e.publicPayload)).toContainEqual(expect.objectContaining({
        protectedRunIgnoredApSubroutines: 1,
      }));
      expect(events.at(-1)?.publicPayload).toMatchObject({ damageType: "net", ignoredRunDamage: 2, damageAmount: 0 });
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={catalog}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = markup.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
      for (const phrase of [title, started, kept, damaged])
        expect(text).toContain(phrase);
    }
  },
);
