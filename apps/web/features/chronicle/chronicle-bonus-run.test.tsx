import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply, assertReplay, beginProgramme, finishRun, mainPosition, offer, runOn } from "../../../../tests/chrysalid-matrix/headmaster/fixture";
import { runnerBid } from "../../../../tests/maintenance-window/return-channel/fixture";
import { hotPlugFixture } from "../../../../tests/cards/hot-plug-bay/fixture";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { addCorpCardToHqForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { ReadingPosition } from "../match-rail/reading-position";
import { chronicleRunGroupFromEvent } from "./model/grouping";
import { installRunnerHardwareForTest, keepOnlyCorpArchivesCards, putCorpRootInRemote } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { normalMaintenanceRewardFixture } from "../../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { bonusPosition } from "../../../../tests/fixtures/chronicle-bonus-run";
import { accessibleCreditText, markupElementTexts } from "../../test-utils/markup";
import { coalesceActionCues, cueOwnsAction, deriveOpponentActionCues, filterActionCues } from "../../app/action-cues";
import { accessPresentationOwnsActionCue } from "../actions/access-presentation";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { formatChronicleEffectItems, formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const messages = { de, en, fr };
const catalog = listPublicCardViews();
const reasons = [
  { id: 288, both: false, source: 288 },
  { id: 335, both: false, source: 335 },
  { id: 694, both: false, source: 694 },
  { id: 288, both: true, source: 335 },
] as const;

it.each(reasons)("opens exactly one decision from $source after $id and binds the decline", ({ id, both, source }) => {
  const state = bonusPosition(id, both);
  const ability = source === 335 ? "decline_successful_run_extra_run" : "decline_optional_bonus_run";
  const actions = getLegalActions(state, "runner");
  expect(actions.filter(a => a.type === "trigger_ability").map(a => a.payload?.runnerAbility)).toEqual([ability]);
  expect([...new Set(actions.filter(a => a.type === "start_run").map(a => a.payload?.bonusRunSource))]).toEqual([source]);
  const after = apply(state, offer(state, "runner", a => a.payload?.runnerAbility === ability));
  assertReplay(state, after);
  expect(after.runner.clicks).toBe(state.runner.clicks);
  expect(after.runnerTurnFlags?.bonusRunPending).toBe(false);
  expect(after.runnerTurnFlags?.runEndBonusRun).toBeUndefined();
  expect(after.runnerTurnFlags?.maintenanceBonusRunSource).toBeUndefined();
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(after, side);
    const opened = view.publicEvents.at(-2)!;
    const declined = view.publicEvents.at(-1)!;
    const p = opened.publicPayload;
    expect(p.optionalBonusRunSourceDefinitionId).toBeUndefined();
    expect(p.runEndBonusRunOfferDefinitionId).toBe(id === 694 ? undefined : source);
    expect(p.normalMaintenanceRunSourceDefinitionId).toBe(id === 694 ? source : undefined);
    expect(declined.publicPayload.bonusRunDecline).toEqual({ sourceDefinitionId: source, afterRun: id !== 694 });
    expect(declined.publicPayload.runEndBonusRunOfferDefinitionId).toBeUndefined();
    expect(declined.publicPayload.optionalBonusRunSourceDefinitionId).toBeUndefined();
    const events = view.publicEvents.slice(id === 694 ? -2 : -3);
    const ids = events.flatMap(publicChronicleCardDefinitionIds);
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const cards = Object.fromEntries(catalog.filter(c => ids.includes(c.cardDefinitionId)).map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const ctx = { translate: t, cardPresentationsById: cards };
      const title = cards[source]!.title;
      const decision = t("details.bonusRunOffered", { source: title });
      const decline = formatChronicleEvent(declined, side, ctx);
      expect(decline.title).toContain(title);
      expect(decline.title).toMatch(/verzichtet|declined|refusé/u);
      expect(decline.cardDefinitionId).toBe(source);
      if (locale === "de")
        expect(formatChronicleEvent(declined, side, { cardPresentationsById: cards }).title).toBe(decline.title);
      const offerItems = [formatChronicleEvent(opened, side, ctx), ...withChroniclePresentationForTest(opened, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, t)];
      expect(offerItems.filter(i => i.title.includes(decision))).toHaveLength(1);
      const cues = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [opened, declined], includeOwnActions: true, translate: t,
        contextByEventId: { [opened.eventId]: ctx, [declined.eventId]: ctx },
      });
      expect(cues.filter(c => c.title.includes(decision))).toHaveLength(1);
      if (id !== 694) {
        const queued = coalesceActionCues(null, [], cues);
        const shown = filterActionCues(queued, cue => !accessPresentationOwnsActionCue(cue.actionType));
        expect(shown.queue.filter(c => c.title.includes(decision))).toHaveLength(1);
        expect(cueOwnsAction(shown.queue.find(c => c.title.includes(decision))!)).toBe(false);
        expect(cueOwnsAction(shown.queue.find(c => c.eventId === declined.eventId)!)).toBe(true);
      }
      expect(cues.find(c => c.eventId === declined.eventId)).toMatchObject({
        title: decline.title, cardDefinitionId: source, cardTitle: title,
      });
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
            <ChroniclePanel events={events} side={side} displayMode="text-card" detailMode={detailMode}
              cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}} />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        expect(text.split(decision), text).toHaveLength(2);
        const titles = markupElementTexts(html, "strong").join(" ");
        expect(titles.split(title), titles).toHaveLength(source === 288 ? 4 : 3);
        expect(text.match(/verzichtet|declined|refusé/gu), text).toHaveLength(1);
        if (both) expect(titles.split(cards[288]!.title), titles).toHaveLength(2);
        if (id !== 694) expect(text.split(t("group.run", { server: t("server.rd") })), text).toHaveLength(2);
      }
    }
  }
});

