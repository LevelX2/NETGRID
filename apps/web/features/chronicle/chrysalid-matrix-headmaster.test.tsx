import { accessibleCreditText, markupText } from "../../test-utils/markup";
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
      expect(opened.runner.clicks).toBe(f.state.runner.clicks - 2);
      expect(opened.runner.credits).toBe(f.state.runner.credits - 1);
      expect(run.runner.clicks).toBe(opened.runner.clicks);
      expect(forfeited.runner.clicks).toBe(blocked.runner.clicks);
      expect(forfeited.runnerTurnFlags?.distinctFortRunSequence).toBeUndefined();
      expect(pending.runner.rig.resources).toContain(u.connectionIds[0]);
      expect(upkeep.runner.heap).toContain(u.connectionIds[0]);
      expect(upkeep.runner.credits).toBe(pending.runner.credits + 1);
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
      const rows = events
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
        ;
      const html = rows.join("\n");
      expect(markupText(html)).toContain(title);
      expect(markupText(html)).toContain("Broker");
      expect(markupText(rows[1]!).split(messages[locale].Chronicle.server.archives)).toHaveLength(2);
      expect(markupText(html)).toContain(
        {
          de: "für Runs auf verschiedenen Forts reserviert",
          en: "reserved for runs on different forts",
          fr: "réservées à des piratages sur des forts distincts",
        }[locale],
      );
      expect(markupText(html)).toContain(
        {
          de: "Run 1 begonnen (2 verbleiben)",
          en: "started run 1 (2 remain)",
          fr: "piratage 1 lancé (2 restants)",
        }[locale],
      );
      expect(markupText(html)).toContain(
        {
          de: "2 nicht durchführbare Runs verfallen",
          en: "Forfeited 2 impossible runs",
          fr: "2 piratages impossibles abandonnés",
        }[locale],
      );
      expect(accessibleCreditText(rows[3]!)).toMatch(/1 [Cc]r[eé]dit/);
      const prompt = choicePromptPresentationLabel(
        getPlayerView(pending, "runner").pendingChoice!,
        locale,
        cards,
      );
      expect(prompt).toContain(
        {
          de: "installierten Kontakt trashen",
          en: "Trash an installed connection",
          fr: "Effacez un Contact installé",
        }[locale],
      );
    });
  }
}
