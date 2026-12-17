import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
} from "../../../../packages/engine/src/index";
import { toRunnerTurn } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  beginProgramme,
  choose,
  finishRun,
  mainPosition,
  runOn,
  upkeepPosition,
} from "../../../../tests/chrysalid-matrix/headmaster/fixture";
import { ChroniclePanel } from "./ChroniclePanel";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import en from "../../messages/en.json";
import de from "../../messages/de.json";
import fr from "../../messages/fr.json";

const messages = { en, de, fr };
const f = mainPosition("web");
const opened = beginProgramme(f.state);
const run = runOn(opened, "archives");
const u = upkeepPosition(3);
const pending = toRunnerTurn(u.state);
const upkeep = choose(pending, `trash:${u.connectionIds[0]}`);
const blocked = finishRun(run);
blocked.turnServerRunRestrictions = [
  ...(blocked.turnServerRunRestrictions ?? []),
  ...(["rd", "hq"] as const).map((serverId) => ({
    serverId,
    turnSerial: blocked.turnSerial!,
    sourceCardInstanceId: f.source,
    sourceDefinitionId: 1061,
    sourceAbilityId: "test_restriction",
  })),
];
const forfeited = apply(
  blocked,
  getLegalActions(blocked, "runner").find(
    (a) =>
      a.payload?.runnerAbility === "runner_distinct_fort_run_programme_forfeit",
  )!,
);
for (const locale of ["de", "en", "fr"] as const) {
  for (const side of ["corp", "runner"] as const) {
    it(`renders the real programme and resolved Connection upkeep in ${locale} for ${side}`, () => {
      const title = {
        en: "Headmaster, Wilson Memorial Academy",
        de: "Schulleiter der Wilson Memorial Academy",
        fr: "Directeur de l’académie Wilson Memorial",
      }[locale];
      const cards = {
        1061: { title, displayTitle: title },
        366: { title: "Broker", displayTitle: "Broker" },
      };
      const events = [
        getPlayerView(opened, side).publicEvents.find(
          (e) => e.publicPayload.distinctFortRunProgrammeStage === "opened",
        )!,
        getPlayerView(run, side).publicEvents.find(
          (e) =>
            e.publicPayload.distinctFortRunProgrammeStage === "run_started",
        )!,
        getPlayerView(forfeited, side).publicEvents.find(
          (e) => e.publicPayload.distinctFortRunProgrammeStage === "forfeited",
        )!,
        getPlayerView(upkeep, side).publicEvents.find(
          (e) => e.publicPayload.runnerConnectionUpkeepIncome === 1,
        )!,
      ];
      const html = events
        .map((event) =>
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages[locale]}>
              <ChroniclePanel
                side={side}
                events={[event]}
                cardDetailsById={{}}
                cardPresentationsById={cards}
                cardLanguage={locale}
                displayMode="text-card"
                detailMode="full"
                onFocusCard={() => undefined}
              />
            </IntlProvider>,
          ),
        )
        .join("\n");
      expect(html).toContain(title);
      expect(html).toContain("Broker");
      expect(html).toContain(
        {
          de: "für Runs auf verschiedenen Forts reserviert",
          en: "reserved for runs on different forts",
          fr: "réservées à des intrusions sur des forts distincts",
        }[locale],
      );
      expect(html).toContain(
        {
          de: "Run 1 auf Archiv",
          en: "Started run 1 on Archives",
          fr: "intrusion 1 lancée sur Archives",
        }[locale],
      );
      expect(html).toContain(
        {
          de: "2 nicht durchführbare Runs verfallen",
          en: "Forfeited 2 impossible runs",
          fr: "2 intrusions impossibles abandonnées",
        }[locale],
      );
      expect(html).toContain('data-credit-amount="1"');
      const prompt = choicePromptPresentationLabel(
        getPlayerView(pending, "runner").pendingChoice!,
        locale,
        cards,
      );
      expect(prompt).toContain(
        {
          de: "installierten Kontakt trashen",
          en: "Trash an installed connection",
          fr: "Détruisez un contact installé",
        }[locale],
      );
    });
  }
}
