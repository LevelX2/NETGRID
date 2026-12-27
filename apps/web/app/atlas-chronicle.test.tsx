import { accessibleCreditText } from "../test-utils/markup";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { buildMatchPlayerOffer, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  main,
  start,
  overload,
  choose,
  apply,
  offer,
} from "../../../tests/maintenance-window/atlas/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { deriveOpponentActionCues } from "./action-cues";
import { chronicleChoiceProgressProjection } from "../features/chronicle/model/chronicle-choice-progress";
import { choiceOptionPresentationLabel } from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerCard } from "../../../tests/maintenance-window/index-tampering/fixture";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

const messages = { de, en, fr };
const presentations = { 699: { title: "Atlas" }, 652: { title: "Switchyard" } };

it.each([731, 1279])("names the fort only once for Atlas on card run %i", id => {
  const turn = toRunnerTurnFromCorpMain(main({ targets: 1, hidden: true }).state);
  const source = "atlas-run-source";
  addRunnerCard(turn, id, source);
  const before = id === 731 ? turn : apply(turn, offer(turn, "runner",
    a => a.type === "install_card" && a.source === source));
  const after = apply(before, offer(before, "runner", a =>
    a.type === (id === 731 ? "play_event" : "activated_card_ability") &&
    a.source === source && a.payload?.serverId === "rd"));
  const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(after, side).publicEvents.at(-1)!;
    expect(event.publicPayload.runStartStrengthDecision).toBe("offered");
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const context = {
        translate: t, cardPresentationsById: { ...presentations, [id]: { title: "Test Run" } },
      };
      const server = t("server.rd");
      const item = formatChronicleEvent(event, side, context);
      expect(item.title).toContain("Atlas");
      expect(item.title.split(server), item.title).toHaveLength(2);
      const grouped = formatChronicleEvent(event, side, { ...context, runGroupServerId: "rd" });
      expect(grouped.title).toContain("Atlas");
      expect(grouped.title).not.toContain(server);
    }
  }
});

it("keeps Atlas as the paid ICE when Obfuscated Fortress asks the Runner for a spending cap", () => {
  const f = main({ targets: 0 });
  addRezzedCorpRootForTest(f.state, 124, f.fort, "cap");
  const { initial, state } = start(f);
  const after = overload(state);
  expect(after.pendingChoice?.sourceCardDefinitionId).toBe(124);
  const steps = after.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, steps);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const cards = { ...presentations, 124: { title: "Obfuscated Fortress" } };
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(after, side).publicEvents.slice(-2);
    const [opening, paid] = events;
    expect(paid!.publicPayload.sourceDefinitionId).toBe(699);
    const plan = chronicleChoiceProgressProjection(events);
    const kept = plan.eventOverridesById[opening!.eventId];
    expect(kept?.publicPayload.actionType).toBe("start_run");
    expect(kept!.publicPayload).not.toHaveProperty("runStartStrengthDecision");
    for (const locale of ["de", "en", "fr"] as const) {
      const t = createTranslator({
        locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
      }) as unknown as ChronicleTranslate;
      const item = formatChronicleEvent(paid!, side, { translate: t, cardPresentationsById: cards });
      expect(item.title).toContain(locale === "fr" ? "Atlas (glace 1)" : "Atlas (ICE 1)");
      expect(item.title).toContain("+3");
      expect(item.title).not.toMatch(/Obfuscated Fortress \((ICE|glace) 1\)/u);
      expect(item.cardDefinitionId).toBe(699);
    }
  }
});

it("keeps an Atlas prompt if the next decision belongs to another run, fort or copy", () => {
  const f = start(main({ copies: 2, targets: 1 }));
  for (const resolved of [overload(f.state, f.sources[1]), choose(f.state, "pass")]) {
    const [opened, result] = getPlayerView(resolved, "runner").publicEvents.slice(-2);
    const original = result!.publicPayload;
    const binding = original.runStartStrength!;
    const patches: Partial<typeof original>[] = [
      { runStartStrength: { ...binding, runId: binding.runId + 1 } },
      { runStartStrength: { ...binding, serverId: "hq" } },
      { actor: "runner" },
      { actionType: "continue_run" },
    ];
    if (binding.sourceIcePosition !== undefined) {
      patches.push(
        { runStartStrength: { ...binding, sourceDefinitionId: 652 } },
        { runStartStrength: { ...binding, sourceIcePosition: 0 } },
      );
    } else {
      patches.push(
        { runStartStrength: { ...binding, sources: binding.sources!.slice(0, 1) } },
        { runStartStrength: { ...binding, sources: binding.sources!.map(s => ({ ...s, icePosition: 0 })) } },
      );
    }
    for (const patch of patches) {
      const plan = chronicleChoiceProgressProjection([
        opened!, { ...result!, publicPayload: { ...original, ...patch } },
      ]);
      expect(plan.eventOverridesById[opened!.eventId], JSON.stringify(patch)).toBeUndefined();
    }
  }
});