function checkDeferredOffer(state: Parameters<typeof getPlayerView>[0], source: 288 | 335) {
  for (const side of ["runner", "corp"] as const) {
    const view = getPlayerView(state, side);
    const event = view.publicEvents.at(-2)!;
    expect(event.publicPayload.runEndBonusRunOfferDefinitionId).toBe(source);
    expect(view.publicEvents.at(-1)!.publicPayload.bonusRunDecline).toEqual({ sourceDefinitionId: source, afterRun: true });
    const runIndex = view.publicEvents.map(chronicleRunGroupFromEvent).map(Boolean).lastIndexOf(true);
    expect(runIndex).toBeGreaterThanOrEqual(0);
    const events = view.publicEvents.slice(runIndex);
    const run = chronicleRunGroupFromEvent(events[0]!)!;
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const ids = events.flatMap(publicChronicleCardDefinitionIds);
      const cards = Object.fromEntries(catalog.filter(c => ids.includes(c.cardDefinitionId)).map(c => [
        c.cardDefinitionId, { title: c.localizations?.[locale]?.title ?? c.title },
      ]));
      const decision = t("details.bonusRunOffered", { source: cards[source]!.title });
      expect(decision).toMatch(/Entscheidung offen|decision pending|décision en attente/iu);
      const cues = deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [event], translate: t,
        contextByEventId: { [event.eventId]: { cardPresentationsById: cards } },
      });
      expect(cues.filter(c => c.title === decision)).toHaveLength(1);
      const panel = (closed: boolean) => accessibleCreditText(renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
          <ChroniclePanel events={events} side={side} displayMode="text-card" detailMode="simple"
            cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={cards} onFocusCard={() => {}}
            rail={{ header: () => null, collapsed: false, reading: new ReadingPosition("top"),
              groups: [new Set(closed ? [run.key] : []), () => {}] }} />
        </IntlProvider>,
      ));
      const text = panel(false);
      expect(text.split(decision), text).toHaveLength(2);
      expect(text).toMatch(/verzichtet|declined|refusé/iu);
      const closed = panel(true);
      expect(closed).not.toContain(decision);
      expect(closed).not.toMatch(/verzichtet|declined|refusé/iu);
    }
  }
}

