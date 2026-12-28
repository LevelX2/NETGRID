import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { bonusPosition } from "../../../../tests/fixtures/chronicle-bonus-run";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import {
  installRunnerHardwareForTest, keepOnlyCorpArchivesCards, moveCorpCardToArchives,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply, assertReplay, beginProgramme, finishRun, mainPosition, offer, resource, runOn,
} from "../../../../tests/chrysalid-matrix/headmaster/fixture";
import { hardwiredFixture } from "../../../../tests/chrysalid-matrix/hardwired-customization/fixture";
import * as rusty from "../../../../tests/chrysalid-matrix/rusty/fixture";
import * as mateo from "../../../../tests/chrysalid-matrix/mateo-apprentice-incompetent/fixture";
import * as jayne from "../../../../tests/chrysalid-matrix/jayne/fixture";
import { markusFixture, markusRun } from "../../../../tests/chrysalid-matrix/markus-sysop/fixture";
import { OpponentCueTitle } from "../actions/OpponentCueTitle";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { accessibleCreditText } from "../../test-utils/markup";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { formatChronicleEffectItems, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const catalog = listPublicCardViews();
type Start = (state: GameState) => GameState;

function attempt(state: GameState, start: Start, die: number) {
  if (!die) return start(state);
  state.runnerCyberPsychosis = { sourceDefinitionId: 1308, markers: 1 };
  for (let n = 0; n < 80; n++) {
    state.seed = "reserved-run-" + n;
    const after = start(state);
    if (getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload.resolvedEffects?.some(
      e => e.reason === "cyber_psychosis_run_die" && e.dieRoll === die,
    )) return after;
  }
  throw Error("missing_reserved_run_roll");
}

function check(
  state: GameState, start: Start, declared: string, sourceId: number | undefined, die: number, ordinal = 1,
  taxed = false,
) {
  const after = attempt(state, start, die);
  const target = die === 1 ? "hq" : die === 2 ? "rd" : declared;
  if (taxed) expect(after.runner.credits).toBe(state.runner.credits - 1);
  if (sourceId) expect(after.runner.clicks).toBe(state.runner.clicks);
  if (after.run) expect(after.run.attackedServerId).toBe(target);
  assertReplay(state, after);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(after, side);
    const event = view.publicEvents.at(-1)!;
    const p = event.publicPayload;
    expect(event.type).toBe("start_run");
    expect(p.serverId).toBe(target);
    if (!after.run) expect(p.result).toBe("ended");
    if (sourceId === 288 || sourceId === 335 || sourceId === 694) {
      expect(p.optionalBonusRunSourceDefinitionId).toBe(sourceId);
      expect(p.actionCostClicks).toBeUndefined();
      expect(p).not.toHaveProperty("bonusRunSource");
    } else expect(p.optionalBonusRunSourceDefinitionId).toBeUndefined();
    if (sourceId === 399 || sourceId === 1050) {
      expect(p).toMatchObject({ sourceDefinitionId: sourceId, abilityId: "gain_run_only_action" });
      expect(p).not.toHaveProperty("runOnlyActionSourceCardId");
      if (sourceId === 399) {
        expect(p.runSpendingCap).toBe(3);
        if (after.run) expect(after.run.runActionSpendingCap).toMatchObject({ limit: 3, spent: 0 });
      } else {
        expect(p.mandatoryRunSourceDefinitionId).toBe(sourceId);
        expect(p.runSpendingCap).toBeUndefined();
      }
    }
    if (taxed) expect(p.runCreditPayments).toMatchObject([
      { purpose: "startTax", amount: 1, poolCredits: 1, causeDefinitionIds: [544] },
    ]);
    if (sourceId === 1061) expect(p).toMatchObject({
      distinctFortRunServerId: declared, distinctFortRunOrdinal: ordinal, distinctFortRunRemaining: 3 - ordinal,
    });
    if (sourceId === 1065) expect(p.storedAccessTrashServerId).toBe(declared);
    if (sourceId === 1062) expect(p.resourceSacrificeRemoteRun?.serverId).toBe(declared);
    if (sourceId === 1059) expect(p.strengthMarkerCentralRun?.serverId).toBe(declared);
    if (sourceId === 1064) expect(p.resolvedEffects).toContainEqual(expect.objectContaining({
      kind: "start_run", reason: "restricted_run_nontrace_damage_started",
      serverId: declared, runId: event.stateVersionAfter,
    }));
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const ids = publicChronicleCardDefinitionIds(event);
      const cards = Object.fromEntries(catalog.filter(c => ids.includes(c.cardDefinitionId)).map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const ctx = { translate: t, cardPresentationsById: cards };
      const label = (id: string) => id.startsWith("r") && id !== "rd"
        ? t("server.remote") + " " + id.slice(1) : t("server." + id);
      function verify(text: string, grouped: boolean) {
        expect(text).not.toContain(t("entry.card", { title: t("card.unknown") }));
        expect(text.split(label(target)), text).toHaveLength(2);
        if (grouped) expect(text).toContain(t("group.run", { server: label(target) }));
        if (target !== declared) expect(text.split(label(declared)), text).toHaveLength(2);
        const source = sourceId === undefined ? undefined : cards[sourceId]!.title;
        if (taxed) {
          const tax = cards[544]!.title;
          const debit = t("event.breakerPaymentPoolOnly", { amount: 1 }).replace(/\.$/u, "");
          expect(text.split(tax), text).toHaveLength(2);
          expect(text.split(debit), text).toHaveLength(2);
          expect(text.indexOf(debit), text).toBeGreaterThan(text.indexOf(tax));
          expect(text.indexOf(source!), text).toBeGreaterThan(text.indexOf(debit));
        }
        if (source) expect(text).toContain(source);
        else expect(text).not.toMatch(/Wilson|Link/u);
        if (sourceId === 399 || sourceId === 1050) {
          expect(text.split(source!), text).toHaveLength(2);
          if (sourceId === 399) {
            expect(text).toMatch(/Zusatzaktion|extra action|action supplémentaire/u);
            expect(text).toMatch(/3 .*?(?:Icebreaker|icebreaker|brise-glaces).*?Link/iu);
            expect(text).not.toMatch(/Pflichtaktion|required run action|piratage obligatoire/u);
          } else {
            expect(text).toMatch(/Pflichtaktion|required run action|piratage obligatoire/u);
            expect(text).not.toMatch(/Wilson|Link/u);
          }
        }
        if (sourceId === 288 || sourceId === 335 || sourceId === 694) {
          expect(text.split(source!), text).toHaveLength(2);
          expect(text).toMatch(/Bonus-Run|bonus run|piratage bonus/iu);
          expect(text).toMatch(/ohne Aktion|without (?:using |spending )?an action|sans (?:utiliser |dépenser )?d.action/iu);
        }
        if (sourceId === 1064) expect(text).toMatch(/Trace-Subroutinen sind ausgenommen|except for traces|sauf les routines de Trace/u);
        if (sourceId === 1062) expect(text).toMatch(/Agenden aber gestohlen|agendas can still be stolen|les Agendas peuvent être volés/u);
        if (sourceId === 1059 && p.strengthMarkerCentralRun?.stage === "spent")
          expect(text).toMatch(/ohne Stehlen oder Trash|without stealing or trashing|sans voler ni effacer/u);
        if (sourceId === 1061) {
          expect(text).toContain(String(ordinal));
          expect(text).toContain(String(3 - ordinal));
        }
        if (die) {
          const roll = cards[1308]!.title;
          expect(text.split(roll), text).toHaveLength(2);
          if (source) expect(text.indexOf(roll), text).toBeGreaterThan(text.indexOf(source));
          if (die === 3) expect(text).toContain(t("details.cyberPsychosisJackOut", { source: roll, die }));
          if (p.resolvedEffects?.some(e => e.reason === "negative_installed_breaker_trashed")) {
            const trash = t("details.negativeInstalledBreakerTrashed", {
              source: cards[1059]!.title, breaker: cards[597]!.title,
            }).replace(/\.$/u, "");
            expect(text.indexOf(trash), text).toBeGreaterThan(text.indexOf(cards[597]!.title));
            expect(text.indexOf(roll), text).toBeGreaterThan(text.indexOf(trash));
            expect(text.split(trash), text).toHaveLength(2);
            expect(text).not.toMatch(/aufgefrischt|refreshed|renouvelés/iu);
          }
        }
        if (p.runBecameSuccessful && !after.run)
          expect(text).toContain(t("details.activatedRunCompleted"));
      }
      const item = formatChronicleEvent(event, side, ctx);
      const { title } = item;
      if (!sourceId && !die) {
        expect(item.cardTitle).toBeUndefined();
        expect(item.cardDefinitionId).toBeUndefined();
        expect(formatChronicleEvent(event, side, { cardPresentationsById: cards }).cardTitle).toBeUndefined();
      }
      if ((sourceId === 399 || sourceId === 1050) && item.visibility === "public") {
        expect(item.cardTitle).toBe(cards[sourceId]!.title);
        expect(item.cardDefinitionId).toBe(sourceId);
      }
      verify(title, false);
      expect(formatChronicleEvent(event, side, { ...ctx, runGroupServerId: "r7" }).title).toBe(title);
      if (target !== declared)
        expect(formatChronicleEvent(event, side, { ...ctx, runGroupServerId: declared }).title).toBe(title);
      if (locale === "de" && (sourceId || die || !after.run))
        expect(formatChronicleEvent(event, side, { cardPresentationsById: cards }).title).toBe(title);
      const cue = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [event], translate: t, includeOwnActions: true,
        contextByEventId: { [event.eventId]: ctx },
      })[0]!;
      expect(cue.title).toBe(title);
      if (!sourceId && !die) expect(cue.cardTitle).toBeUndefined();
      if (p.optionalBonusRunSourceDefinitionId !== undefined && cue.visibility === "public") {
        expect(cue.cardDefinitionId).toBe(sourceId);
        expect(cue.cardTitle).toBe(cards[sourceId!]!.title);
      }
      expect(cue.sound).toBe(after.run ? "run_start" : p.runBecameSuccessful ? "run_success" : "run_stopped");
      for (const detailMode of ["simple", "medium", "full"] as const) {
        verify(accessibleCreditText(renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={[event]} side={side} displayMode="text-card" detailMode={detailMode}
              cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
          </IntlProvider>,
        )), true);
      }
    }
  }
  return after;
}

