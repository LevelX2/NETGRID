import { markupText } from "../../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { actionButtonLabel } from "../../app/action-board-ui";
import {
  bank, bankOffers, finishRun, offer, position, run, trashByCorp,
} from "../../../../tests/chrysalid-matrix/mateo-apprentice-incompetent/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const words = {
  de: [/Run-Aktion steht bis zum Zugende bereit/, /Trace-Subroutinen sind ausgenommen/, /Verlassen des Spiels/, /Run-Aktion/],
  en: [/run action is available until the end of the turn/, /except for traces/, /leaving play/, /run action/],
  fr: [/action de piratage est disponible/, /sauf les routines de Trace/, /en quittant le jeu/, /action de piratage/],
} as const;

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side }))),
)("renders actual hardware, restriction and both public damage packets in $locale for $side", ({ locale, side }) => {
  const f = position();
  const paid = bank(f.state, f.hardware);
  expect(paid.runner.heap).toContain(f.hardware);
  expect(paid.runner.rig.hardware).not.toContain(f.hardware);
  const started = finishRun(run(paid, "archives"));
  expect(started.runnerTurnFlags?.restrictedRunGrants).toBeUndefined();
  const { before, next: ended } = trashByCorp(started, f.source);
  expect(ended.runner.heap).toContain(f.source);
  expect(ended.runner.grip).toHaveLength(before.runner.grip.length - 2);
  expect(ended.runner.coreDamage).toBe(before.runner.coreDamage + 1);
  const events = getPlayerView(ended, side).publicEvents.filter((event) =>
    event.publicPayload.resolvedEffects?.some((effect) =>
      effect.reason === "restricted_run_hardware_cost" || effect.reason === "restricted_run_nontrace_damage_started" ||
      effect.reason === "runner_own_departure_damage"));
  const timeline = events.flatMap((event) => event.publicPayload.resolvedEffects ?? []);
  const costIndex = timeline.findIndex((effect) => effect.reason === "restricted_run_hardware_cost");
  const runIndex = timeline.findIndex((effect) => effect.reason === "restricted_run_nontrace_damage_started");
  const departureIndex = timeline.findIndex((effect) => effect.reason === "runner_own_departure_damage");
  expect(costIndex).toBeGreaterThanOrEqual(0);
  expect(runIndex).toBeGreaterThan(costIndex);
  expect(departureIndex).toBeGreaterThan(runIndex);
  expect(timeline[runIndex]?.serverId).toBe("archives");
  const presentations = {
    1064: { title: "Mateo, Apprentice Incompetent" },
    357: { title: "WuTech Mem Chip" },
  };
  if (side === "runner") {
    expect(actionButtonLabel(bankOffers(f.state)[0]!, presentations, locale)).toMatch(words[locale][3]);
    const start = offer(paid, "runner", (a) => a.payload?.runnerAbility === "spend_hardware_trash_restricted_run");
    expect(actionButtonLabel(start, presentations, locale)).toMatch(
      /vorbereitet|banked action|action réservée/,
    );
  }
  const departure = timeline.filter(
    (effect) => effect.reason === "runner_own_departure_damage",
  );
  expect(departure.map(({ damageType, amount }) => [damageType, amount])).toEqual([["core", 1], ["meat", 1]]);
  for (const effect of departure ?? []) expect(effect).not.toHaveProperty("sourceCardInstanceId");
  for (const detailMode of ["simple", "full"] as const) {
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel events={events} side={side} cardDetailsById={{}}
          cardPresentationsById={presentations} displayMode="text-card"
          detailMode={detailMode} cardLanguage="en" onFocusCard={() => {}} />
      </IntlProvider>,
    );
    for (const expected of words[locale].slice(0, 3)) expect(markupText(html)).toMatch(expected);
    expect(markupText(html)).toContain(messages[locale].Chronicle.damageType.core);
    expect(markupText(html)).toContain(messages[locale].Chronicle.damageType.meat);
    expect(html).not.toContain(f.source);
    expect(html).not.toContain(f.hardware);
  }
});