it.each([false, true])("waits for the Hot-Plug Bay requirement, unavailable %s", blocked => {
  const f = hotPlugFixture(false, "Filter", false, "AutoCyph™ Prototype");
  if (blocked) f.state.cardInstances[f.ice]!.definitionId = 453;
  addRunnerHandCard(f.state, "all-nighter", 288);
  keepOnlyCorpArchivesCards(f.state, []);
  let state = apply(f.state, offer(f.state, "runner", a =>
    a.type === "play_event" && a.source === "all-nighter" && a.payload?.serverId === "hq"));
  state = apply(state, offer(state, "corp", a => a.type === "rez_ice" && a.source === f.ice));
  state = apply(state, offer(state, "runner", a => a.type === "install_card" && a.payload?.cardId === f.program));
  for (let n = 0; state.run && n < 12; n++) {
    if (state.trace?.status === "corp_bid") {
      state = runnerBid(state, 0);
      continue;
    }
    const actions = getLegalActions(state, state.activeSide);
    const action = ["jack_out", "resolve_subroutine", "continue_run", "decline_rez", "decline_trash", "access_card"]
      .map(type => actions.find(a => a.type === type)).find(a => a !== undefined);
    if (!action) throw Error("missing_hot_plug_exit");
    state = apply(state, action);
  }
  expect(state.run).toBeUndefined();
  assertReplay(f.state, state);
  if (blocked) expect(state.runnerTurnFlags!.runnerRunLockCreditCost).toBe(2);
  const actions = getLegalActions(state, "runner");
  expect(actions.map(a => a.payload?.requiredInstallRun)).toEqual(
    blocked ? ["unavailable"] : expect.arrayContaining(["start"]),
  );
  expect(actions.every(a => a.payload?.requiredInstallRun)).toBe(true);
  const completed = apply(state, offer(state, "runner", a => blocked
    ? a.payload?.requiredInstallRun === "unavailable"
    : a.payload?.requiredInstallRun === "start" && a.payload.serverId === "archives"));
  const ready = finishRun(completed);
  const decline = offer(ready, "runner", a => a.payload?.runnerAbility === "decline_optional_bonus_run");
  const declined = apply(ready, decline);
  assertReplay(f.state, declined);
  expect(state.runnerTurnFlags?.runEndBonusRun).toEqual({ sourceDefinitionId: 288 });
  expect(ready.runnerTurnFlags?.runEndBonusRun?.openedAtStateVersion).toBe(ready.stateVersion);
  checkDeferredOffer(declined, 288);
  expect(declined.eventLog.filter(e => e.publicPayload.runEndBonusRunOfferDefinitionId !== undefined)).toHaveLength(1);
  expect(state.eventLog.at(-1)!.publicPayload.runEndBonusRunOfferDefinitionId).toBeUndefined();
});

it.each([false, true])("defers the decision while Headmaster requires other forts, tax %s", tax => {
  const { state } = mainPosition("deferred-successful-run");
  if (tax) {
    addCorpCardToHqForTest(state, 544, "programme-tax");
    const id = putCorpRootInRemote(state, 544);
    state.cardInstances[id]!.rezzed = state.cardInstances[id]!.faceup = true;
    state.runner.credits = 2;
  }
  keepOnlyCorpArchivesCards(state, []);
  addRunnerHandCard(state, "bodyweight", 335);
  installRunnerHardwareForTest(state, 335);
  const first = finishRun(runOn(beginProgramme(state), "archives"));
  assertReplay(state, first);
  expect(first.runnerTurnFlags?.successfulRunExtraRunPending).toBe(true);
  if (!tax) {
    const forced = getLegalActions(first, "runner");
    expect(forced.length).toBeGreaterThan(0);
    expect(forced.every(a => a.payload?.distinctFortRunSequenceRun)).toBe(true);
    // Isolate forfeiture from the unrelated forced-run execution defect.
    first.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  } else expect(first.runner.credits).toBe(0);
  const ready = apply(first, offer(first, "runner", a => a.type === "trigger_ability"));
  assertReplay(first, ready);
  expect(getLegalActions(ready, "runner").map(a => a.payload?.runnerAbility)).toEqual(["decline_successful_run_extra_run"]);
  expect(first.eventLog.at(-1)!.publicPayload.runEndBonusRunOfferDefinitionId).toBeUndefined();
  const declined = apply(ready, offer(ready, "runner", a => a.payload?.runnerAbility === "decline_successful_run_extra_run"));
  assertReplay(tax ? state : first, declined);
  checkDeferredOffer(declined, 335);
});

it("states that the maintenance decision is pending even if a run lock leaves only decline", () => {
  const f = normalMaintenanceRewardFixture(1);
  f.state.runnerTurnFlags!.runnerRunLockCreditCost = 2;
  const state = apply(f.state, offer(f.state, "runner", a => a.type === "repair_card" && a.source === f.targets[0]));
  const actions = getLegalActions(state, "runner");
  expect(actions.map(a => a.payload?.runnerAbility)).toEqual(["decline_optional_bonus_run"]);
  assertReplay(f.state, apply(state, actions[0]!));
  for (const locale of ["de", "en", "fr"] as const) {
    const t = createTranslator({
      locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
    }) as unknown as ChronicleTranslate;
    const event = getPlayerView(state, "corp").publicEvents.at(-1)!;
    const item = formatChronicleEvent(event, "corp", { translate: t, cardPresentationsById: { 694: { title: "Back Online" } } });
    expect(item.title).toContain("Back Online");
    expect(item.title).toMatch(/Entscheidung offen|decision pending|décision en attente/iu);
  }
});