it.each([399, 1050].flatMap(id => [0, 1, 3].map(die => ({ id, die }))))(
  "identifies run-only grant $id before die $die without a regular action", ({ id, die }) => {
    const f = hardwiredFixture({ clicks: 0, installed: id === 1050 });
    const source = id === 399 ? resource(f.state, id, "limited") : f.source!;
    const after = check(f.state, s => apply(s, offer(s, "runner", a =>
      a.type === "start_run" && a.source === source && a.payload?.serverId === "rd")), "rd", id, die);
    expect(after.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn).toContain(source);
  },
);

it("keeps the grant on immediate success but leaves the regular run unbound", () => {
  const { state } = mainPosition("limited-archive");
  state.runner.clicks = 1;
  keepOnlyCorpArchivesCards(state, []);
  const source = resource(state, 399, "limited");
  const regular = check(state, s => apply(s, offer(s, "runner", a =>
    a.type === "start_run" && a.source === "basic_action" && a.payload?.serverId === "archives")),
    "archives", undefined, 0);
  expect(regular.runner.clicks).toBe(0);
  expect(regular.runnerTurnFlags?.runOnlyActionUsedSourceIdsThisTurn ?? []).not.toContain(source);
  const started = check(state, s => apply(s, offer(s, "runner", a =>
    a.type === "start_run" && a.source === source && a.payload?.serverId === "archives")),
    "archives", 399, 0);
  expect(started.run).toBeUndefined();
  expect(started.eventLog.at(-1)!.publicPayload.runBecameSuccessful).toBe(true);
});


