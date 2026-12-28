import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import {
  aiInput,
  legalAction,
  server,
  visibleCard,
} from "../../semantic-ai-runtime-cutover.test-support";
import { runnerResourceLifecycleSignals } from "./resource-lifecycle-signals";
import { runnerResourceLifecycleActionDispositions } from "./resource-lifecycle-dispositions";
import { createRunnerResourceLifecycleModule } from "./resource-lifecycle-plan-module";

function fixture() {
  const trash = legalAction(
    "resource.trash",
    "runner",
    "activated_card_ability",
    "Trash resource",
    { credits: 0, clicks: 1 },
    {
      source: "resource-1",
      payload: {
        cardId: "resource-1",
        sourceDefinitionId: 48,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityKey: "trash_source_action",
        cardImplementationAbilityId: 63,
        cardImplementationTrashesSource: true,
      },
    },
  );
  const run = legalAction(
    "rs.rd",
    "runner",
    "start_run",
    "Run R&D",
    { credits: 0, clicks: 1 },
    { payload: { serverId: "rd" } },
  );
  const input = aiInput("runner", [trash, run]);
  Object.assign(input.playerView.own, { credits: 31, clicks: 2 });
  input.playerView.own.rig = [
    visibleCard("resource-1", "runner", "resource", {
      definitionId: 48,
    }),
  ];
  input.playerView.servers = [
    server("rd", [
      visibleCard("trace-1", "corp", "ice", {
        definitionId: 440,
        rezzed: true,
      }),
    ]),
  ];
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: 1,
    visibleSourceDefinitionsByInstanceId: {
      "resource-1": 48,
    },
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  input.playerView.servers[0]!.ice[0]!.effectiveRunQuote = {
    iceInstanceId: "trace-1",
    iceDefinitionId: 440,
    effectiveStrength: 4,
    subroutines: [{ id: "trace", type: "initiate_trace", traceLimit: 2 }],
  };
  const signals = () =>
    runnerResourceLifecycleSignals(input, candidates, () => {
      throw new Error("unexpected funding search");
    });
  return { input, trash, run, candidates, signals };
}

