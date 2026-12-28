import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import {
  runnerExposeInstalledOpportunity,
  selectedRunnerExposeInstalledCardChoiceOptionIds,
} from "./expose-installed-card-choice";

describe("runner installed-card expose choice", () => {
  it("prefers an advanced remote root when all three positions are unseen", () => {
    const current = input();
    const choice = current.playerView.pendingChoice!;

    expect(
      selectedRunnerExposeInstalledCardChoiceOptionIds(
        current,
        choice,
        choice.options,
      ),
    ).toEqual(["card_hidden_remote_root"]);
  });

  it("moves to another position after the remote root was exposed exactly", () => {
    const current = input();
    current.eventTail.push(exposeEvent("r1", "root", 0));
    const choice = current.playerView.pendingChoice!;

    expect(
      selectedRunnerExposeInstalledCardChoiceOptionIds(
        current,
        choice,
        choice.options,
      ),
    ).toEqual(["card_hidden_remote_ice"]);
  });

  it("forgets the ICE slot replaced by a public Singapore City Grid swap", () => {
    const current = input();
    current.playerView.servers[1]!.ice.push({
      instanceId: "untouched-ice",
      known: false,
    });
    current.eventTail.push(
      exposeEvent("r1", "ice", 0),
      exposeEvent("r1", "ice", 1, 3),
      {
        eventId: 5,
        type: "resolve_choice",
        stateVersionBefore: 3,
        stateVersionAfter: 4,
        publicPayload: {
          actor: "corp",
          actionType: "resolve_choice",
          hiddenZoneAction: "hq_ice_swap_swap",
          serverId: "r1",
          iceIndex: 0,
        },
      },
    );
    expect(
      runnerExposeInstalledOpportunity(current)
        .unseenPositions.filter(
          (position) => position.serverId === "r1" && position.area === "ice",
        )
        .map((position) => position.index),
    ).toEqual([0]);
  });

  it("diagnoses a required expose target with no visible position binding", () => {
    const current = input();
    current.legalActions = [];
    current.playerView.stateVersion = 1;
    current.playerView.timingPoint = "runner_action.main";
    expect(() =>
      selectedRunnerExposeInstalledCardChoiceOptionIds(
        current,
        current.playerView.pendingChoice!,
        [{ id: "card_unbound", label: "Unbound" }],
      ),
    ).toThrow(expect.objectContaining({ code: "step_target_mismatch" }));
  });

  it("remembers the aligned outermost ICE positions exposed by one Guide event", () => {
    const current = input();
    current.eventTail.push({
      eventId: 3,
      type: "play_event",
      stateVersionBefore: 1,
      stateVersionAfter: 2,
      stateHashAfter: "hash-guide-expose",
      publicPayload: {
        actor: "runner",
        actionType: "play_event",
        revealKind: "expose",
        hiddenZoneAction: "v1911_expose_outermost_ice_each_data_fort",
        exposedServerIds: "hq,r1",
        exposedPositionKeys: "ice:0,ice:0",
        publicRevealDefinitionIds: "457,458",
        revealedCount: 2,
      },
    } as AiDecisionInput["eventTail"][number]);

    expect(
      runnerExposeInstalledOpportunity(current).unseenPositions.map(
        (position) => `${position.serverId}:${position.area}:${position.index}`,
      ),
    ).toEqual(["r1:root:0"]);
  });

  it("treats a replacement card at an exposed remote-root position as unseen", () => {
    const current = input();
    current.eventTail.push(
      exposeEvent("r1", "root", 0),
      installEvent("r1", "root", { replacedRootIndices: "0" }),
    );
    current.playerView.servers[1]!.root = [
      {
        instanceId: "replacement_remote_root",
        known: false,
        advancementCounters: 1,
      },
    ];
    const choice = current.playerView.pendingChoice!;
    choice.options = [
      { id: "card_hidden_remote_ice", label: "Remote 1 ICE 1" },
      { id: "card_replacement_remote_root", label: "Remote 1 Root 1" },
    ];

    expect(
      selectedRunnerExposeInstalledCardChoiceOptionIds(
        current,
        choice,
        choice.options,
      ),
    ).toEqual(["card_replacement_remote_root"]);
  });

  it("offers the unseen upgrade after a scored agenda vacates its exposed position", () => {
    const current = input();
    current.playerView.servers[1]!.root = [
      { instanceId: "remaining-upgrade", known: false },
    ];
    const choice = current.playerView.pendingChoice!;
    choice.minSelections = 0;
    choice.options = [
      { id: "card_remaining-upgrade", label: "Remote 1 Root 1" },
    ];
    current.eventTail.push(exposeEvent("r1", "root", 0), {
      eventId: 4,
      type: "score_agenda",
      stateVersionBefore: 2,
      stateVersionAfter: 3,
      publicPayload: {
        actor: "corp",
        actionType: "score_agenda",
        serverId: "r1",
        installPlacement: "root",
        installedPositionKey: "installed-position-v2:1",
        cardDefinitionId: 588,
      },
    });

    expect(
      selectedRunnerExposeInstalledCardChoiceOptionIds(
        current,
        choice,
        choice.options,
      ),
    ).toEqual(["card_remaining-upgrade"]);
  });

  it.each(["ice", "root"] as const)(
    "offers only the new %s after an additional installation",
    (area) => {
      const current = input();
      const server = current.playerView.servers[1]!;
      const observed = server[area][0]!;
      server[area].push({ instanceId: "new-installation", known: false });
      const choice = current.playerView.pendingChoice!;
      choice.minSelections = 0;
      choice.maxSelections = 2;
      choice.options = [
        { id: `card_${observed.instanceId}`, label: "Existing installation" },
        { id: "card_new-installation", label: "New installation" },
      ];
      current.eventTail.push(
        exposeEvent("r1", area, 0),
        installEvent("r1", area),
      );

      expect(
        selectedRunnerExposeInstalledCardChoiceOptionIds(
          current,
          choice,
          choice.options,
        ),
      ).toEqual(["card_new-installation"]);
    },
  );
});