it.each([288, 335, 694].flatMap(id => [0, 1, 3].map(die => ({ id, die }))))(
  "identifies the optional bonus run from $id before die $die", ({ id, die }) => {
    const state = bonusPosition(id);
    expect(state.runnerTurnFlags?.bonusRunPending).toBe(true);
    keepOnlyCorpArchivesCards(state, []);
    const after = check(state, s => apply(s, offer(s, "runner", a =>
      a.type === "start_run" && a.payload?.bonusRunSource === id && a.payload?.optionalBonusRun === true &&
      a.payload.serverId === "archives")), "archives", id, die);
    expect(after.runnerTurnFlags?.bonusRunPending).toBe(false);
    expect(after.runnerTurnFlags?.runEndBonusRun).toBeUndefined();
    expect(after.eventLog.at(-1)?.publicPayload.runEndBonusRunOfferDefinitionId).toBeUndefined();
    if (id === 335) expect(after.runnerTurnFlags?.successfulRunExtraRunUsedThisTurn).toBe(true);
  },
);

it.each([false, true])("links only public grants alongside a protected Archives breach, second offer %s", second => {
  const state = bonusPosition(288);
  if (second) {
    addRunnerHandCard(state, "extra-run-source", 335);
    installRunnerHardwareForTest(state, 335);
  }
  const hidden = moveCorpCardToArchives(state, 596, false);
  keepOnlyCorpArchivesCards(state, [hidden]);
  const after = apply(state, offer(state, "runner", a =>
    a.type === "start_run" && a.payload?.bonusRunSource === 288 && a.payload.serverId === "archives"));
  assertReplay(state, after);
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(after, side);
    const event = view.publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      optionalBonusRunSourceDefinitionId: 288, hiddenZoneBarrier: true,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const card = catalog.find(c => c.cardDefinitionId === 288)!;
      const source = card.localizations?.[locale]?.title ?? card.title;
      const hardware = catalog.find(c => c.cardDefinitionId === 335)!;
      const next = hardware.localizations?.[locale]?.title ?? hardware.title;
      const cards = { 288: { title: source }, 335: { title: next }, 596: { title: "PRIVATE" } };
      expect(event.publicPayload.runEndBonusRunOfferDefinitionId).toBe(second ? 335 : undefined);
      const ctx = {
        translate: t, cardPresentationsById: cards,
        cardTitle: "PRIVATE", cardText: "PRIVATE", cardDetailLines: ["PRIVATE"],
      };
      const item = formatChronicleEvent(event, side, ctx);
      expect(item.visibility).toBe("redacted");
      expect(item.title).toContain(source);
      expect(item.cardDefinitionId).toBeUndefined();
      expect(JSON.stringify(item)).not.toContain("PRIVATE");
      const cues = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [event], translate: t, includeOwnActions: true,
        contextByEventId: { [event.eventId]: ctx },
      });
      const cue = cues[0]!;
      expect(cues).toHaveLength(second ? 2 : 1);
      if (second) {
        expect(cues[1]).toMatchObject({
          visibility: "public", cardDefinitionId: 335, cardTitle: next,
          title: t("details.bonusRunOffered", { source: next }),
        });
        expect(JSON.stringify(cues[1])).not.toContain("PRIVATE");
      }
      expect(cue.visibility).toBe("redacted");
      expect(JSON.stringify(cue)).not.toContain("PRIVATE");
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={[event]} side={side} displayMode="text-card" detailMode={detailMode}
              cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
            <OpponentCueTitle cue={cue} card={null} previewCard={null}
              displayMode="text-card" onFocusCard={() => {}} />
          </IntlProvider>,
        );
        expect(html).not.toContain("PRIVATE");
        expect(html).not.toContain(hidden);
        expect(html.match(/class="chronicleCardName/g) ?? []).toHaveLength(second ? 3 : 2);
      }
      expect(cue.cardDefinitionId).toBe(288);
      expect(cue.cardTitle).toBe(source);
    }
  }
});

