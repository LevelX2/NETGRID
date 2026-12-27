import { chronicleCorpusTitles, testCardTitle } from "../../../tests/fixtures/card-title";
import { createGameAfterSetup, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply, moveRunnerCardCopyToGrip, putCorpIceOnServer, toRunnerTurn, toRunnerTurnFromCorpMain, v193CardReleaseGame,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { projectEngineEventToPublicEvent } from "../../server/src/event-projection";
import { spectatorEvent } from "../../server/src/spectator-view";
import { presentation } from "../test-utils/chronicle-run-start";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import corpus from "./__fixtures__/chronicle-localization-corpus.json";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleContext,
  type ChronicleTranslate,
} from "./chronicle";
import type { PublicCardPresentationsById } from "./public-card-presentation";

const catalogs = corpus.catalogs as unknown as PublicCardPresentationsById[];
const locales = { de, en, fr };
type Locale = keyof typeof locales;

function translator(locale: Locale): ChronicleTranslate {
  return createTranslator({
    locale,
    messages: locales[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
}

function example(id: number, override?: Record<string, unknown>) {
  const row = corpus.cases.find((row) => row.id === id)!;
  const event: PublicGameEvent = {
    eventId: id,
    type: row.payload.actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      ...row.payload,
      ...override,
    } as PublicGameEvent["publicPayload"],
  };
  return { row, event };
}

function render(id: number, locale: Locale, override?: Record<string, unknown>) {
  const { row, event } = example(id, override);
  const before = structuredClone(event);
  const translate = translator(locale);
  const cardPresentationsById = {
    ...chronicleCorpusTitles(locale),
    ...catalogs[row.catalog],
  };
  const side = row.side as Side;
  const items = row.kind === "event"
    ? [formatChronicleEvent(event, side, {
        ...row.context,
        cardPresentationsById,
        translate,
      } as Omit<ChronicleContext, "side">)]
    : formatChronicleEffectItems(event, side, cardPresentationsById, translate);
  expect(event).toEqual(before);
  return items;
}

it("uses the same German results for subroutines with and without a translator", () => {
  const ids: number[] = [];
  for (const row of corpus.cases) {
    if (row.kind !== "effects") continue;
    const { event } = example(row.id);
    if (!event.publicPayload.resolvedEffects?.some(e => e.kind === "resolve_subroutine")) continue;
    ids.push(row.id);
    const cards = { ...chronicleCorpusTitles("de"), ...catalogs[row.catalog] };
    expect(formatChronicleEffectItems(event, row.side as Side, cards), row.name).toEqual(render(row.id, "de"));
  }
  expect(ids).toEqual(expect.arrayContaining([61, 164, 171, 208]));
});

it("keeps Spot Check damage open until Fragment Catcher has been resolved", () => {
  const initial = createGameAfterSetup({
    seed: "spot-guard-1",
    corpDeck: { ...DEMO_DECKS.demo_corp_001, cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1223, quantity: 1 }] },
    runnerDeck: { ...DEMO_DECKS.demo_runner_001, cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 733, quantity: 1 }] },
  });
  const corp = apply(initial, "corp", a => a.type === "mandatory_draw");
  corp.corp.credits = 20;
  putCorpIceOnServer(corp, "rd", 1223);
  const start = toRunnerTurnFromCorpMain(corp);
  start.runner.credits = 20;
  const guard = moveRunnerCardCopyToGrip(start, 733);
  const installed = apply(start, "runner", a => a.type === "install_card" && a.source === guard);
  const run = apply(installed, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  const rez = apply(run, "corp", a => a.type === "rez_ice");
  const opened = apply(rez, "runner", a => a.type === "continue_run");
  expect(opened.imminentEvent?.payload).toMatchObject({ amount: 2, damageType: "net" });
  expect(opened.runner.grip).toEqual(rez.runner.grip);
  const replay = replayEvents(start, opened.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(opened));
  const cards = listPublicCardViews();
  for (const side of ["runner", "corp", "observer"] as const) {
    const event = side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(opened.eventLog.at(-1)!))
      : getPlayerView(opened, side).publicEvents.at(-1)!;
    expect(event.publicPayload.resolvedEffects?.[0]).toMatchObject({
      subroutineType: "random_damage", sourceDefinitionId: 1223, amount: 2,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const prompt = ui.translate("details.damagePreventionOpened", {
        source: ui.cardPresentationsById[1223]!.title, amount: 2,
        damage: ui.translate("damageType.net"), sources: ui.cardPresentationsById[733]!.title,
      });
      expect(formatChronicleEffectItems(event, side, ui.cardPresentationsById, ui.translate)).toEqual([]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        expect(panel.split(prompt), panel).toHaveLength(2);
      }
    }
  }
});

