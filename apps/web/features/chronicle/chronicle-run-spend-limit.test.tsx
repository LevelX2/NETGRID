import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { expect, it } from "vitest";
import { runWithAccess, runWithBreaker, selectRunOption, spendLimitSetup } from "../../../../tests/fixtures/chronicle-run-spend-limit";
import { apply, choose, movement, offer } from "../../../../tests/maintenance-window/switchyard/fixture";
import { aubreyFixture, aubreyActivate, aubreyLaunch, driveAubreyRun } from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { addCardCounter } from "../../../../packages/engine/src/game/state/turn-flags-counters";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { installRunnerHardwareForTest, toRunnerTurn, v192CardReleaseGame } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { accessPresentationOwnsActionCue } from "../actions/access-presentation";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { coalesceActionCues, cueOwnsAction, deriveOpponentActionCues, filterActionCues } from "../../app/action-cues";
import { presentation } from "../../test-utils/chronicle-run-start";
import { chronicleChoiceProgressProjection } from "./model/chronicle-choice-progress";
import { formatChronicleEffectItems, formatChronicleEvent } from "./chronicle";

const cards = listPublicCardViews();
const modes = ["simple", "medium", "full"] as const;
const generic = /Auswahl aufgelöst|resolved a choice|résolu un choix/u;
const required = /Wie viele Credits|How many credits|Combien de crédits/u;
const declared = /angesagt|declared|Annonce de/u;
const amount = (n: number) => new RegExp("\\b" + n + "\\s+(?:Credits?|credits?|crédits?)\\b", "u");

function* views(initial: GameState, result: GameState) {
  const steps = result.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result));
  for (const side of ["corp", "runner"] as const) {
    const view = getPlayerView(result, side);
    const events = view.publicEvents.slice(-steps.length);
    expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const { cardPresentationsById: titles, translate: t } = ui;
      const source = titles[124]!.title;
      const slot = (position = 2) => t("details.namedRootSlot", { card: source, position });
      const fort = t("server.remote") + " 1";
      const cues = (event: PublicGameEvent) => deriveOpponentActionCues({
        viewerSide: side, playerView: view, events: [event], translate: t, includeOwnActions: true,
        contextByEventId: { [event.eventId]: { cardPresentationsById: titles, translate: t } },
      });
      yield { ...ui, events, view, side, locale, cues, titles, t, source, slot, fort };
    }
  }
}

it.each([0, 1, 5])("presents a mandatory public spending declaration of %i", value => {
  const { initial, opened } = spendLimitSetup();
  const result = choose(opened, "spend_" + value);
  for (const { show, events, render, cues, fort, source, slot, t, side, locale, titles } of views(initial, result)) {
    const [opening, response] = events;
    const prompt = show(opening!);
    expect(prompt.title).toMatch(required);
    expect(prompt.title).toContain(slot());
    expect(prompt.title.split(fort)).toHaveLength(2);
    const item = show(response!);
    expect(item.title).toMatch(declared);
    expect(item.title).toContain(slot());
    expect(item.title).toMatch(amount(value));
    expect(item.title).toContain(t("details.fortSequenceSuccess"));
    expect(item.title.split(fort)).toHaveLength(2);
    expect(show(response!, "r1").title).not.toContain(fort);
    expect(show(response!, "hq").title).toContain(fort);
    if (locale === "de")
      expect(formatChronicleEvent(response!, side, { cardPresentationsById: titles }).title).toBe(item.title);
    expect(cues(response!)[0]).toMatchObject({
      cardDefinitionId: 124, cardTitle: source, title: item.title, highlight: { kind: "run", serverId: "r1" },
    });
    for (const mode of modes) {
      const before = render([opening!], mode);
      expect(before).toMatch(required);
      expect(before.split(fort), before).toHaveLength(2);
      for (const window of [events, [response!]]) {
        const text = render(window, mode);
        expect(text).toMatch(declared);
        expect(text).toMatch(amount(value));
        expect(text.split(slot()), text).toHaveLength(2);
        expect(text.split(fort), text).toHaveLength(2);
        expect(text).not.toMatch(required);
        expect(text).not.toMatch(generic);
      }
    }
  }
});

