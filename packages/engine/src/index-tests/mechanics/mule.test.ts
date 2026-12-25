import { describe, expect, it } from "vitest";
import { getLegalActions, getPlayerView, applyAction } from "../../index";
import { effectiveIceRunSubroutines } from "../../game/run/effective-ice-run-subroutines";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import {
  fixture,
  temporaryFixture,
  choose,
  apply,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/mule/fixture";
import { breakCurrentSubroutine } from "../../test-fixtures/mechanic-smoke-fixtures";
import { authoredCardSpecByDefinitionId } from "../../../../cards/src/editor/index";
import { derezInstalledCorpIce } from "../../mechanics/corp-ice-derez";
import { toPublicEventForSide } from "../../game/view/public-event-view";

const subs = (s: ReturnType<typeof fixture>["state"]) =>
  effectiveIceRunSubroutines(
    s,
    s.run!.encounteredIceId!,
    CARD_DEFINITIONS_BY_ID[691]!,
  );
describe("Mule native encounter", () => {
  it.each(["access", "payment"])(
    "isolates future ICE effects from a current Runner %s window",
    (window) => {
      const { before: state, state: encounter, ice } = fixture([]);
      state.cardInstances[ice]!.rezzed = true;
      if (window === "access") {
        state.phase = "run";
        state.timingPoint = "game.checkpoint";
        state.run = {
          ...encounter.run!,
          phase: "approach_ice",
          hiddenRunnerResourceAccessStartServerId: "rd",
        };
        delete state.run.encounteredIceId;
      } else {
        state.runnerCostPenaltySupportWindow = {
          windowId: state.stateVersion + 1,
          originalActionId: "runner.install.test",
          amountDue: 6,
          kind: "cost",
          createdAtStateVersion: state.stateVersion,
          runnerCreditTarget: 6,
        };
      }
      const before = structuredClone(state);
      const iceRef = state.cardInstances[ice]!.publicInstallation;
      expect(iceRef).toMatch(/^installed-position-v2:\d+$/);
      const runnerView = getPlayerView(state, "runner");
      const visibleIce = runnerView.servers
        .find((s) => s.id === "rd")!
        .ice.find((c) => c.instanceId === iceRef)!;
      expect(visibleIce).toMatchObject({ known: true, definitionId: 691 });
      expect(JSON.stringify(runnerView)).not.toContain(JSON.stringify(ice));
      const projected = visibleIce.runnerFutureEncounterAugmentation;
      expect(encounter.run?.attackedServerId).toBe("rd");
      expect(encounter.run?.encounteredIceId).toBe(ice);
      expect(encounter.pendingChoice?.source).toBe("ice_encounter.optional_counter_subroutine");
      const actual = choose(encounter, "use");
      expect(actual.cardInstances[ice]!.counters?.strain).toBe(1);
      expect(projected?.subroutines).toHaveLength(subs(actual).length);
      expect(projected?.effectiveStrength).toBe(
        getPlayerView(actual, "runner").run?.encounteredIce?.strength,
      );
      expect(getLegalActions(state, "corp")).toEqual([]);
      expect(state).toEqual(before);
    },
  );
  it("uses the same optional encounter effect and immediate strength loss on temporary HQ ICE", () => {
    const f = temporaryFixture();
    expect(f.state.cardInstances[f.ice]!.rezzed).toBe(false);
    expect(f.state.pendingChoice?.source).toBe(
      "ice_encounter.optional_counter_subroutine",
    );
    let s = choose(f.state, "use");
    expect(subs(s)).toHaveLength(3);
    expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(3);
    s = apply(s, offer(s, "runner", "continue_run"));
    s = choose(s, s.pendingChoice!.options[0]!.id);
    while (s.run) s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.corp.archives).toContain(f.ice);
    expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
    assertReplay(f.before, s);
  });
  it("binds the approved values, printing and exact Studio revision", () => {
    const spec = authoredCardSpecByDefinitionId(691)!;
    expect(spec.identity).toMatchObject({
      title: "Mule",
      side: "corp",
      cardType: "ice",
    });
    expect(spec.text.localizations?.de?.title).toBe("Maultier");
    expect(spec.engine.characteristics.numeric.rezCost).toBe(4);
    expect(spec.engine.characteristics.strength).toEqual({
      kind: "fixed",
      value: 4,
    });
    expect(spec.engine.characteristics.subtypes).toEqual(["sentry", "killer"]);
    expect(spec.printings[0]).toMatchObject({
      printingId: "maintenance_window_mw-c35",
      collectorNumber: "MW-C35",
      rarity: "uncommon",
    });
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-a20376c0-7ec5-4126-836a-8ea1085e6b58:62ae328f0a93da797305d13f61222499d8ea9d75371afa569bb1a497862fac63",
    });
  });
  it("retains counters across derez and a real second rez without retaining the purchased subroutine", () => {
    const f = fixture([]);
    let s = choose(f.state, "use");
    s = apply(s, offer(s, "runner", "continue_run"));
    derezInstalledCorpIce(s, f.ice);
    const before = structuredClone(s);
    s = apply(
      s,
      offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
    );
    s = apply(
      s,
      offer(s, "corp", "rez_ice", (a) => a.source === f.ice),
    );
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    s = choose(s, "decline");
    expect(subs(s)).toHaveLength(2);
    expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(3);
    assertReplay(before, s);
  });
  it("keeps face-down programs out of targets and new public events", () => {
    const f = fixture([266, 224]);
    const hidden = f.state.runner.rig.programs.find(
      (id) => f.state.cardInstances[id]!.definitionId === 224,
    )!;
    f.state.cardInstances[hidden]!.faceup = false;
    const before = structuredClone(f.state);
    let s = choose(f.state, "use");
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.pendingChoice!.options).toHaveLength(1);
    expect(s.pendingChoice!.options[0]!.value).not.toBe(hidden);
    expect(getPlayerView(s, "runner").opponent).not.toHaveProperty("gripOrHq");
    for (const event of s.eventLog.slice(before.eventLog.length))
      expect(JSON.stringify(toPublicEventForSide(event, "corp"))).not.toMatch(
        /Clown|224/,
      );
    s = choose(s, s.pendingChoice!.options[0]!.id);
    expect(s.runner.rig.programs).toContain(hidden);
    assertReplay(before, s);
  });
  it("breaks all three routines normally and retains the paid counter after passing", () => {
    const f = fixture();
    let s = choose(f.state, "use");
    for (const index of [0, 1, 2]) s = breakCurrentSubroutine(s, 266, index);
    const credits = s.runner.credits;
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.run?.phase).toBe("movement");
    expect(s.runner.credits).toBe(credits);
    expect(s.runner.rig.programs).toHaveLength(1);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(
      effectiveIceRunSubroutines(s, f.ice, CARD_DEFINITIONS_BY_ID[691]!).map(
        (x) => x.type,
      ),
    ).toEqual(["runner_lose_credits", "end_the_run"]);
    assertReplay(f.before, s);
  });
  it("offers each new encounter independently, keeps accumulating at zero strength and never accumulates temporary routines", () => {
    const f = fixture([]);
    f.state.runner.clicks = 10;
    const before = structuredClone(f.state);
    let s = f.state;
    for (let count = 1; count <= 6; count++) {
      if (count > 1)
        s = apply(
          s,
          offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
        );
      expect(s.pendingChoice?.source).toBe(
        "ice_encounter.optional_counter_subroutine",
      );
      s = choose(s, "use");
      expect(subs(s)).toHaveLength(3);
      expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(
        Math.max(0, 4 - count),
      );
      s = apply(s, offer(s, "runner", "continue_run"));
      expect(s.run).toBeUndefined();
      expect(s.cardInstances[f.ice]!.counters?.strain).toBe(count);
    }
    assertReplay(before, s);
  });
  it("uses ordinary program trash prevention without refunding strain", () => {
    const f = fixture([266, 250]);
    const target = f.state.runner.rig.programs.find(
      (id) => f.state.cardInstances[id]!.definitionId === 266,
    )!;
    const protector = f.state.runner.rig.programs.find(
      (id) => f.state.cardInstances[id]!.definitionId === 250,
    )!;
    let s = choose(f.state, "use");
    s = apply(s, offer(s, "runner", "continue_run"));
    s = choose(s, s.pendingChoice!.options.find((o) => o.value === target)!.id);
    const prevention = s.pendingChoice!.options.find(
      (o) => o.metadata?.sourceCardInstanceId === protector,
    )!;
    expect(prevention).toBeDefined();
    s = choose(s, prevention.id);
    s = choose(s, target);
    expect(s.runner.rig.programs).toContain(target);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    assertReplay(f.before, s);
  });
  it.each(["use", "decline"])(
    "resolves %s before breaking, with immediate persistent strain and replay",
    (option) => {
      const f = fixture();
      expect(f.state.pendingChoice?.source).toBe(
        "ice_encounter.optional_counter_subroutine",
      );
      expect(getLegalActions(f.state, "runner")).toEqual([]);
      const action = offer(f.state, "corp", "resolve_choice");
      expect(
        applyAction(f.state, {
          matchId: f.state.matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: f.state.stateVersion - 1,
          selectedChoices: {
            choiceId: f.state.pendingChoice!.choiceId,
            selectedOptionIds: [option],
          },
        }).ok,
      ).toBe(false);
      const s = choose(f.state, option);
      expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(
        option === "use" ? 1 : 0,
      );
      expect(subs(s).map((x) => x.type)).toEqual(
        option === "use"
          ? ["trash_installed_program", "runner_lose_credits", "end_the_run"]
          : ["runner_lose_credits", "end_the_run"],
      );
      expect(getPlayerView(s, "runner").run?.encounteredIce?.strength).toBe(
        option === "use" ? 3 : 4,
      );
      assertReplay(f.before, s);
    },
  );
  it("chooses a face-up program at resolution and uses the existing trash continuation", () => {
    const f = fixture();
    let s = choose(f.state, "use");
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.pendingChoice?.source).toContain("trash_installed_program");
    const target = s.runner.rig.programs[0]!;
    s = choose(s, s.pendingChoice!.options.find((o) => o.value === target)!.id);
    expect(s.runner.heap).toContain(target);
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    assertReplay(f.before, s);
  });
  it.each([0, 1, 5])(
    "adds without a target and loses only available credits (%i)",
    (credits) => {
      const f = fixture([]);
      f.state.runner.credits = credits;
      const before = structuredClone(f.state);
      let s = choose(f.state, "use");
      s = apply(s, offer(s, "runner", "continue_run"));
      expect(s.pendingChoice).toBeUndefined();
      expect(s.run).toBeUndefined();
      expect(s.runner.credits).toBe(Math.max(0, credits - 2));
      expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
      assertReplay(before, s);
    },
  );
});
