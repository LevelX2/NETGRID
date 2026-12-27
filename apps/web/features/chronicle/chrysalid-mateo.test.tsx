import { deriveDamageImpactCues } from "../../app/action-cues";
import { detectiveBatch } from "../../../../tests/project-lion/batch-fixture";
import { applyChoices } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { createTranslator } from "use-intl/core";
import { departure } from "../../../../tests/project-lion/departure-fixture";
import { sellCards } from "../../../../tests/project-lion/loan-fixture";
import { apply as play, applyChoice } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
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
  const hits = deriveDamageImpactCues({
    viewerSide: side, events, playerView: getPlayerView(ended, side),
    contextByEventId: Object.fromEntries(events.map(event =>
      [event.eventId, { cardPresentationsById: presentations }])),
  });
  const grip = before.runner.grip.length;
  expect(hits).toMatchObject([
    { sourceDefinitionId: 1064, damageType: "core", amount: 1, cardsTrashed: 1,
      runnerGripBefore: grip, runnerGripAfter: grip - 1, coreDamageAfter: ended.runner.coreDamage },
    { sourceDefinitionId: 1064, damageType: "meat", amount: 1, cardsTrashed: 1,
      runnerGripBefore: grip - 1, runnerGripAfter: grip - 2 },
  ]);
  expect(new Set(hits.map(hit => hit.cueId)).size).toBe(2);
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

it.each(["sale", "detective"])(
  "LION-24 renders each departure packet once following the pharmacy (%s)",
  (modeOfTrash) => {
    const { paused, ids } = (() => {
      if (modeOfTrash === "detective") {
        const { selection, ids } = detectiveBatch();
        return {
          paused: applyChoices(
            selection,
            "corp",
            ids.map(
              (id) =>
                selection.pendingChoice!.options.find((o) => o.value === id)!
                  .id,
            ),
          ),
          ids,
        };
      }
      const { s, event, ids } = departure(2, 3);
      const opening = play(
        s,
        "runner",
        (a) => a.type === "play_event" && a.source === event,
      );
      return { paused: sellCards(opening, ids), ids };
    })();
    const end = applyChoice(paused, "runner", "draw");
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(end, side).publicEvents.slice(-2);
      for (const locale of ["de", "en", "fr"] as const)
        for (const mode of ["simple", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={{
                  1064: { title: "Mateo, Apprentice Incompetent" },
                  732: { title: "All-night Pharmacy" },
                  312: { title: "misc.for-sale" },
                  498: { title: "Corporate Detective Agency" },
                }}
                displayMode="text-card"
                detailMode={mode}
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          expect(text.split("misc.for-sale"), text).toHaveLength(
            modeOfTrash === "sale" ? 2 : 1,
          );
          expect(text.split(words[locale][2]), text).toHaveLength(5);
          const t = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
          });
          for (const kind of ["core", "meat"] as const) {
            const title = t("details.runnerDepartureDamageResolved", {
              source: "Mateo, Apprentice Incompetent",
              damage: t(`damageType.${kind}`),
              amount: 1,
            });
            expect(text.split(title), text).toHaveLength(3);
          }
          for (const id of ids) expect(html).not.toContain(id);
        }
    }
  },
);
