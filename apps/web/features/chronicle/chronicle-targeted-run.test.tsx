import { listPublicCardViews } from "@netgrid/cards/server";
import { createGameAfterSetup, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, RandomPurposeCode, type GameState, type PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { addCorpCardToHqForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import { rollDeterministicDie } from "../../../../packages/engine/src/game/state/draw-random";
import {
  apply, applyChoice, MECHANIC_SMOKE_DECKS, moveRunnerCardCopyToGrip, moveRunnerCardToGrip,
  putCorpIceOnServer, toRunnerTurn, toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture as sparks, play } from "../../../../tests/maintenance-window/through-the-sparks/fixture";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";

const messages = { de, en, fr };
const cards = listPublicCardViews();

function scoreToll(state: GameState) {
  state.runner.tags = 1;
  const id = addCorpCardToHqForTest(state, 1106, "run-toll");
  removeFromAllZones(state, id);
  state.corp.scoreArea.push(id);
  Object.assign(state.cardInstances[id]!, {
    faceup: true,
    zone: { side: "corp", zone: "scoreArea" },
  });
}

function socialChoice(die: number, toll: boolean) {
  const decks = MECHANIC_SMOKE_DECKS.runAccess;
  const before = toRunnerTurn(createGameAfterSetup({
    seed: "public-choice-run",
    runnerDeck: decks.runner,
    corpDeck: {
      ...decks.corp,
      cards: [{ id: 589, quantity: 1 }, ...decks.corp.cards.filter(c => c.id !== 589)],
    },
    agendaPointsToWin: 7,
  }));
  if (toll) scoreToll(before);
  before.runner.credits = 20;
  const card = moveRunnerCardToGrip(before, 323);
  const ice = putCorpIceOnServer(before, "hq", 589);
  const played = apply(before, "runner", a => a.type === "play_event" && a.source === card);
  const hidden = applyChoice(played, "runner", "hide_3");
  const ready = applyChoice(hidden, "corp", "guess_2");
  if (die) setRoll(ready, die);
  const after = applyChoice(ready, "runner", "ice_hq.0");
  return { before: die ? ready : before, after, ice };
}

function setRoll(state: GameState, die: number) {
  state.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
  const purpose = [RandomPurposeCode.CyberPsychosisRunDie, 1308, state.stateVersion + 1] as const;
  for (let n = 0; n < 80; n++) {
    state.seed = "chosen-run-" + n;
    if (rollDeterministicDie(structuredClone(state), purpose) === die) return;
  }
  throw Error("missing_test_roll");
}

function mandatoryRun(die: number, toll: boolean) {
  const decks = DEMO_DECKS.demo_runner_001;
  const start = createGameAfterSetup({
    seed: "public-required-run",
    runnerDeck: { ...decks, cards: [...decks.cards, { id: 1178, quantity: 1 }] },
  });
  const state = toRunnerTurnFromCorpMain(apply(start, "corp", a => a.type === "mandatory_draw"));
  if (toll) scoreToll(state);
  const card = moveRunnerCardCopyToGrip(state, 1178);
  const before = apply(state, "runner", a => a.type === "install_card" && a.source === card);
  if (die) setRoll(before, die);
  const after = apply(before, "runner", a => a.payload?.requiredInstallRun === "start" &&
    a.payload.serverId === (die || toll ? "hq" : "archives"));
  return { before, after };
}

function eventRun(die: number, toll: boolean) {
  const before = sparks();
  if (toll) scoreToll(before);
  before.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
  // Net damage draws before the die. Use the complete action for seed selection.
  for (let n = 0; n < 80; n++) {
    before.seed = "event-run-" + n;
    const after = play(before);
    const effects = getPlayerView(after, "runner").publicEvents.at(-1)!.publicPayload.resolvedEffects;
    if (effects?.some(e => e.reason === "cyber_psychosis_run_die" && e.dieRoll === die))
      return { before, after };
  }
  throw Error("missing_event_roll");
}

it.each([
  [323, 0, false], [323, 1, false], [323, 2, false], [323, 3, false],
  [731, 2, false], [731, 3, false], [731, 4, false],
  [1178, 0, false], [1178, 2, false], [1178, 3, false], [1178, 4, false],
  [323, 0, true], [323, 2, true], [1178, 0, true], [1178, 2, true], [731, 2, true],
] as const)("identifies the announced and actual fort for card %i (die %i, toll %s)", (card, die, toll) => {
  const start = card === 323 ? socialChoice : card === 731 ? eventRun : mandatoryRun;
  const result = start(die, toll);
  const { before, after } = result;
  const archives = card === 1178 && !die && !toll;
  const steps = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const target = archives ? "archives" : die === 2 ? "rd" : "hq";
  if (die === 3 || archives) expect(after.run).toBeUndefined();
  else expect(after.run?.attackedServerId).toBe(target);
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(after, side);
    const event = view.publicEvents.at(-1)!;
    const p = event.publicPayload;
    expect(p.serverId).toBe(target);
    if (toll) expect(p.scoredRunStartTollStatus).toBe("offered");
    if (die) expect(p.resolvedEffects?.find(e => e.reason === "cyber_psychosis_run_die")).toMatchObject({
      runId: event.stateVersionAfter, dieRoll: die, serverId: "hq", attackedServerId: target,
    });
    if (card === 1178) {
      expect(p).toMatchObject({ sourceDefinitionId: 1178 });
      expect(p.resolvedEffects?.some(e => e.kind === "start_run")).not.toBe(true);
      if (die === 3 || archives) expect(p.result).toBe("ended");
      if (archives) expect(p.runBecameSuccessful).toBe(true);
    } else {
      expect(p.resolvedEffects?.filter(e => e.kind === "start_run")).toEqual([
        expect.objectContaining({ runId: event.stateVersionAfter, serverId: target, ...(die === 3 ? { endedRun: true } : {}) }),
      ]);
    }
    if (card === 731) {
      expect(p).toMatchObject({ damageAmount: 1, unpreventableDamage: true, cardDefinitionId: 731 });
      expect(p.resolvedEffects?.find(e => e.kind === "damage")).toMatchObject({
        sourceDefinitionId: 731, side: "runner", damageType: "net", preventable: false, amount: 1,
      });
    }
    expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(event);
    if (card === 323) expect(event.publicPayload).toMatchObject({
      sourceDefinitionId: 323,
      targets: { autoPassChosenIce: true },
      amounts: { chosenIcePosition: 0 },
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle",
        onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cardPresentationsById = Object.fromEntries(cards.map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const ctx = { cardPresentationsById, translate: t };
      const standalone = formatChronicleEvent(event, side, ctx);
      const fort = t("server." + target);
      const chosen = archives ? fort : t("server.hq");
      const source = cardPresentationsById[card]!.title;
      const checkOrder = (text: string) => {
        if (card === 731) {
          const damage = "1 " + t("damageType.net");
          expect(text.split(damage), text).toHaveLength(2);
          expect(text.indexOf(damage), text).toBeLessThan(text.indexOf(cardPresentationsById[1308]!.title));
        }
        if (!toll) return;
        const agenda = cardPresentationsById[1106]!.title;
        expect(text.split(agenda), text).toHaveLength(2);
        expect(text).toContain(t("details.scoredRunStartTagTollOffered", {
          source: agenda, tags: 1, credits: 1, remaining: 1,
        }).replace(/\.$/u, ""));
        expect(text.indexOf(agenda)).toBeGreaterThan(text.indexOf(source));
        if (die) expect(text.indexOf(agenda)).toBeGreaterThan(text.indexOf(cardPresentationsById[1308]!.title));
      };
      expect(standalone.title).toContain(chosen);
      expect(standalone.title).toContain(source);
      if (archives) {
        expect(p.hiddenZoneBarrier).toBe(true);
        const mixed = formatChronicleEvent(event, side, {
          ...ctx, cardTitle: "PRIVATE", cardText: "PRIVATE", cardDetailLines: ["PRIVATE"],
        });
        expect(mixed.title).toContain(source);
        expect(mixed.visibility).toBe("redacted");
        expect(JSON.stringify(mixed)).not.toContain("PRIVATE");
      }
      if (card === 323) expect(standalone.title).toMatch(/(?:ICE|glace) 1/iu);
      const cue = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [event], includeOwnActions: true,
        translate: t, contextByEventId: { [event.eventId]: ctx },
      })[0]!;
      expect(cue.title).toContain(chosen);
      for (const title of [
        standalone.title, cue.title,
        formatChronicleEvent(event, side, { ...ctx, runGroupServerId: "r7" }).title,
      ]) {
        checkOrder(title);
        expect(title.split(fort), title).toHaveLength(2);
        if (chosen !== fort) expect(title.split(chosen), title).toHaveLength(2);
      }
      if (card === 1178 && (archives || die === 3))
        expect(cue.sound).toBe(archives ? "run_success" : "run_stopped");
      if (die) {
        expect(cue.title).toContain(cardPresentationsById[1308]!.title);
        if (card === 323 && die === 1)
          expect(standalone.description).toBe(t("socialEngineering.rezOpportunity"));
        else expect(standalone.description).not.toBe(t("socialEngineering.rezOpportunity"));
      }
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={[event]} side={side} cardDetailsById={{}}
              cardPresentationsById={cardPresentationsById} displayMode="text-card"
              detailMode={detailMode} cardLanguage={locale} onFocusCard={() => {}} />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        expect(text).toContain(t("group.run", { server: fort }));
        expect(text.split(fort), text).toHaveLength(2);
        expect(text).toContain(source);
        checkOrder(text);
        if (card === 323) expect(text).toMatch(/(?:ICE|glace) 1/iu);
        expect(text).toContain(chosen);
        if ("ice" in result) expect(html).not.toContain('"' + result.ice + '"');
        if (archives) expect(text).toContain(t("details.activatedRunCompleted"));
        if (die) expect(text).toContain(cardPresentationsById[1308]!.title);
        if (die === 2 || die === 3)
          expect(text).not.toMatch(/automatisch passiert|passed automatically|passée automatiquement/iu);
      }
    }
  }
});