it("distinguishes a limited action from the follow-up hardware on immediate success", () => {
  const { state } = mainPosition("two-grant-sources");
  addRunnerHandCard(state, "extra-run-source", 335);
  installRunnerHardwareForTest(state, 335);
  keepOnlyCorpArchivesCards(state, []);
  const source = resource(state, 399, "limited");
  const started = check(state, s => apply(s, offer(s, "runner", a =>
    a.type === "start_run" && a.source === source && a.payload?.serverId === "archives")),
    "archives", 399, 0);
  expect(started.run).toBeUndefined();
  expect(started.runnerTurnFlags?.successfulRunExtraRunPending).toBe(true);
  expect(started.eventLog.at(-1)!.publicPayload.runEndBonusRunOfferDefinitionId).toBe(335);
});

it("binds the three programme actions to distinct declared forts", () => {
  const f = mainPosition("three-forts");
  const one = check(beginProgramme(f.state), s => runOn(s, "archives"), "archives", 1061, 0);
  const two = check(finishRun(one), s => runOn(s, "hq"), "hq", 1061, 0, 2);
  const three = check(finishRun(two), s => runOn(s, "rd"), "rd", 1061, 0, 3);
  assertReplay(f.state, three);
});

function reservedRolls(...dice: number[]) {
  return [
    ...dice.map(die => ({ die, taxed: false })),
    { die: 1, taxed: true },
    { die: 3, taxed: true },
  ];
}