it.each(["rez", "pass"] as const)("keeps the unseen upgrade out of the chronicle until rez (%s)", choice => {
  const { initial, opened } = spendLimitSetup({ hidden: true });
  const result = choice === "rez"
    ? choose(selectRunOption(opened, "obfuscated_rez_"), "spend_1") : choose(opened, "pass");
  for (const { events, t, source, slot, fort, render, show, cues } of views(initial, result)) {
    const action = events[1]!;
    expect(show(events[0]!).title).not.toContain(source);
    expect(show(action).title.split(fort)).toHaveLength(2);
    expect(cues(action)[0]!.title).toBe(show(action).title);
    expect(cues(action)[0]!.relatedCard).toBeUndefined();
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text).not.toMatch(generic);
      expect(text.split(fort), text).toHaveLength(2);
      if (choice === "pass") {
        expect(result.timingPoint).toBe("run.jack_out_window");
        expect(result.run?.successful).toBe(false);
        expect(action.publicPayload.runBecameSuccessful).toBeUndefined();
        expect(text).not.toContain(t("details.fortSequenceSuccess"));
        expect(text).not.toContain(source);
        expect(text).toMatch(/Startfenster|start-of-run window|fenêtre de début/u);
      } else {
        expect(text).toMatch(/gerezz|rezzed|Activation/u);
        expect(text.match(/4\s+(?:Credits|credits|crédits)/gu), text).toHaveLength(1);
        expect(text).toMatch(amount(1));
        expect(text.split(slot()), text).toHaveLength(3);
        expect(text).toMatch(declared);
      }
    }
  }
});

it.each(["Siren", "Switchyard"] as const)("shows confirmed success after passing %s without another window", card => {
  const { initial, opened } = spendLimitSetup({ copies: 0, siren: card === "Siren", move: card === "Switchyard" });
  const result = choose(opened, "pass");
  expect(result.run?.successful).toBe(true);
  for (const { events, fort, t, render, show, cues } of views(initial, result)) {
    const pass = events.at(-1)!;
    expect(pass.publicPayload.runBecameSuccessful).toBe(true);
    const success = t("details.fortSequenceSuccess");
    expect(show(pass).title.split(success)).toHaveLength(2);
    expect(cues(pass)[0]!.title.split(success)).toHaveLength(2);
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(success), text).toHaveLength(2);
      expect(text.split(fort), text).toHaveLength(2);
    }
  }
});

it.each([93, 703])("keeps the declaration ahead of the encounter with %i", ice => {
  const { initial, opened } = spendLimitSetup({ ice });
  const decision = choose(opened, "spend_3");
  const result = ice === 703 ? choose(decision, "decline") : decision;
  for (const { events, t, source, titles, fort, render, show, cues } of views(initial, result)) {
    const action = events[1]!;
    const title = show(action).title;
    expect(title).toMatch(declared);
    expect(title).toContain(source);
    expect(title).toContain(titles[ice]!.title);
    expect(title.indexOf(source)).toBeLessThan(title.indexOf(titles[ice]!.title));
    expect(cues(action)[0]).toMatchObject({ title, cardDefinitionId: 124 });
    expect(cues(action)[0]!.relatedCard).toBeUndefined();
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(fort), text).toHaveLength(2);
      expect(text).toContain(titles[ice]!.title);
      expect(text).toMatch(declared);
      expect(text).not.toMatch(required);
      const defender = titles[ice]!.title;
      const outcome = ice === 93
        ? t("details.iceRollPassed", { source: defender, roll: 6 })
        : t("details.encounterStrengthDeclined", { source: defender, strength: 4, amount: 1 });
      expect(text.split(outcome), text).toHaveLength(2);
    }
  }
});

