import { afterEach, expect, it, vi } from "vitest";
import {
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "../index";
import * as registry from "../card-implementations/registry";
import {
  juniperSetup,
  enterJuniper,
  currentJuniper,
  addRigCard,
  apply,
} from "../test-fixtures/juniper-samurai-fixture";
import { captureInstalledCardEncounterSnapshot } from "./encounter-installed-card-snapshot";
import { installedCardEncounterProjection } from "../game/view/installed-card-encounter-projection";
import { projectVisibleIceAfterPassiveRunnerInstall } from "./ice-strength-modifiers";
import { removeFromAllZones } from "../game/state/zone-mutation";
import { addCorpCardToHqForTest } from "../test-fixtures/index-test-helpers";

afterEach(() => vi.restoreAllMocks());

const variants = (["program", "hardware", "both"] as const).flatMap((types) =>
  [2, 3].flatMap((divisor) =>
    [false, true].map((temporary) => ({ types, divisor, temporary })),
  ),
);

it.each(variants)(
  "uses the same parameterized count at entry and projection: $types / $divisor, temporary $temporary",
  ({ types, divisor, temporary }) => {
    const original = registry.cardImplementationForDefinitionId;
    const implementation = original(1026)!;
    const profile = implementation.iceEncounter!;
    if (profile.kind !== "installed_card_count_strength_and_subroutines")
      throw Error("missing_count_profile");
    const cardTypes =
      types === "both" ? (["program", "hardware"] as const) : [types];
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) =>
        id === 1026
          ? {
              ...implementation,
              iceEncounter: { ...profile, cardTypes, divisor },
            }
          : original(id),
    );
    // One breaker, one inactive hosted program, one host and four hardware cards.
    const f = juniperSetup(5, { temporary });
    const host = addRigCard(f.state, 245, "host");
    const child = addRigCard(f.state, 660, "hosted");
    f.state.cardInstances[child]!.hostedOn = host;
    f.state.cardInstances[child]!.maintenance = true;
    const expectedCount =
      types === "program" ? 3 : types === "hardware" ? 4 : 7;
    const expectedValue = Math.floor(expectedCount / divisor);
    if (!temporary) {
      const offer = getLegalActions(f.state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === f.ice &&
          a.payload?.serverId === "rd",
      )!;
      const quote = JSON.parse(
        String(offer.payload!.postInstallEffectiveRunQuoteJson),
      );
      expect(quote).toMatchObject({
        encounterStrength: expectedValue,
        installedCardEncounter: {
          installedCount: expectedCount,
          value: expectedValue,
          assumption: "same_installed_cards_at_entry",
        },
      });
      expect(quote.subroutines).toHaveLength(expectedValue);
    }
    const entered = enterJuniper(f);
    expect(entered.state.run!.encounterInstalledCardSnapshot).toMatchObject({
      sourceCardInstanceId: entered.ice,
      runId: entered.state.run!.runId,
      installedCount: expectedCount,
      value: expectedValue,
    });
    expect(currentJuniper(entered.state).strength).toBe(expectedValue);
    expect(
      currentJuniper(entered.state).effectiveRunQuote!.subroutines,
    ).toHaveLength(expectedValue);
    expect(() =>
      captureInstalledCardEncounterSnapshot(entered.state, entered.ice),
    ).toThrow("already_captured");
    const next = apply(
      entered.state,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(
      replayEvents(
        entered.before,
        next.eventLog.slice(entered.before.eventLog.length),
      ),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(next) });
  },
);

it("recomputes future entry facts after rig changes, preserves the current receipt and refuses an unproven future", () => {
  const f = juniperSetup(5);
  let s = apply(
    f.state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === f.ice &&
      a.payload?.serverId === "rd",
  );
  // Controlled rezzed board before a run; projection must not mutate it.
  s.cardInstances[f.ice]!.rezzed = true;
  s.cardInstances[f.ice]!.faceup = true;
  const before = hashState(s);
  const visible = getPlayerView(s, "runner").servers.find((s) => s.id === "rd")!
    .ice[0]!;
  expect(visible.effectiveRunQuote).toMatchObject({
    effectiveStrength: 0,
    encounterStrength: 2,
    installedCardEncounter: {
      assumption: "same_installed_cards_at_entry",
      stateVersion: s.stateVersion,
      value: 2,
    },
  });
  expect(hashState(s)).toBe(before);
  expect(
    projectVisibleIceAfterPassiveRunnerInstall(224, visible),
  ).toBeUndefined();
  addRigCard(s, 193, "new-counted-card");
  expect(
    getPlayerView(s, "runner").servers.find((s) => s.id === "rd")!.ice[0]!
      .effectiveRunQuote,
  ).toMatchObject({
    encounterStrength: 3,
    installedCardEncounter: { value: 3 },
  });
  s.cardInstances[f.rig[0]!]!.faceup = false;
  expect(installedCardEncounterProjection(s, f.ice)).toEqual({
    complete: false,
    reason: "installed_card_visibility_unproven",
  });
  const unknown = getPlayerView(s, "corp").servers.find((s) => s.id === "rd")!
    .ice[0]!;
  expect(unknown.effectiveRunQuote).toBeUndefined();
  expect(unknown.effectiveRunQuoteUnavailable).toEqual({
    status: "unknown",
    reason: "installed_card_visibility_unproven",
    stateVersion: s.stateVersion,
    iceInstanceId: f.ice,
    iceDefinitionId: 1026,
  });

  const active = enterJuniper(juniperSetup(6));
  const removed = active.rig[0]!;
  removeFromAllZones(active.state, removed);
  active.state.runner.heap.push(removed);
  active.state.cardInstances[removed]!.zone = { side: "runner", zone: "heap" };
  expect(
    currentJuniper(active.state).effectiveRunQuote!.installedCardEncounter,
  ).toMatchObject({
    assumption: "current_encounter",
    installedCount: 6,
    value: 3,
  });
  for (const variant of ["run", "source", "version"] as const) {
    const damaged = structuredClone(active.state);
    const receipt = damaged.run!.encounterInstalledCardSnapshot!;
    if (variant === "run") receipt.runId++;
    if (variant === "source")
      receipt.sourceCardInstanceId = addCorpCardToHqForTest(damaged, 1026, "foreign-same-definition");
    if (variant === "version") receipt.stateVersion = damaged.stateVersion + 1;
    expect(() => getPlayerView(damaged, "runner")).toThrow(
      "encounter_installed_card_snapshot_binding_invalid",
    );
  }
});