function checkReservation(
  state: GameState, start: Start, declared: string, source: number, { die, taxed }: { die: number; taxed: boolean },
) {
  if (taxed) addRezzedCorpRootForTest(state, 544, source === 1062 ? "r2" : "r1", "start-tax");
  return check(state, start, declared, source, die, 1, taxed);
}

it.each(reservedRolls(1, 3, 5))("keeps the programme declaration before die $die (tax $taxed)", roll => {
  checkReservation(beginProgramme(mainPosition().state), s => runOn(s, "archives"), "archives", 1061, roll);
});

it.each(reservedRolls(0, 1, 2, 3))("identifies the stored trash action before die $die (tax $taxed)", roll => {
  checkReservation(rusty.bank(rusty.position().state), s => rusty.spend(s, "rd"), "rd", 1065, roll);
});

it.each(reservedRolls(0, 2, 3))("keeps the damage restriction on the paid action before die $die (tax $taxed)", roll => {
  const f = mateo.position();
  checkReservation(mateo.bank(f.state, f.hardware), s => mateo.run(s, "archives"), "archives", 1064, roll);
});

it.each([0, 1, 3])("keeps the ordinary start and die %i in the same entry", die => {
  check(mateo.position().state, s => mateo.run(s, "archives", false), "archives", undefined, die);
});

it.each(reservedRolls(0, 1, 3))("identifies both central marker actions before die $die (tax $taxed)", roll => {
  const f = markusFixture();
  const ready = apply(f.state, offer(f.state, "runner", a =>
    a.payload?.runnerAbility === "bank_strength_marker_central_run" && a.payload.targetCardId === f.breaker));
  checkReservation(ready, s => apply(s, offer(s, "runner", a =>
    a.payload?.strengthMarkerStoredGrant === true && a.payload.serverId === "rd")), "rd", 1059, roll);
  if (roll.taxed && roll.die === 3) {
    const rig = getPlayerView(f.state, "runner").own.rig!;
    f.state.cardInstances[f.breaker]!.strengthModifier -= rig.find(c => c.instanceId === f.breaker)!.strength!;
  }
  const after = checkReservation(f.state, s => markusRun(s, f.markus, f.breaker), "rd", 1059, roll);
  if (roll.taxed && roll.die === 3) expect(after.runner.heap).toContain(f.breaker);
});

