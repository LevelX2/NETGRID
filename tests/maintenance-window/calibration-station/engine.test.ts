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
import { requireCorpInstallSubtype } from "../../../packages/engine/src/game/install/corp-install-subtype";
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
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

function replay(before: GameState, after: GameState) {
  const r = replayEvents(before, after.eventLog.slice(before.eventLog.length));
  expect(r.ok).toBe(true);
  if (r.ok) expect(hashState(r.state)).toBe(hashState(after));
}

describe("Calibration Station", () => {
  it.each(["wall", "sentry", "code_gate"])(
    "binds exactly one private %s at installation, rejects bad selections and reveals only on rez",
    (subtype) => {
      const f = fixture(),
        before = structuredClone(f.s);
      const installed = install(f.s);
      let s = installed.s;
      expect(s.pendingChoice?.options.map((o) => o.id)).toEqual([
        "wall",
        "sentry",
        "code_gate",
      ]);
      expect(getPlayerView(s, "runner").pendingChoice).toBeUndefined();
      const a = offered(s, (a) => a.type === "resolve_choice"),
        hash = hashState(s);
      for (const ids of [[], ["barrier"], ["wall", "sentry"]]) {
        const bad = applyAction(s, {
          matchId: s.matchId,
          side: "corp",
          actionId: a.actionId,
          clientKnownStateVersion: s.stateVersion,
          selectedChoices: {
            choiceId: s.pendingChoice!.choiceId,
            selectedOptionIds: ids,
          },
        });
        expect(bad.ok).toBe(false);
        expect(hashState(s)).toBe(hash);
      }
      s = select(s, subtype);
      const runner = getPlayerView(s, "runner"),
        own = getPlayerView(s, "corp");
      expect(
        own.servers.find((s) => s.id === "hq")!.root[0]!.selectedSubtype,
      ).toBe(subtype);
      expect(
        runner.servers.find((s) => s.id === "hq")!.root[0],
      ).not.toHaveProperty("selectedSubtype");
      expect(JSON.stringify(runner.publicEvents.slice(-2))).not.toMatch(
        /Calibration|Kalibrier|corp_install_subtype|selectedSubtype/,
      );
      s = rez(s, installed.source);
      expect(
        getPlayerView(s, "runner").servers.find((s) => s.id === "hq")!.root[0]!
          .selectedSubtype,
      ).toBe(subtype);
      expect(s.eventLog.at(-1)!.publicPayload.selectedSubtype).toBe(subtype);
      expect(s.corp.credits).toBe(98);
      replay(before, s);
    },
  );

  it("adds matching copies once each, respects type/fort/activity, floors at zero and fails closed on a missing binding", () => {
    const f = fixture();
    let s = f.s;
    const sources: string[] = [];
    for (const subtype of ["wall", "sentry", "wall"]) {
      const i = install(s);
      s = rez(select(i.s, subtype), i.source);
      sources.push(i.source);
    }
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(2);
    s.cardInstances[f.multi]!.rezzed = true;
    s.cardInstances[f.multi]!.variableIceState = {
      family: "alternate_subtype",
      additionalCostPaid: 0,
      value: 1,
      selectedSubtypes: ["wall", "sentry"],
    };
    expect(quoteCorpRezCost(s, f.multi).finalCredits).toBe(
      Math.max(0, hybrid.rezCost! - 6),
    );
    expect(quoteCorpRezCost(s, f.low).finalCredits).toBe(0);
    const credits = s.corp.credits;
    const off = s.cardInstances[sources[0]!]!;
    off.rezzed = false;
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(4);
    off.rezzed = true;
    off.maintenance = true;
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(4);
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
    expect(quoteCorpRezCost(s, f.target).finalCredits).toBe(6);
    expect(s.corp.credits).toBe(credits);
    delete off.selectedSubtype;
    expect(() => requireCorpInstallSubtype(s, sources[0]!)).toThrow(
      /binding_missing_or_invalid/,
    );
    expect(() => quoteCorpRezCost(s, f.low)).toThrow(
      /binding_missing_or_invalid/,
    );
  });

  it("keeps the setting through derez, repair state and movement; chooses again on actual reinstallation", () => {
    let { s } = fixture();
    const i = install(s);
    s = rez(select(i.s, "wall"), i.source);
    const card = s.cardInstances[i.source]!;
    card.rezzed = false;
    card.faceup = false;
    s = rez(s, i.source);
    expect(s.pendingChoice).toBeUndefined();
    expect(s.cardInstances[i.source]!.selectedSubtype).toBe("wall");
    s.cardInstances[i.source]!.maintenance = true;
    delete s.cardInstances[i.source]!.maintenance;
    const c = s.cardInstances[i.source]!;
    const hq = s.corp.servers.find((x) => x.id === "hq")!,
      rd = s.corp.servers.find((x) => x.id === "rd")!;
    hq.root = hq.root.filter((id) => id !== i.source);
    rd.root.push(i.source);
    c.zone = { side: "corp", zone: "serverRoot", serverId: "rd" };
    expect(requireCorpInstallSubtype(s, i.source)).toBe("wall");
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
    expect(s.cardInstances[i.source]!.selectedSubtype).toBeUndefined();
    s = select(s, "code_gate");
    expect(s.cardInstances[i.source]!.selectedSubtype).toBe("code_gate");
    expect(
      getPlayerView(s, "runner").servers.find((s) => s.id === "hq")!.root[0],
    ).not.toHaveProperty("selectedSubtype");
  });

  it("uses the same cost owner for Work Order, repeated actual rezzes and Olivia's discount order", () => {
    const f = fixture();
    const i = install(f.s);
    let s = rez(select(i.s, "wall"), i.source);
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
      let s = rez(select(i.s, subtype), i.source);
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

  it("keeps the approved identity, values, printing and exact Studio provenance", () => {
    const spec = authoredCardSpecByDefinitionId(672)!;
    expect(spec.identity.title).toBe("Calibration Station");
    expect(spec.text.localizations?.de?.title).toBe("Kalibrierstation");
    expect(spec.engine.characteristics.numeric).toMatchObject({
      rezCost: 2,
      trashCost: 3,
    });
    expect(spec.engine.unique).toBeUndefined();
    expect(spec.engine.abilities).toBeUndefined();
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