it.each(["de", "en", "fr"] as const)("keeps the active run after another run's end in %s", locale => {
  const { after } = socialChoice(0, false);
  const t = createTranslator({
    locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
  }) as unknown as ChronicleTranslate;
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(after, side);
    const original = view.publicEvents.at(-1)!;
    // Synthetic compound event. The earlier start is over, the current one is live.
    const opening: PublicGameEvent = {
      ...original,
      publicPayload: {
        ...original.publicPayload,
        resolvedEffects: [
          { kind: "start_run", visibility: "public", side: "runner", serverId: "rd",
            effectId: 10, runId: original.stateVersionBefore, endedRun: true },
          ...original.publicPayload.resolvedEffects!,
        ],
      },
    };
    const next: PublicGameEvent = {
      ...original, eventId: original.eventId + 1, type: "continue_run",
      stateVersionBefore: original.stateVersionAfter, stateVersionAfter: original.stateVersionAfter + 1,
      publicPayload: { actor: "runner", actionType: "continue_run", serverId: "hq", runDestination: "root" },
    };
    const cues = deriveOpponentActionCues({
      viewerSide: side, playerView: view, events: [opening], includeOwnActions: true, translate: t,
    });
    expect.soft(cues[0]?.sound).toBe("run_start");
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
        <ChroniclePanel events={[opening, next]} side={side} cardDetailsById={{}}
          displayMode="text-card" detailMode="simple" cardLanguage={locale} onFocusCard={() => {}} />
      </IntlProvider>,
    );
    const text = accessibleCreditText(html);
    expect(text).toContain(t("group.run", { server: t("server.hq") }));
    expect(text.split(t("server.hq")), text).toHaveLength(2);
    expect(text).toContain(t("event.groupedRunToRoot", { subject: "" }).split(":").at(-1)!.trim());
  }
});