it.each(reservedRolls(0, 1, 3))("identifies both remote resource actions before die $die (tax $taxed)", roll => {
  const f = jayne.jayneFixture({ otherResource: true });
  const remote = f.state.corp.servers.find(s => s.root.includes(f.remoteCard!))!.id;
  const ready = apply(f.state, offer(f.state, "runner", a =>
    a.payload?.runnerAbility === jayne.BANK && a.payload.targetCardId === f.sacrificed));
  checkReservation(ready, s => apply(s, offer(s, "runner", a =>
    a.payload?.resourceSacrificeStoredGrant === true && a.payload.serverId === remote)), remote, 1062, roll);
  checkReservation(f.state, s => apply(s, offer(s, "runner", a =>
    a.payload?.runnerAbility === jayne.RUN && a.payload.targetCardId === f.sacrificed && a.payload.serverId === remote)),
    remote, 1062, roll);
});

it("waits for Chiba before applying the marker and spending the reserved action", () => {
  const f = markusFixture();
  const bank = "reserved-chiba";
  addRunnerHandCard(f.state, bank, 191);
  const state = apply(f.state, offer(f.state, "runner", a => a.type === "install_card" && a.source === bank));
  addRezzedCorpRootForTest(state, 544, "r1", "start-tax");
  state.runner.credits = 1;
  const start = (s: GameState) => markusRun(s, f.markus, f.breaker);
  const pending = start(state);
  expect(pending.run).toBeUndefined();
  expect(pending.cardInstances[f.breaker]).toEqual(state.cardInstances[f.breaker]);
  const supported = apply(pending, offer(pending, "runner", a => a.source === bank));
  const started = check(supported, start, "rd", 1059, 0, 1, true);
  assertReplay(state, started);
  for (const side of ["corp", "runner"] as const) {
    const [opening, support, final] = getPlayerView(started, side).publicEvents.slice(-3);
    expect(opening!.publicPayload.runnerCostPenaltySupportWindowOpened).toBe(true);
    expect(opening!.publicPayload.runCreditPayments).toBeUndefined();
    expect(opening!.publicPayload.strengthMarkerCentralRun).toBeUndefined();
    expect(support!.publicPayload.runCreditPayments).toBeUndefined();
    expect(final!.publicPayload.strengthMarkerCentralRun).toMatchObject({
      sourceDefinitionId: 1059, breakerDefinitionId: 597, serverId: "rd",
    });
    expect(final!.publicPayload.strengthMarkerCentralRun?.stage).toBeUndefined();
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(catalog.map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const title = formatChronicleEvent(opening!, side, { translate: t, cardPresentationsById: cards }).title;
      expect(title).not.toContain(cards[1059]!.title);
      expect(title).not.toContain(cards[597]!.title);
      expect(title).not.toContain(cards[544]!.title);
    }
  }
});

it("trashes the breaker at negative strength before the run die interrupts the action", () => {
  const f = markusFixture({ agenda: true });
  const rig = getPlayerView(f.state, "runner").own.rig!;
  f.state.cardInstances[f.breaker]!.strengthModifier -= rig.find(c => c.instanceId === f.breaker)!.strength!;
  const after = check(f.state, s => markusRun(s, f.markus, f.breaker), "rd", 1059, 3);
  expect(after.runner.heap).toContain(f.breaker);
  const event = getPlayerView(after, "runner").publicEvents.at(-1)!;
  expect(event.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({
    reason: "negative_installed_breaker_trashed", cardDefinitionId: 597, amount: -1,
  }));
  const cards = Object.fromEntries(catalog.map(c => [c.cardDefinitionId, c]));
  const t = createTranslator({ locale: "de", messages: de, namespace: "Chronicle" }) as unknown as ChronicleTranslate;
  for (const translate of [t, undefined])
    expect(withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", cards, translate).map(item => item.title).join(" "))
      .not.toContain("aufgefrischt");
});
