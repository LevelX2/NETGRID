import { describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { isBoundTemporaryEncounterReceiptPair } from "./run-window-temporary-encounter-receipts";

type Event = NonNullable<AiDecisionInput["eventTail"]>[number];

// Synthetic independent side-safe view and receipts corresponding to the
// native delayed-success intervention contract; no private match/seed data.
function fixture() {
  const ice = {
    instanceId: "temporary-ice",
    definitionId: 487,
    type: "ice",
    faceup: true,
    known: true,
    rezzed: false,
    controller: "corp",
  };
  const source = {
    instanceId: "upgrade",
    definitionId: 570,
    type: "upgrade",
    known: true,
    rezzed: true,
    faceup: true,
    controller: "corp",
  };
  const input = {
    side: "runner",
    playerView: {
      stateVersion: 13,
      run: {
        runId: 8,
        attackedServerId: "hq",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "hq", iceIndex: 0 },
        encounteredIce: {
          ...ice,
          effectiveRunQuote: {
            iceInstanceId: ice.instanceId,
            iceDefinitionId: ice.definitionId,
            iceGeometry: { kind: "temporary" },
          },
        },
      },
      servers: [{ id: "hq", root: [source], ice: [] }],
      specialZones: { setAside: [ice] },
    },
  } as unknown as AiDecisionInput;
  const open: Event = {
    eventId: 11,
    type: "continue_run",
    stateVersionBefore: 10,
    stateVersionAfter: 11,
    publicPayload: {
      actor: "runner",
      actionType: "continue_run",
      serverId: "hq",
      abilityFamily: "hidden-zone",
      abilityId: "p3_54_delayed_success_intervention_choice",
      hiddenZoneAction: "p3_54_delayed_success_intervention_choice",
      hiddenZoneBarrier: true,
      sourceDefinitionId: 570,
    },
  };
  const resolve: Event = {
    eventId: 12,
    type: "resolve_choice",
    stateVersionBefore: 11,
    stateVersionAfter: 12,
    publicPayload: {
      actor: "corp",
      actionType: "resolve_choice",
      serverId: "hq",
      abilityFamily: "hidden-zone",
      abilityId: "successful_run_temporary_encounter",
      hiddenZoneAction: "successful_run_temporary_encounter",
      hiddenZoneBarrier: true,
      sourceDefinitionId: 570,
      cardDefinitionId: 487,
      revealKind: "reveal",
    },
  };
  return { input, open, resolve };
}

describe("bound temporary-encounter public receipt pair", () => {
  it("admits the same-fort adjacent public reveal and exact current temporary encounter", () => {
    const f = fixture();
    expect(
      isBoundTemporaryEncounterReceiptPair(f.input, f.open, f.resolve),
    ).toBe(true);
  });
  it.each([
    "wrong-fort",
    "wrong-opening-fort",
    "wrong-source",
    "wrong-source-kind",
    "wrong-reveal",
    "wrong-reveal-kind",
    "missing-receipt",
    "nonadjacent",
    "wrong-actor",
    "unbound-choice",
    "hidden-card",
    "wrong-geometry",
    "wrong-instance",
    "duplicate-set-aside",
    "source-not-rezzed",
    "stale-pair",
  ])("fails closed for %s", (scenario) => {
    const f = fixture(),
      view = f.input.playerView;
    switch (scenario) {
      case "wrong-fort":
        f.resolve.publicPayload.serverId = "rd";
        break;
      case "wrong-opening-fort":
        f.open.publicPayload.serverId = "rd";
        break;
      case "wrong-source":
        f.resolve.publicPayload.sourceDefinitionId = 571;
        break;
      case "wrong-source-kind":
        f.open.publicPayload.sourceDefinitionId = 571;
        f.resolve.publicPayload.sourceDefinitionId = 571;
        view.servers[0]!.root[0]!.definitionId = 571;
        break;
      case "wrong-reveal":
        f.resolve.publicPayload.cardDefinitionId = 449;
        break;
      case "wrong-reveal-kind":
        delete f.resolve.publicPayload.revealKind;
        break;
      case "missing-receipt":
        expect(
          isBoundTemporaryEncounterReceiptPair(f.input, f.open, undefined),
        ).toBe(false);
        return;
      case "nonadjacent":
        f.resolve.stateVersionBefore = 12;
        f.resolve.stateVersionAfter = 13;
        break;
      case "wrong-actor":
        f.resolve.publicPayload.actor = "runner";
        break;
      case "unbound-choice":
        f.resolve.publicPayload.abilityId = "another_hidden_zone";
        break;
      case "hidden-card":
        view.specialZones!.setAside![0]!.known = false;
        break;
      case "wrong-geometry":
        delete view.run!.encounteredIce!.effectiveRunQuote!.iceGeometry;
        break;
      case "wrong-instance":
        view.specialZones!.setAside![0]!.instanceId = "other-ice";
        break;
      case "duplicate-set-aside":
        view.specialZones!.setAside!.push(
          structuredClone(view.specialZones!.setAside![0]!),
        );
        break;
      case "stale-pair":
        view.stateVersion = 14;
        break;
      case "source-not-rezzed":
        view.servers[0]!.root[0]!.rezzed = false;
        break;
    }
    expect(
      isBoundTemporaryEncounterReceiptPair(f.input, f.open, f.resolve),
    ).toBe(false);
  });
});
