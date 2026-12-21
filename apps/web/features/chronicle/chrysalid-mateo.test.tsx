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
  const started = finishRun(run(paid, "archives"));
  const ended = trashByCorp(started, f.source).next;
  const events = getPlayerView(ended, side).publicEvents.filter((event) =>
    event.publicPayload.resolvedEffects?.some((effect) =>
      effect.reason === "restricted_run_hardware_cost" || effect.reason === "restricted_run_nontrace_damage_started" ||
      effect.reason === "runner_own_departure_damage"));
  expect(events).toHaveLength(3);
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
  const departure = events.at(-1)?.publicPayload.resolvedEffects?.filter(
    (effect) => effect.reason === "runner_own_departure_damage",
  );
  expect(departure?.map(({ damageType }) => damageType)).toEqual(["core", "meat"]);
  for (const effect of departure ?? []) expect(effect).not.toHaveProperty("sourceCardInstanceId");
  for (const detailMode of ["simple", "full"] as const) {
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel events={events} side={side} cardDetailsById={{}}
          cardPresentationsById={presentations} displayMode="text-card"
          detailMode={detailMode} cardLanguage="en" onFocusCard={() => {}} />
      </IntlProvider>,
    );
    for (const expected of words[locale].slice(0, 3)) expect(html).toMatch(expected);
    expect(html).toContain(messages[locale].Chronicle.damageType.core);
    expect(html).toContain(messages[locale].Chronicle.damageType.meat);
    expect(html).not.toContain(f.source);
    expect(html).not.toContain(f.hardware);
  }
});