it.each(["pass", "redirect", "enforce", "overload"] as const)(
  "closes simultaneous public offers on the same run (%s)", choice => {
    const { initial, opened } = spendLimitSetup(choice === "overload" ? { ice: 699 } : { siren: true });
    const answer = selectRunOption(opened, choice === "overload" ? "ice_strength_" :
      choice === "enforce" ? "obfuscated_" : choice);
    const result = choice === "redirect" ? answer : choose(answer, "spend_3");
    for (const { events, slot, fort, titles, t, render, source } of views(initial, result)) {
      const offered = t("details.spendLimitOffered", { source: slot() });
      for (const mode of modes) {
        const prompt = render([events[0]!], mode);
        expect(prompt).toContain(offered);
        expect(prompt.split(fort), prompt).toHaveLength(2);
        const text = render(events, mode);
        expect(text).not.toContain(offered);
        expect(text).not.toMatch(generic);
        expect(text).not.toMatch(required);
        expect(text).not.toMatch(/Entscheidung steht noch aus|decision is pending|décision est en attente/u);
        if (choice === "redirect") {
          expect(text).not.toContain(source);
          expect(text).toContain(titles[132]!.title);
        } else {
          expect(text).toMatch(declared);
          expect(text.split(fort), text).toHaveLength(2);
          if (choice === "enforce") expect(text).not.toContain(titles[132]!.title);
          if (choice === "overload") expect(text).toContain("+3");
          if (choice === "pass") expect(text).toContain(titles[132]!.title);
        }
      }
    }
  },
);

it("distinguishes an enforced declaration from a new mandatory one after moving ICE", () => {
  const { initial, opened } = spendLimitSetup({ move: true, copies: 2 });
  const options = opened.pendingChoice!.options.filter(o => o.id.startsWith("obfuscated_"));
  const enforced = choose(opened, options[1]!.id);
  const first = choose(enforced, "spend_4");
  const moved = choose(first, movement(first).id);
  const result = choose(moved, "spend_1");
  for (const { events, slot, fort, titles, render, show } of views(initial, result)) {
    expect(show(events[1]!).title).toContain(slot(3));
    expect(show(events[2]!).title.split(fort)).toHaveLength(2);
    for (const mode of modes) {
      const mid = render(events.slice(0, 4), mode);
      expect(mid).toMatch(required);
      expect(mid).toContain(slot(2));
      const text = render(events, mode);
      expect(text).not.toMatch(generic);
      expect(text).not.toMatch(required);
      expect(text).toMatch(amount(1));
      expect(text).toMatch(amount(4));
      expect(text.split(fort), text).toHaveLength(2);
      expect(text.split(titles[652]!.title), text).toHaveLength(2);
      expect(text.split(slot(3)), text).toHaveLength(3);
      expect(text.split(slot(2)), text).toHaveLength(2);
    }
  }
});

it("does not settle a prompt against a different copy, run, actor, action or window", () => {
  const { opened } = spendLimitSetup();
  const [prompt, result] = getPlayerView(choose(opened, "spend_1"), "runner").publicEvents.slice(-2);
  const declaration = result!.publicPayload.runSpendLimitDeclaration!;
  for (const patch of [
    { actor: "corp" }, { actionType: "continue_run" },
    ...[{ serverId: "hq" }, { sourceDefinitionId: 699 }, { sourceRootPosition: 2 },
      { runId: declaration.runId + 1 }].map(change => ({ runSpendLimitDeclaration: { ...declaration, ...change } })),
  ]) {
    const other = { ...result!, publicPayload: { ...result!.publicPayload, ...patch } } as PublicGameEvent;
    expect(chronicleChoiceProgressProjection([prompt!, other]).eventOverridesById[prompt!.eventId]).toBeUndefined();
  }
  expect(chronicleChoiceProgressProjection([prompt!, result!]).eventOverridesById[prompt!.eventId]!.publicPayload)
    .not.toHaveProperty("runSpendLimitRequest");
});

function finishAtIce(ice: 622 | 14, amount: number) {
  const { initial, opened } = spendLimitSetup({ ice, credits: ice === 622 ? Math.max(2, amount) : 8 });
  const declared = choose(opened, "spend_" + amount);
  const resolved = apply(declared, offer(declared, "runner", a => a.type === "continue_run"));
  if (ice === 622) return { initial, result: resolved };
  const redirected = choose(resolved, "server_archives");
  return { initial, result: apply(redirected, offer(redirected, "runner", a => a.type === "jack_out")) };
}