it.each([4, 1])("shows the native TKO run end and the skipped action with %i available actions", clicks => {
  const start = toRunnerTurn(v193CardReleaseGame("v193-tko-next-action"));
  start.runner.clicks = clicks;
  start.corp.credits = 20;
  putCorpIceOnServer(start, "rd", 483);
  const run = apply(start, "runner", a => a.type === "start_run" && a.payload?.serverId === "rd");
  const rez = apply(run, "corp", a => a.type === "rez_ice");
  const after = apply(rez, "runner", a => a.type === "continue_run");
  expect(after.run).toBeUndefined();
  expect(after.runner.clicks).toBe(clicks === 4 ? 2 : 0);
  expect(after.runnerTurnFlags?.forgoNextActionsPending ?? 0).toBe(clicks === 4 ? 0 : 1);
  const replay = replayEvents(start, after.eventLog.slice(start.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
  const cards = listPublicCardViews();
  for (const side of ["runner", "corp", "observer"] as const) {
    const read = (state: typeof start) => side === "observer"
      ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
      : getPlayerView(state, side).publicEvents.at(-1)!;
    const event = read(after);
    expect(read(replay.state)).toEqual(event);
    const [effect] = event.publicPayload.resolvedEffects!;
    expect(effect).toMatchObject({
      kind: "resolve_subroutine", sourceDefinitionId: 483, subroutineIndex: 0,
      subroutineType: "end_the_run_and_runner_forgoes_next_action",
    });
    expect(effect!.runnerForgoneActionOrdinal).toBe(clicks === 4 ? 2 : undefined);
    for (const locale of ["de", "en", "fr"] as const) {
      const ui = presentation(cards, locale, side);
      const source = ui.cardPresentationsById[483]!.title;
      const end = ui.translate("effect.numberedEndRunSubroutine", { source, number: 1 });
      const skipped = clicks === 4
        ? ui.translate("details.runnerForgone", { source, number: 2 })
        : ui.translate("details.runnerForgonePending", { source });
      // Controlled prefix from Maze of Thorns, before the native subroutine.
      const preceded = structuredClone(event);
      preceded.publicPayload.resolvedEffects = [
        { effectId: 0, kind: "run_unbroken_subroutine_damage", visibility: "public", side: "runner",
          sourceDefinitionId: 1130, cardDefinitionId: 483, subroutineIndex: 0, amount: 1,
          cardsTrashed: 1, reason: "damage_applied" },
        { ...effect!, effectId: 1 },
      ];
      const sequence = formatChronicleEffectItems(preceded, side, ui.cardPresentationsById, ui.translate);
      expect(sequence.map(item => item.cardDefinitionId)).toEqual([1130, 483, 483]);
      expect(sequence.slice(1).map(item => item.title)).toEqual([end, skipped]);
      for (const mode of ["simple", "medium", "full"] as const) {
        const panel = ui.render([event], mode);
        for (const fact of [end, skipped]) expect(panel.split(fact), panel).toHaveLength(2);
        // The panel displays newest first.
        expect(panel.indexOf(skipped)).toBeLessThan(panel.indexOf(end));
      }
    }
  }
});

describe.each(Object.keys(locales) as Locale[])(
  "chronicle detail corpus in %s",
  (locale) => {
    it.each(corpus.cases)("$id: $name ($kind)", ({ id }) => {
      const items = render(id, locale);
      for (const item of items) {
        if (locale !== "de")
          expect(
            [item.title, item.description, item.groupLabel, ...item.chips].join(
              " ",
            ),
          ).not.toMatch(
            /\b(?:Zug|übrig|gewürfelt|beiseitegelegt|bezahlt|verhindert|aufgelöst|getrasht|Stärke|Schaden|Auswahl|Aktionen)\b/,
          );
        expect(item.title).not.toMatch(/Chronicle\.|\[missing|undefined|NaN/);
        if (item.visibility === "redacted") {
          expect(item.cardDefinitionId).toBeUndefined();
          expect(item.cardTitle).toBeUndefined();
          expect(item.cardText).toBeUndefined();
          expect(item.cardDetailLines).toEqual([]);
        }
      }
    });

    it("keeps unshared forfeits and pay-or-end results private, including price and priority", () => {
      const { event } = example(171);
      const [effect] = event.publicPayload.resolvedEffects!;
      for (const viewer of ["corp", "observer"] as const) {
        for (const translate of locale === "de" ? [undefined, translator(locale)] : [translator(locale)]) {
          const results = [{}, { paidCredits: 2 }, { paidCredits: 0 }].map(patch => {
            event.publicPayload.resolvedEffects = [{
              ...effect!, visibility: "private_to_side", side: "runner", sourceTitle: "Hidden ICE",
              ...("paidCredits" in patch && { subroutineType: "end_the_run_unless_runner_pays", amount: 2, ...patch }),
            }];
            const items = formatChronicleEffectItems(event, viewer, {}, translate);
            expect(items).toHaveLength(1);
            expect(items[0]?.visibility).toBe("redacted");
            expect(JSON.stringify(items)).not.toContain("Hidden ICE");
            return items;
          });
          expect(results[1]).toEqual(results[0]);
          expect(results[2]).toEqual(results[0]);
        }
      }
    });

    it("limits the encounter tax, strength and installed program trash to this run (controlled effects)", () => {
      const scope = { de: "diesem Run", en: "this run", fr: "ce piratage" }[locale];
      const target = { de: "installiertes Programm", en: "installed program", fr: "programme installé" }[locale];
      const [tax, strength, trash] = render(171, locale, {
        resolvedEffects: [
          { sourceDefinitionId: 434, subroutineType: "set_run_encounter_tax", amount: 2 },
          { sourceDefinitionId: 437, subroutineType: "set_run_future_strength_bonus", amount: 2 },
          { sourceDefinitionId: 488, subroutineType: "set_run_pass_rezzed_ice_program_trash" },
        ].map((effect, effectId) => ({
          effectId, kind: "resolve_subroutine", visibility: "public", side: "runner", subroutineIndex: 0, ...effect,
        })),
      });
      for (const item of [tax, strength, trash]) expect(item?.title).toContain(scope);
      expect(tax?.title).toContain("2");
      expect(strength?.title).toContain("+2");
      expect(trash?.title).toContain(target);
    });

    it("keeps the number of cards actually trashed by each subroutine", () => {
      const t = translator(locale);
      for (const [id, counts] of [[164, [2, 2]], [166, [3]], [168, [1]]] as const) {
        const items = render(id, locale);
        counts.forEach((count, i) => {
          expect(items[i]?.description).toContain(t("details.damageCardsTrashed", { count }));
        });
      }
      const [miss] = render(165, locale);
      expect(miss?.description).toBeUndefined();
      const [privateHit] = render(166, locale, {
        resolvedEffects: [{ ...example(166).event.publicPayload.resolvedEffects![0],
          visibility: "private_to_side", side: example(166).row.side === "runner" ? "corp" : "runner",
          sourceTitle: "Hidden ICE" }],
      });
      expect(privateHit?.visibility).toBe("redacted");
      expect(privateHit?.description).toBeUndefined();
      expect(JSON.stringify(privateHit)).not.toContain("Hidden ICE");
    });

    it("keeps the trace outcome and the Highlighter access positions", () => {
      const t = translator(locale);
      const [hit] = render(358, locale);
      expect(hit?.cardTitle).toBe(testCardTitle(440, locale));
      expect(hit?.title).toContain(t("details.traceHardwareNone"));
      expect(hit?.title).toContain(t("details.runCreditRepaymentDamage", { amount: 2 }));
      for (const [id, number] of [[417, 1], [418, 2]] as const) {
        const [access] = render(id, locale);
        expect(access?.title).toContain(t("access.cardPosition", { number, total: 3 }));
        expect(access?.description).toContain(
          t("details.highlighterAccess", { counters: 3, number, total: 3 }),
        );
      }
    });

    it("retains the actual choice, rolls and remaining dice", () => {
      const item = render(144, locale)[0]!;
      expect(item.title).toContain("1");
      expect(item.title).toContain("2");
      expect(item.description).toContain("4,5");
      const partial = render(144, locale, {
        randomDiceLoopComplete: false,
        randomDiceLoopRemainingDice: 1,
      })[0]!;
      expect(partial.description).toContain("1");
      expect(partial.description).not.toBe(item.description);
    });

    it("distinguishes failed Blink, all-subroutine breaks and their run outcome", () => {
      const item = render(218, locale)[0]!;
      expect(item.title).toContain("Dropp");
      expect(item.title).toContain("Banpei");
      expect(item.title).toContain(
        ["Run beendet", "ended the run", "piratage terminé"][
          Object.keys(locales).indexOf(locale)
        ],
      );
      const failure = render(217, locale)[0]!;
      expect(failure.title).toContain(
        ["nicht gebrochen", "failed to break", "échec de Blink"][
          Object.keys(locales).indexOf(locale)
        ],
      );
      expect(failure.description).toContain("2");
    });

    it("reports Gypsy's revealed cards and the agenda destination", () => {
      const item = render(155, locale)[0]!;
      expect(item.title).toContain("Simple Agenda");
      expect(item.title).toContain(locale === "fr" ? "QG" : "HQ");
      expect(item.description).toContain("Simple Economy Operation");
      expect(item.description).toContain("Simple Barrier ICE");
      expect(item.description).toContain("2");
    });

    it("does not attribute one prevention to two hits or to the damaging ICE", () => {
      const t = translator(locale);
      const [hit] = example(168).event.publicPayload.resolvedEffects!;
      const other = { ...hit!, effectId: 1, subroutineIndex: 1 };
      const plain = (number: number) => t("details.subroutineDamage", {
        source: "Bug Zapper", amount: 1, damage: t("damageType.net"), number,
      });
      const both = render(168, locale, { resolvedEffects: [hit, other] });
      expect(both.map(item => item.title)).toEqual([plain(1), plain(2)]);
      for (const patch of [
        { sourceDefinitionId: 70, title: "Bug Zapper" },
        { originalAmount: 1 },
        { eventModificationCauseDefinitionId: 490 },
        { resolvedEffects: [{ ...hit, preventable: false }] },
      ]) expect(render(168, locale, patch)[0]?.title).toBe(plain(1));
      const [first, second] = render(168, locale, {
        resolvedEffects: [hit, { ...other, preventable: false }],
      });
      expect(first?.title).toBe(render(168, locale)[0]?.title);
      expect(second?.title).toBe(plain(2));
      const bound = render(168, locale, {
        eventModificationCauseDefinitionId: 70,
        resolvedEffects: [hit, { ...other, sourceDefinitionId: 490, sourceTitle: "Wall of Ice" }],
      });
      expect(bound[0]?.title).toBe(first?.title);
      expect(bound[1]?.title).not.toContain("Shield");
    });

    it("assigns original, prevented and final damage to the correct roles", () => {
      const t = translator(locale);
      const [item] = render(168, locale);
      // The fixture is Bug Zapper's first routine: Shield prevents two of
      // three net damage, so the Runner actually suffers one.
      expect(item).toMatchObject({
        visibility: "public",
        category: "danger",
        cardDefinitionId: 70,
        cardTitle: "Bug Zapper",
        title: t("details.subroutinePrevented", {
          source: "Bug Zapper",
          number: 1,
          original: 3,
          prevention: "Shield",
          prevented: 2,
          amount: 1,
          damage: t("damageType.net"),
        }),
      });
    });

    it("distinguishes a redirect, an open choice and a declined redirect", () => {
      const redirected = render(61, locale)[0]!;
      expect(redirected.title).toContain(`${translator(locale)("server.remote")} 1`);
      expect(redirected.title).toContain("2");
      expect(render(63, locale)[0]!.title).not.toBe(redirected.title);
      expect(render(67, locale)[0]!.title).not.toBe(redirected.title);
    });

    it.each([1, 3])(
      "reports %i performed draws when five were planned",
      (amount) => {
        const row = corpus.cases.find((entry) => entry.id === 257)!;
        const item = render(257, locale, {
          drawnCount: amount,
          resolvedEffects: row.payload.resolvedEffects!.map((effect) => ({
            ...effect,
            amount,
          })),
        })[0]!;
        expect(item.title).toContain(String(amount));
        expect(item.title).not.toContain("5");
      },
    );

    it("names cards from the public outcome even without a catalog entry", () => {
      for (const [id, title] of [
        [41, "Strategic Planning Group"],
        [98, "Bioweapons Engineering"],
        [112, "Worm"],
        [113, "Worm"],
        [151, "Weather-to-Finance Pipe"],
        [252, "Jack 'n' Joe"],
        [340, "Jackhammer"],
      ] as const) {
        const [item] = render(id, locale);
        expect(item!.title, `Case ${id}`).toContain(title);
        expect(item!.title, `Case ${id}`).not.toContain(
          locales[locale].Chronicle.card.unknown,
        );
      }
    });

    it("shows the prevention source and its trash once", () => {
      const [item] = render(261, locale, { trashedCardTitle: "Fall Guy" });
      expect(item).toMatchObject({
        cardDefinitionId: 373,
        cardTitle: "Fall Guy",
      });
      expect(item!.title).toContain("Fall Guy");
      expect(item!.title).not.toContain("City Surveillance");
      expect(item!.description?.match(/Fall Guy/g)).toHaveLength(1);
    });

    it("shows the stack shuffle once", () => {
      const [item] = render(345, locale);
      expect(item!.description).toBe(
        locales[locale].Chronicle.details.stackShuffled,
      );
    });

    it("keeps damage visible without disclosing an unconfirmed access source", () => {
      const { event } = example(416);
      const formats = [render(416, locale)];
      if (locale === "de") formats.push(formatChronicleEffectItems(event, "runner"));
      for (const items of formats) {
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ visibility: "redacted", category: "danger" });
        expect(items[0]?.title).toContain("1");
        expect(items[0]?.cardDefinitionId).toBeUndefined();
        expect(JSON.stringify(items)).not.toContain("Bel-Digmo");
      }
    });

    it("does not turn hidden card identities into public prose", () => {
      for (const id of [399, 400]) {
        const text = JSON.stringify(render(id, locale));
        expect(text).not.toMatch(
          /Secret Region|Runner Secret|Jackhammer|Simple Agenda|secret_region|runner_secret/,
        );
      }
      expect(JSON.stringify(render(404, locale))).not.toContain(
        "runner_grip_secret",
      );
    });

    it("preserves economy, MU, trace locks and installed-target details", () => {
      const cases: Array<[number, string[]]> = [
        [133, ["Simple Decoder", "4/4", "1"]],
        [197, ["Coyote", "HQ", "2"]],
        [215, ["0", "3", "6"]],
        [360, ["2", "1", testCardTitle(537, locale)]],
        [381, ["Garbage", "Highlighter", "2", "1"]],
        [421, ["2", "1", "Pattel"]],
      ];
      for (const [id, facts] of cases)
        for (const fact of facts)
          expect(
            JSON.stringify(render(id, locale)),
            `${id}: ${fact}`,
          ).toContain(fact);
    });
  },
);
