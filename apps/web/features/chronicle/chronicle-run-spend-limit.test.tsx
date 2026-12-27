import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, PublicGameEvent } from "@netgrid/shared";
import { expect, it } from "vitest";
import { selectRunOption, spendLimitSetup } from "../../../../tests/fixtures/chronicle-run-spend-limit";
import { choose, movement } from "../../../../tests/maintenance-window/switchyard/fixture";
import { deriveOpponentActionCues } from "../../app/action-cues";
import { presentation } from "../../test-utils/chronicle-run-start";
import { chronicleChoiceProgressProjection } from "./model/chronicle-choice-progress";
import { formatChronicleEvent } from "./chronicle";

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
      yield { ...ui, events, side, locale, cues, titles, t, source, slot, fort };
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
