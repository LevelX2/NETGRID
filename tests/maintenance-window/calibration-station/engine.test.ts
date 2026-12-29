import { describe, it, expect } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { CARD_DEFINITIONS } from "../../../packages/engine/src/card-definitions";
import { quoteCorpRezCost } from "../../../packages/engine/src/game/payment/corp-rez-cost";
import { requireCorpRezSubtype } from "../../../packages/engine/src/game/rez/corp-rez-subtype";
import { derezInstalledCorpIce } from "../../../packages/engine/src/mechanics/corp-ice-derez";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  removeEverywhere,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";

import { fixture, install, select, rez, offered, act, hybrid } from "./fixture";
import { cardCounter, addCardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
import { toRunnerTurnFromCorpMain, apply, applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

function replay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  if (r.ok) expect(hashState(r.state)).toBe(hashState(after));
}

describe("Calibration Station", () => {
  it.each(["wall", "sentry", "code_gate"])(
    "chooses %s publicly on rez, never on installation, and rejects invalid or stale selections",
    (subtype) => {
      const f = fixture(),
        before = structuredClone(f.s);
      const installed = install(f.s);
      let s = installed.s;
      expect(s.pendingChoice).toBeUndefined();
      expect(
        s.cardInstances[installed.source]!.selectedSubtype,
      ).toBeUndefined();
      expect(
        getPlayerView(s, "runner").servers.find((x) => x.id === "hq")!.root[
          s.corp.servers
            .find((x) => x.id === "hq")!
            .root.indexOf(installed.source)
        ],
      ).not.toHaveProperty("definitionId");
      const creditsBeforeRez = s.corp.credits;
      s = rez(s, installed.source);
      expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
        "wall",
        "sentry",
        "code_gate",
      ]);
      expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
      expect(s.corp.credits).toBe(creditsBeforeRez - 4);
      const action = offered(s, (a) => a.type === "resolve_choice"),
        hash = hashState(s);
      for (const ids of [[], ["barrier"], ["wall", "sentry"]]) {
        expect(
          applyAction(s, {
            matchId: s.matchId,
            side: "corp",
            actionId: action.actionId,
            clientKnownStateVersion: s.stateVersion,
            selectedChoices: {
              choiceId: s.pendingChoice!.choiceId,
              selectedOptionIds: ids,
            },
          }).ok,
        ).toBe(false);
        expect(hashState(s)).toBe(hash);
      }
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: s.stateVersion,
        }).ok,
      ).toBe(false);
      expect(
        applyAction(s, {
          matchId: s.matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: s.stateVersion - 1,
        }).ok,
      ).toBe(false);
      s = select(s, subtype);
      expect(s.pendingChoice).toBeUndefined();
      for (const side of ["corp", "runner"] as const)
        expect(
          getPlayerView(s, side).servers.find((x) => x.id === "hq")!.root[
            s.corp.servers
              .find((x) => x.id === "hq")!
              .root.indexOf(installed.source)
          ]!.selectedSubtype,
        ).toBe(subtype);
      expect(s.eventLog.at(-1)!.publicPayload.selectedSubtype).toBe(subtype);
      replay(before, s);
    },
  );

  it("limits copies per fort and respects type, fort, active condition, zero floor and exact binding", () => {
    const f = fixture();
    const { s: installed, source } = install(f.s);
    let s = select(rez(installed, source), "wall");
    const another = s.corp.hq.find((id) => s.cardInstances[id]?.definitionId === 672)!;
    expect(getLegalActions(s, "corp").some((a) =>
      a.type === "install_card" && a.source === another && a.payload?.serverId === "hq")).toBe(false);
    s = act(s, offered(s, (a) =>
      a.type === "install_card" && a.source === another && a.payload?.serverId === "rd"));
    s = select(rez(s, another), "wall");
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(4);
    s.cardInstances[f.multi]!.rezzed = true;
    s.cardInstances[f.multi]!.variableIceState = {
      family: "alternate_subtype",
      additionalCostPaid: 0,
      value: 1,
      selectedSubtypes: ["wall", "sentry"],
    };
    expect(quoteCorpRezCost(s, f.multi).finalCredits).toBe(
      Math.max(0, hybrid.rezCost! - 2),
    );
    expect(quoteCorpRezCost(s, f.low).finalCredits).toBe(0);
    const credits = s.corp.credits;
    const off = s.cardInstances[source]!;
    off.rezzed = false;
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(6);
    off.rezzed = true;
    off.maintenance = true;
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(6);
    delete off.maintenance;
    const hq = s.corp.servers.find((x) => x.id === "hq")!,
      rd = s.corp.servers.find((x) => x.id === "rd")!;
    hq.ice = hq.ice.filter((id) => id !== f.target);
    rd.ice.push(f.target);
    s.cardInstances[f.target]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(4);
    expect(s.corp.credits).toBe(credits);
    delete off.selectedSubtype;
    expect(() => requireCorpRezSubtype(s, source)).toThrow(
      /binding_missing_or_invalid/,
    );
    expect(() => quoteCorpRezCost(s, f.low)).toThrow(
      /binding_missing_or_invalid/,
    );
  });

  it.each([false, true])("offers a private optional local repair at Corp start (choose repair: %s)", (repair) => {
    const f = fixture();
    const { s: installed, source } = install(f.s);
    let s = select(rez(installed, source), "wall");
    addCardCounter(s, f.low, "strain", 2);
    const offFort = putCorpIceOnServer(s, "rd", f.s.cardInstances[f.target]!.definitionId);
    addCardCounter(s, offFort, "strain", 1);
    // This ICE's printed subtype is Wall, but it currently binds Code Gate.
    const other = s.cardInstances[f.multi]!;
    other.rezzed = true;
    other.faceup = true;
    other.variableIceState = {
      family: "alternate_subtype", additionalCostPaid: 0, value: 1,
      selectedSubtypes: ["code_gate"],
    };
    addCardCounter(s, f.multi, "strain", 1);
    const before = structuredClone(s);
    for (const side of ["corp", "runner"] as const) {
      s = apply(s, side, (a) => a.type === "end_turn");
      while (s.pendingChoice?.source === "discard_phase") {
        const { options, minSelections } = s.pendingChoice;
        s = applyChoices(s, s.pendingChoice.side, options.slice(0, minSelections).map((o) => String(o.id)));
      }
    }
    expect(s.pendingChoice?.source).toBe("corp_start.subtype_strain_repair");
    expect(s.pendingChoice?.options.map((o) => o.id)).toEqual(["decline", `repair:${f.low}`]);
    expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
    s = select(s, repair ? `repair:${f.low}` : "decline");
    expect(cardCounter(s, f.low, "strain")).toBe(repair ? 1 : 2);
    expect(cardCounter(s, offFort, "strain")).toBe(1);
    expect(s.pendingChoice).toBeUndefined();
    expect(getLegalActions(s, "corp").some((a) => a.type === "mandatory_draw")).toBe(true);
    replay(before, s);
  });

  it("chooses afresh on every re-rez; repair and movement retain the active setting", () => {
    let { s } = fixture();
    const i = install(s);
    s = select(rez(i.s, i.source), "wall");
    s.cardInstances[i.source]!.rezzed = false;
    s.cardInstances[i.source]!.faceup = false;
    const before = structuredClone(s);
    s = rez(s, i.source);
    expect(s.pendingChoice?.source).toBe("corp.rez_ice_subtype");
    expect(s.cardInstances[i.source]!.selectedSubtype).toBeUndefined();
    s = select(s, "sentry");
    expect(s.cardInstances[i.source]!.selectedSubtype).toBe("sentry");
    replay(before, s);
    s.cardInstances[i.source]!.maintenance = true;
    delete s.cardInstances[i.source]!.maintenance;
    const c = s.cardInstances[i.source]!;
    const hq = s.corp.servers.find((x) => x.id === "hq")!,
      rd = s.corp.servers.find((x) => x.id === "rd")!;
    hq.root = hq.root.filter((id) => id !== i.source);
    rd.root.push(i.source);
    c.zone = { side: "corp", zone: "serverRoot", serverId: "rd" };
    expect(requireCorpRezSubtype(s, i.source)).toBe("sentry");
    removeEverywhere(s, i.source);
    s.corp.hq.push(i.source);
    c.zone = { side: "corp", zone: "hq" };
    c.faceup = false;
    c.rezzed = false;
    s = act(
      s,
      offered(
        s,
        (a) =>
          a.type === "install_card" &&
          a.source === i.source &&
          a.payload?.serverId === "hq",
      ),
    );
    expect(s.pendingChoice).toBeUndefined();
    expect(s.cardInstances[i.source]!.selectedSubtype).toBeUndefined();
    s = select(rez(s, i.source), "code_gate");
    expect(requireCorpRezSubtype(s, i.source)).toBe("code_gate");
  });

  it("uses the same cost owner for Switch It On, Please, repeated actual rezzes and Olivia's discount order", () => {
    const f = fixture();
    const i = install(f.s);
    let s = select(rez(i.s, i.source), "wall");
    const before = structuredClone(s),
      work = moveCorpCardToHq(s, 649);
    s = act(
      s,
      offered(
        s,
        (a) =>
          a.type === "play_operation" &&
          a.source === work &&
          (a.payload?.targetCardId === f.target ||
            a.payload?.targetIceId === f.target ||
            a.payload?.cardImplementationTargetCardId === f.target),
      ),
    );
    expect(s.cardInstances[f.target]!.rezzed).toBe(true);
    expect(s.corp.credits).toBe(before.corp.credits - 1);
    derezInstalledCorpIce(s, f.target);
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(4);
    const olivia = moveCorpCardToHq(s, 575);
    s = act(
      s,
      offered(
        s,
        (a) =>
          a.type === "install_card" &&
          a.source === olivia &&
          a.payload?.serverId === "hq",
      ),
    );
    s = rez(s, olivia);
    expect(
      quoteCorpRezCost(s, f.target, { discountedRezSourceCardId: olivia })
        .finalCredits,
    ).toBe(2);
  });

  it.each(["wall", "code_gate"])(
    "quotes and pays the actual chosen Galatea rez type under a %s station",
    (subtype) => {
      const f = fixture(),
        i = install(f.s);
      let s = select(rez(i.s, i.source), subtype);
      // Keep exactly this ICE on the fort for the real approach window.
      for (const id of [...s.corp.servers.find((x) => x.id === "hq")!.ice]) {
        if (id === f.target) continue;
        removeEverywhere(s, id);
        s.corp.archives.push(id);
        s.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      }
      while (s.corp.hq.length > 5) {
        const id = s.corp.hq.pop()!;
        s.corp.rd.push(id);
        s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
      s = toRunnerTurnFromCorpMain(s);
      const run = getLegalActions(s, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!;
      s = act(s, run);
      const before = structuredClone(s),
        credits = s.corp.credits;
      const variant = offered(
        s,
        (a) =>
          a.type === "rez_ice" &&
          a.source === f.target &&
          a.payload?.selectedSubtypesAfterRez === "code_gate",
      );
      expect(variant.costs[0]!.credits).toBe(subtype === "code_gate" ? 5 : 7);
      s = act(s, variant);
      expect(s.corp.credits).toBe(credits - (subtype === "code_gate" ? 5 : 7));
      expect(
        s.cardInstances[f.target]!.variableIceState?.selectedSubtypes,
      ).toEqual(["code_gate"]);
      replay(before, s);
    },
  );

  it("resolves the rez setting before resuming the real run approach window", () => {
    const f = fixture(),
      i = install(f.s);
    let s = i.s;
    for (const id of [...s.corp.servers.find((x) => x.id === "hq")!.ice]) {
      if (id === f.target) continue;
      removeEverywhere(s, id);
      s.corp.archives.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    while (s.corp.hq.length > 5) {
      const id = s.corp.hq.pop()!;
      s.corp.rd.push(id);
      s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    s = toRunnerTurnFromCorpMain(s);
    s = act(
      s,
      getLegalActions(s, "runner").find(
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      )!,
    );
    const before = structuredClone(s);
    s = rez(s, i.source);
    expect(s.pendingChoice?.continuation).toMatchObject({
      family: "corp_rez_subtype",
      after: "run_root_rez",
    });
    s = select(s, "wall");
    expect(s.pendingChoice).toBeUndefined();
    expect(s.run?.approachedIceId).toBe(f.target);
    expect(
      offered(
        s,
        (a) =>
          a.type === "rez_ice" &&
          a.source === f.target &&
          a.payload?.selectedSubtypesAfterRez !== "code_gate",
      ).costs[0]!.credits,
    ).toBe(4);
    replay(before, s);
  });

  it("keeps identity, values, printing and Studio provenance with the current rez ruling", () => {
    const spec = authoredCardSpecByDefinitionId(672)!;
    expect(spec.identity.title).toBe("Calibration Station");
    expect(spec.text.localizations?.de?.title).toBe("Kalibrierstation");
    expect(spec.engine.characteristics.numeric).toMatchObject({
      rezCost: 4,
      trashCost: 3,
    });
    expect(spec.engine.unique).toBeUndefined();
    expect(spec.engine.abilities).toBeUndefined();
    expect(spec.engine.installTargetBinding).toBeUndefined();
    expect(spec.engine.rezTargetBinding?.kind).toBe(
      "choose_ice_subtype_on_rez",
    );
    expect(spec.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-c24",
      rarity: "rare",
    });
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:mw-c24:d40ea8c71f975928cfd0892db5c18071eedce1eb7a1c3fcf1858b19ab5f61757",
    });
  });
});