it.each(["rd", "archives"] as const)(
  "keeps the actual %s heading and distinguishes each public source before and after the choice",
  fort => {
    const f = start(main({ copies: 2, targets: 1, hidden: true, fort }));
    const first = overload(f.state, f.sources[1]);
    const second = overload(first, f.sources[0]);
    const declined = choose(first, "pass");
    const empty = start(main({ targets: 0, fort }));
    const paidEmpty = overload(empty.state);
    for (const [before, after, stages] of [
      [f.initial, second, ["offer", "paid + offer", "paid"]],
      [f.initial, declined, ["offer", "paid + offer", "declined"]],
      [empty.initial, paidEmpty, ["offer", "empty"]],
    ] as const) {
      const steps = after.eventLog.slice(before.eventLog.length);
      const replay = replayEvents(before, steps);
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(after, side);
        const events = view.publicEvents.slice(-steps.length);
        expect(events).toHaveLength(stages.length);
        expect(getPlayerView(replay.state, side).publicEvents.slice(-steps.length)).toEqual(events);
        const runId = events[0]!.stateVersionAfter;
        for (const [i, event] of events.entries()) {
          const stage = stages[i]!;
          const geometry = event.publicPayload.runStartStrength;
          expect(geometry).toMatchObject({ serverId: fort, runId });
          expect(spectatorEvent(projectEngineEventToPublicEvent(steps[i]!)).publicPayload.runStartStrength)
            .toEqual(geometry);
          expect(event.publicPayload).not.toHaveProperty("runStartStrengthServerLabel");
          expect(publicChronicleCardDefinitionIds(event)).not.toContain(491);
          expect(JSON.stringify(event)).not.toContain(f.targets[0]!);
          if (stage === "paid + offer" || stage === "paid" || stage === "empty")
            expect(geometry?.sourceIcePosition).toBe(stage === "empty" ? 0 : stage === "paid" ? 1 : 2);
          if (stage === "offer" || stage === "declined" || stage === "paid + offer") {
            const positions = stages.length === 2 ? [0] : i === 0 ? [1, 2] : [1];
            expect(geometry?.sources).toEqual(positions.map(icePosition => ({
              sourceDefinitionId: 699, icePosition,
            })));
          }
        }
        for (const locale of ["de", "en", "fr"] as const) {
          const t = createTranslator({
            locale, messages: messages[locale], namespace: "Chronicle", onError(e) { throw e; },
          }) as unknown as ChronicleTranslate;
          const context = { translate: t, cardPresentationsById: presentations };
          const server = t("server." + fort);
          const source = (n: number) => "Atlas (" + (locale === "fr" ? "glace " : "ICE ") + n + ")";
          for (const [i, event] of events.entries()) {
            const stage = stages[i]!;
            const full = formatChronicleEvent(event, side, context);
            if (locale === "de")
              expect(formatChronicleEvent(event, side, { cardPresentationsById: presentations }).title)
                .toBe(full.title);
            const cue = deriveOpponentActionCues({
              viewerSide: side, playerView: view, events: [event], translate: t, includeOwnActions: true,
              contextByEventId: { [event.eventId]: context },
            })[0];
            expect(cue?.title).toBe(full.title);
            if (stage === "declined") expect(full).toMatchObject({ cardDefinitionId: 699, cardTitle: "Atlas" });
            const grouped = formatChronicleEvent(event, side, { ...context, runGroupServerId: fort });
            const other = formatChronicleEvent(event, side, { ...context, runGroupServerId: "hq" });
            expect(full.title.split(server), full.title).toHaveLength(2);
            expect(other.title).toBe(full.title);
            expect(grouped.title).not.toContain(server);
            for (const { title } of [full, grouped]) {
              if (stages.length === 2) expect(title).toContain(source(1));
              else {
                expect(title).toContain(source(2));
                if (i < 2) expect(title).toContain(source(3));
                else expect(title).not.toContain(source(3));
              }
              if (stage === "paid + offer") {
                expect(title.indexOf(source(3))).toBeLessThan(title.indexOf(source(2)));
                expect(title).toContain("1, 2");
              }
              if (stage === "paid") expect(title).toContain("1, 3");
              if (stage === "empty") expect(title).toContain("+3");
            }
          }
          for (const detailMode of ["simple", "medium", "full"] as const) {
            for (const window of [events.slice(0, 1), events.slice(0, 2), events, events.slice(-1)]) {
              const html = renderToStaticMarkup(
                <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC" onError={e => { throw e; }}>
                  <ChroniclePanel events={window} side={side} displayMode="text-card" detailMode={detailMode}
                    cardLanguage={locale} cardDetailsById={{}} cardPresentationsById={presentations}
                    onFocusCard={() => {}} />
                </IntlProvider>,
              );
              const text = accessibleCreditText(html);
              expect(text.split(server), text).toHaveLength(2);
              if (window[0] === events[0]) expect(text).toContain(t("group.run", { server }));
              if (stages.length === 3) {
                expect(text.split(source(2)), text).toHaveLength(2);
                if (window.length > 1 || window[0] === events[0]) expect(text.split(source(3)), text).toHaveLength(2);
              }
              expect(html).not.toContain(f.targets[0]!);
            }
          }
        }
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders real offer, overload, decline and maintenance in %s for both sides",
  (locale) => {
    const f = start(main({ hidden: true }));
    const paid = overload(f.state);
    const declined = choose(f.state, "pass");
    const mixedFixture = main({ targets: 1 });
    const switchyard = putCorpRootInRemote(mixedFixture.state, 652);
    removeFromAllZones(mixedFixture.state, switchyard);
    mixedFixture.state.corp.servers
      .find((s) => s.id === mixedFixture.fort)!
      .root.push(switchyard);
    Object.assign(mixedFixture.state.cardInstances[switchyard]!, {
      zone: { side: "corp", zone: "serverRoot", serverId: mixedFixture.fort },
      rezzed: true,
      faceup: true,
    });
    const otherIce = putCorpIceOnServer(mixedFixture.state, "hq", 622);
    Object.assign(mixedFixture.state.cardInstances[otherIce]!, {
      rezzed: true,
      faceup: true,
    });
    const mixed = choose(start(mixedFixture).state, "pass");
    const repair = main();
    repair.state.cardInstances[repair.sources[0]!]!.maintenance = true;
    const repaired = apply(
      repair.state,
      offer(
        repair.state,
        "corp",
        (a) => a.type === "repair_card" && a.source === repair.sources[0],
      ),
    );
    const choice = getPlayerView(f.state, "corp").pendingChoice!;
    const option = choice.options.find((o) =>
      o.id.startsWith("ice_strength_"),
    )!;
    const label = choiceOptionPresentationLabel(
      choice,
      option,
      locale,
      presentations,
    );
    expect(label).toContain("Atlas");
    expect(label).toContain("+3");
    expect(label).not.toContain("ice_strength_");
    const duplicate = start(main({ copies: 2, targets: 1 }));
    const nativeView = getPlayerView(duplicate.state, "corp");
    const numberedView = buildMatchPlayerOffer(nativeView);
    for (const view of [nativeView, numberedView]) {
      const duplicateChoice = view.pendingChoice!;
      const offers = duplicateChoice.options.filter(
        (candidate) => candidate.metadata?.sourceDefinitionId === 699,
      );
      expect(offers).toHaveLength(2);
      for (const [index, source] of duplicate.sources.entries()) {
        const candidate = offers.find(
          (entry) => entry.metadata?.sourceCardInstanceId === source,
        )!;
        expect(candidate).toBeDefined();
        expect(candidate.metadata?.targetServerId).toBe(duplicate.fort);
        const label = choiceOptionPresentationLabel(
          duplicateChoice,
          candidate,
          locale,
          presentations,
        );
        expect(label).toContain(`ICE ${index + 2}`);
        expect(label).toContain("Atlas");
        expect(label).toContain("+3");
      }
    }
    const selected = overload(duplicate.state, duplicate.sources[1]);
    expect(selected.cardInstances[duplicate.sources[1]!]!.maintenance).toBe(
      true,
    );
    expect(selected.cardInstances[duplicate.sources[0]!]!.maintenance).not.toBe(
      true,
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    for (const [kind, state] of [
      ["offered", f.state],
      ["paid", paid],
      ["declined", declined],
      ["both_declined", mixed],
      ["repaired", repaired],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(publicChronicleCardDefinitionIds(event)).toContain(699);
        expect(publicChronicleCardDefinitionIds(event)).not.toContain(491);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html, kind + ":" + side).toContain("Atlas");
        expect(html).not.toContain(f.targets[0]!);
        if (kind === "paid") {
          expect(item.title).toContain("+3");
          expect(item.title).toMatch(/1, 2/);
          expect(item.title).toMatch(
            /keine aktiven Subroutinen|no active subroutines|plus de routines actives/,
          );
        }
        if (kind === "declined" || kind === "both_declined")
          expect(item.title).toMatch(/verzichtet|declined|refusée/);
        if (kind === "both_declined") {
          expect(item.title).toContain("Switchyard");
          expect(item.title).toMatch(
            /Verschiebekosten|movement cost|coût de déplacement/,
          );
          expect(html).toContain("Switchyard");
        }
        if (kind === "repaired")
          expect(item.title).toMatch(/Wartung|Maintenance|maintenance/);
      }
    }
  },
);