function input(): AiDecisionInput {
  return {
    side: "runner",
    eventTail: [],
    playerView: {
      side: "runner",
      own: { gripOrHq: [] },
      opponent: { handCount: 0 },
      publicEvents: [],
      servers: [
        {
          id: "hq",
          ice: [{ instanceId: "hidden_hq_ice", known: false }],
          root: [],
        },
        {
          id: "r1",
          ice: [{ instanceId: "hidden_remote_ice", known: false }],
          root: [
            {
              instanceId: "hidden_remote_root",
              known: false,
              advancementCounters: 1,
            },
          ],
        },
      ],
      pendingChoice: {
        choiceId: "expose-choice",
        side: "runner",
        source: "p3_36.expose_installed_card:test",
        prompt: "Expose",
        kind: "select_cards",
        options: [
          { id: "card_hidden_hq_ice", label: "HQ ICE 1" },
          { id: "card_hidden_remote_ice", label: "Remote 1 ICE 1" },
          { id: "card_hidden_remote_root", label: "Remote 1 Root 1" },
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 1,
        visibility: "hidden_info_barrier",
      },
    },
  } as unknown as AiDecisionInput;
}

function exposeEvent(
  serverId: string,
  area: "ice" | "root",
  index: number,
  stateVersionAfter = 2,
): AiDecisionInput["eventTail"][number] {
  return {
    eventId: stateVersionAfter + 1,
    type: "resolve_choice",
    stateVersionBefore: stateVersionAfter - 1,
    stateVersionAfter,
    publicPayload: {
      actor: "runner",
      actionType: "resolve_choice",
      revealKind: "expose",
      exposedServerId: serverId,
      exposedArea: area,
      exposedIndex: index,
      exposedCardDefinitionId: area === "root" ? 588 : 457,
      ...(area === "root"
        ? { installedPositionKey: "installed-position-v2:1" }
        : {}),
    },
  } as AiDecisionInput["eventTail"][number];
}

function installEvent(
  serverId: string,
  placement: "ice" | "root",
  facts: Record<string, unknown> = {},
): AiDecisionInput["eventTail"][number] {
  return {
    eventId: 4,
    type: "install_card",
    stateVersionBefore: 2,
    stateVersionAfter: 3,
    stateHashAfter: `hash-install-${serverId}-${placement}`,
    publicPayload: {
      actor: "corp",
      actionType: "install_card",
      serverId,
      installPlacement: placement,
      ...facts,
    },
  } as AiDecisionInput["eventTail"][number];
}

it("limits optional exposure to the two best targets even when the central ICE is offered first", () => {
  const current = input();
  const choice = current.playerView.pendingChoice!;
  choice.minSelections = 0;
  choice.maxSelections = 2;
  for (const options of [choice.options, [...choice.options].reverse()]) {
    expect(
      selectedRunnerExposeInstalledCardChoiceOptionIds(
        current,
        choice,
        options,
      )?.sort(),
    ).toEqual(["card_hidden_remote_ice", "card_hidden_remote_root"]);
  }
});

it("fills all three optional slots while unseen and selects none once all positions are known", () => {
  const current = input();
  const choice = current.playerView.pendingChoice!;
  choice.minSelections = 0;
  choice.maxSelections = 3;
  const select = () =>
    selectedRunnerExposeInstalledCardChoiceOptionIds(
      current,
      choice,
      choice.options,
    );
  expect(select()?.sort()).toEqual(
    choice.options.map((option) => option.id).sort(),
  );
  current.eventTail.push(
    exposeEvent("r1", "root", 0, 2),
    exposeEvent("r1", "ice", 0, 3),
    exposeEvent("hq", "ice", 0, 4),
  );
  expect(runnerExposeInstalledOpportunity(current).unseenPositions).toEqual([]);
  expect(select()).toEqual([]);
});

it("rejects an incomplete optional exposure matrix instead of silently declining it", () => {
  const current = input();
  current.legalActions = [];
  current.playerView.stateVersion = 1;
  current.playerView.timingPoint = "runner_action.main";
  const choice = current.playerView.pendingChoice!;
  choice.minSelections = 0;
  choice.maxSelections = 3;
  choice.options.push({ id: "card_missing_position", label: "Unbound" });
  expect(() =>
    selectedRunnerExposeInstalledCardChoiceOptionIds(
      current,
      choice,
      choice.options,
    ),
  ).toThrow(expect.objectContaining({ code: "step_target_mismatch" }));
});

it("binds a known target through the current native card projection while selecting unseen options", () => {
  const current = input();
  const known = current.playerView.servers[0]!.ice[0]!;
  Object.assign(known, {
    instanceId: "known-hq-ice",
    known: true,
    definitionId: 457,
  });
  const choice = current.playerView.pendingChoice!;
  choice.minSelections = 0;
  choice.maxSelections = 3;
  choice.options[0]!.card = { ...known };
  expect(
    selectedRunnerExposeInstalledCardChoiceOptionIds(
      current,
      choice,
      choice.options,
    ),
  ).toEqual(["card_hidden_remote_root", "card_hidden_remote_ice"]);
});