it.each([
  ["zero", 0, 0, 0],
  ["trash source", 3, 0, 3],
  ["fully spent", 3, 3, 0],
  ["partly spent", 4, 3, 1],
  ["partial loss", 6, 0, 4],
  ["empty pool", 1, 0, 0],
  ["empty pool", 2, 0, 0],
  ["redirect", 3, 0, 3],
] as const)("settles the run spending limit exactly once (%s)", (kind, announced, spent, lost) => {
  const redirected = kind === "redirect";
  const stopped = kind === "partial loss" || kind === "empty pool";
  const { initial, result } = redirected ? finishAtIce(14, announced)
    : stopped ? finishAtIce(622, announced)
    : spent ? runWithBreaker(announced) : runWithAccess(announced);
  const serverId = redirected ? "archives" : "r1";
  const shortfall = announced - spent;
  expect(result.runner.credits).toBe(initial.runner.credits - spent - lost - (stopped ? 2 : 0));
  for (const { events, side, titles, cues, view, t, source, fort, locale, render } of views(initial, result)) {
    const end = events.at(-1)!;
    expect(end.publicPayload.runSpendLimitSettlement).toMatchObject({
      serverId, sourceDefinitionId: 124, announced, spent, lostCredits: lost, shortfall,
    });
    expect(publicChronicleCardDefinitionIds(end)).toContain(124);
    const target = redirected ? t("server.archives") : fort;
    const items = (group?: string) => withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t, { runGroupServerId: group ?? null }).filter(i => i.id.endsWith(":run-spend-limit"));
    const full = items();
    expect(full).toHaveLength(1);
    const single = full[0]!;
    expect(single).toMatchObject({ visibility: "public", cardTitle: source, cardDefinitionId: 124 });
    expect(single.title).toContain(target);
    if (redirected) expect(single.title).not.toContain(fort);
    if (locale === "fr" && redirected) expect(single.title).toContain("après le piratage (Archives)");
    expect(items("hq")[0]!.title).toBe(single.title);
    const grouped = items(serverId)[0]!.title;
    expect(grouped).not.toContain(target);
    const outcome = !shortfall ? t("details.spendLimitNoLoss")
      : !lost ? t("details.spendLimitExhausted", { shortfall })
      : shortfall > lost ? t("details.spendLimitPartialLoss", { shortfall, lost })
      : t("details.spendLimitLoss", { lost });
    expect(grouped).toBe(t("details.spendLimitSummary", { source, announced, spent, outcome }));
    expect(grouped).toMatch(amount(announced));
    expect(grouped).toMatch(amount(spent));
    if (shortfall > 0) expect(grouped).toMatch(amount(shortfall));
    if (locale === "de" && kind === "empty pool")
      expect(grouped).toContain(announced === 1 ? "Es fehlt 1 Credit." : "Es fehlen 2 Credits.");
    if (lost > 0) expect(grouped).toMatch(amount(lost));
    if (locale === "de")
      expect(withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, undefined).filter(i => i.title === single.title)).toHaveLength(1);
    const visible = filterActionCues(coalesceActionCues(null, [], cues(end)),
      cue => !accessPresentationOwnsActionCue(cue.actionType)).queue;
    const receipts = visible.filter(cue => cue.title === single.title);
    expect(receipts).toHaveLength(1);
    expect(cueOwnsAction(receipts[0]!)).toBe(false);
    expect(receipts[0]).toMatchObject({ source: "system", cardDefinitionId: 124, cardTitle: source });
    expect(receipts[0]!.relatedCard).toBeUndefined();
    expect(deriveOpponentActionCues({
      viewerSide: side, events: [end], playerView: view, lastPresentedEventId: end.eventId,
      translate: t, contextByEventId: { [end.eventId]: { cardPresentationsById: titles, translate: t } },
    })).toEqual([]);
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(grouped), text).toHaveLength(2);
      expect(text.split(target), text).toHaveLength(2);
      expect(render([end], mode)).toContain(single.title);
      if (stopped) expect(text).toContain(titles[622]!.title);
      if (redirected) expect(text).toContain(titles[14]!.title);
      if (spent) expect(text).toContain(titles[629]!.title);
    }
  }
});