describe("Resource lifecycle visible trace liability", () => {
  it("admits removal at the exact cash and follow-click boundary", () => {
    const f = fixture();
    f.input.playerView.own.credits = 3;
    expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)?.phase).toBe("leave_play");
    f.input.playerView.own.credits = 2;
    expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)?.phase).toBe("retain");
  });

  it("materializes the exact canonical self-trash under the lifecycle owner", () => {
    const f = fixture();
    expect(
      f.candidates.find((c) => c.actionId === f.trash.actionId)
        ?.planOwnerBinding?.owner,
    ).toBe("runner.resource_lifecycle");
    const signal = f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)!;
    expect(signal).toMatchObject({
      phase: "leave_play",
      priorityClass: "P5",
      actionIds: [f.trash.actionId],
      evidenceCodes: expect.arrayContaining([
        "runner_resource_remove_visible_trace_liability",
        "runner_resource_leave_play_credit_loss:2",
        "runner_resource_start_turn_credit_gain:1",
        "runner_resource_visible_trace_source:trace-1",
      ]),
    });
    const module = createRunnerResourceLifecycleModule();
    const context = {
      input: f.input,
      actionCandidates: f.candidates,
      turnKey: "runner:0",
      domain: { resourceLifecycle: [signal], fundingNeeds: [] },
    };
    const proposal = module.discover(context)[0]!;
    expect(
      module
        .materialize(
          { ...proposal, instanceId: "lifecycle-1" } as never,
          {} as never,
          context,
        )
        .candidates.map((c) => c.candidate.actionId),
    ).toEqual([f.trash.actionId]);
  });

  it.each(["source", "version", "missing"])(
    "blocks the old removal plan after native %s drift",
    (fault) => {
      const f = fixture();
      const context = {
        input: f.input,
        actionCandidates: f.candidates,
        turnKey: "runner:0",
        domain: { resourceLifecycle: f.signals(), fundingNeeds: [] },
      };
      const module = createRunnerResourceLifecycleModule();
      const [proposal] = module.discover(context);
      const next = {
        ...context,
        input: {
          ...f.input,
          legalActions: f.input.legalActions.flatMap((action) => {
            if (action.actionId !== f.trash.actionId) return [action];
            if (fault === "missing") return [];
            return [fault === "source"
              ? { ...action, source: "other-instance" }
              : { ...action, expiresAtStateVersion: 0 }];
          }),
        },
      };
      expect(module.materialize(
        { ...proposal, instanceId: "lifecycle-1" } as never,
        {} as never,
        next,
      ).candidates).toEqual([]);
    },
  );

  it("does not read the Corp board when no self-trash candidate is relevant", () => {
    const f = fixture();
    Object.defineProperty(f.input.playerView, "servers", {
      get() {
        throw Error("irrelevant board scan");
      },
    });
    expect(
      runnerResourceLifecycleSignals(
        f.input,
        f.candidates.filter((c) => c.actionId !== f.trash.actionId),
        () => {
          throw Error("unexpected funding");
        },
      ),
    ).toEqual([]);
  });

  it("reads the current board once despite many unrelated action candidates", () => {
    const f = fixture();
    const board = f.input.playerView.servers;
    let reads = 0;
    Object.defineProperty(f.input.playerView, "servers", {
      get() {
        reads++;
        return board;
      },
    });
    const candidates = [
      ...Array.from(
        { length: 40 },
        () => f.candidates.find((c) => c.actionId === f.run.actionId)!,
      ),
      ...f.candidates,
    ];
    expect(
      runnerResourceLifecycleSignals(f.input, candidates, () => {
        throw Error("unexpected funding");
      })[0]!.phase,
    ).toBe("leave_play");
    expect(reads).toBe(1);
  });

  it.each(["missing", "instance", "definition"])(
    "rejects a %s current ICE packet instead of reading printed traces",
    (kind) => {
      const f = fixture();
      const ice = f.input.playerView.servers[0]!.ice[0]!;
      if (kind === "missing") delete ice.effectiveRunQuote;
      if (kind === "instance") ice.effectiveRunQuote!.iceInstanceId = "foreign";
      if (kind === "definition") ice.effectiveRunQuote!.iceDefinitionId = 658;
      expect(() => f.signals()).toThrow(/invalid_player_view_card_projection/);
    },
  );

  it.each(["root", "score"])(
    "rejects a known %s source with no definition",
    (zone) => {
      const f = fixture();
      f.input.playerView.servers = [];
      if (zone === "root") {
        const card = visibleCard("unknown-root", "corp", "asset", {
          rezzed: true,
        });
        delete card.definitionId;
        f.input.playerView.servers = [server("r1", [], [card])];
      } else {
        const card = visibleCard("unknown-score", "corp", "agenda");
        delete card.definitionId;
        f.input.playerView.opponent.scoreArea = [card];
      }
      expect(() => f.signals()).toThrow(/invalid_player_view_card_projection/);
    },
  );

  it("keeps an access-only trace bound to a following run", () => {
    const f = fixture();
    f.input.playerView.servers = [
      server(
        "r1",
        [],
        [
          visibleCard("access-trace", "corp", "upgrade", {
            definitionId: 584,
            rezzed: true,
          }),
        ],
      ),
    ];
    f.input.playerView.own.clicks = 1;
    expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)?.phase).toBe("retain");
    f.input.playerView.own.clicks = 2;
    expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)?.phase).toBe("leave_play");
  });

  it("retains income without an active visible trace source", () => {
    const f = fixture();
    f.input.playerView.servers = [];
    expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)).toMatchObject({
      phase: "retain",
      actionIds: [],
      rejectedActionIds: [f.trash.actionId],
    });
    expect(
      runnerResourceLifecycleActionDispositions(f.signals())[0]?.evidenceCode,
    ).toBe("runner_resource_self_trash_deferred_without_visible_hazard");
  });

  it.each(["hidden", "unrezzed", "archived"])(
    "does not treat a %s trace card as an active source",
    (kind) => {
      const f = fixture();
      const card = f.input.playerView.servers[0]!.ice[0]!;
      if (kind === "hidden") card.known = false;
      if (kind === "unrezzed") card.rezzed = false;
      if (kind === "archived")
        f.input.playerView.servers = [server("archives", [], [card])];
      expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)?.phase).toBe("retain");
    },
  );

  it.each(["clicks", "credits", "run"])(
    "defers removal when %s cannot preserve follow capacity",
    (kind) => {
      const f = fixture();
      if (kind === "clicks") f.input.playerView.own.clicks = 1;
      if (kind === "credits") f.input.playerView.own.credits = 2;
      if (kind === "run") f.input.legalActions = [f.trash];
      expect(f.signals().find((signal) => signal.sourceCardInstanceId === f.trash.source)).toMatchObject({
        phase: "retain",
        evidenceCodes: expect.arrayContaining([
          "runner_resource_trace_liability_removal_deferred_without_follow_capacity",
        ]),
      });
    },
  );

  it.each(["version", "source", "capability", "cost", "definition"])(
    "leaves an invalid %s binding unassessed",
    (kind) => {
      const f = fixture();
      if (kind === "version") f.trash.expiresAtStateVersion = 0;
      if (kind === "source") f.trash.payload!.cardId = "another-source";
      if (kind === "capability")
        f.trash.payload!.cardImplementationAbilityKey = "another-capability";
      if (kind === "cost") f.trash.costs = [{ clicks: 2 }];
      if (kind === "definition")
        f.input.playerView.own.rig![0]!.definitionId =
          syntheticCardDefinitionId("unknown-resource");
      expect(f.signals()).toEqual([]);
    },
  );
});