it("keeps the fort result, settlement and bonus offer after the same HQ access", () => {
  const initial = toRunnerTurn(v192CardReleaseGame("native-chronicle-sequence"));
  initial.runner.credits = 12;
  addRezzedCorpRootForTest(initial, 124, "hq", "limit");
  addRunnerHandCard(initial, "private-pirate", 174);
  addRunnerHandCard(initial, "extra-run-source", 335);
  installRunnerHardwareForTest(initial, 335);
  const start = apply(initial, offer(initial, "runner", a => a.type === "play_event" && a.source === "private-pirate"));
  let state = choose(start, "spend_3");
  for (const type of ["access_card", "decline_trash", "access_card"] as const)
    state = apply(state, offer(state, "runner", a => a.type === type));
  for (const { events, side, titles, cues, t, render } of views(initial, state)) {
    const end = events.at(-1)!;
    const items = (group?: string) => withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t, { runGroupServerId: group ?? null }).filter(i => i.category === "run");
    const standalone = items();
    expect(standalone.map(item => item.cardDefinitionId)).toEqual([174, 124, 335]);
    const visible = filterActionCues(coalesceActionCues(null, [], cues(end)),
      cue => !accessPresentationOwnsActionCue(cue.actionType)).queue;
    expect(visible.filter(c => !cueOwnsAction(c)).map(c => c.title)).toEqual(standalone.map(i => i.title));
    for (const mode of modes) {
      const text = render(events, mode);
      let previous = -1;
      // The panel displays the newest entry first, unlike the live cue queue.
      for (const item of items("hq").reverse()) {
        expect(text.split(item.title), text).toHaveLength(2);
        expect(text.indexOf(item.title), text).toBeGreaterThan(previous);
        previous = text.indexOf(item.title);
      }
    }
  }
});

it("settles the second Aubrey run before the next Corp turn starts in the same event", () => {
  const f = aubreyFixture();
  const income = addRezzedCorpRootForTest(f.state, 706, "r2", "income");
  f.state.corp.servers.find(s => s.id === "r2")!.label = "Remote 2";
  addCardCounter(f.state, income, "bit", 2);
  addRezzedCorpRootForTest(f.state, 124, "r1", "limit");
  const first = driveAubreyRun(aubreyLaunch(aubreyActivate(f)));
  const second = aubreyLaunch(first, "r1");
  const result = driveAubreyRun(choose(second, "spend_1"));
  expect(result.activeSide).toBe("corp");
  for (const { events, side, titles, render, locale, t, fort } of views(f.state, result)) {
    const end = events.at(-1)!;
    expect(end.publicPayload.nextTurnSide).toBe("corp");
    const start = end.publicPayload.resolvedEffects!.find(e => e.atTurnStart && e.sourceDefinitionId === 706)!;
    const settlementId = end.eventId + ":run-spend-limit";
    const incomeId = end.eventId + ":effect:" + start.effectId;
    for (const translate of locale === "de" ? [t, undefined] : [t]) {
      const items = withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, translate, { runGroupServerId: "r1" });
      const ids = items.map(i => i.id);
      expect(ids).toContain(settlementId);
      expect(ids.indexOf(incomeId)).toBeGreaterThan(ids.indexOf(settlementId));
    }
    const items = withChroniclePresentationForTest(end, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, titles, t, { runGroupServerId: "r1" });
    const bill = items.find(i => i.id === settlementId)!.title;
    for (const mode of modes) {
      const text = render(events, mode);
      expect(text.split(fort), text).toHaveLength(2);
      expect(text.split(bill), text).toHaveLength(2);
      expect(text, text).toContain(titles[706]!.title);
      expect(text.indexOf(titles[706]!.title), text).toBeLessThan(text.indexOf(bill));
    }
  }
});
