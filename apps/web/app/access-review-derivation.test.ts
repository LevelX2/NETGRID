import { type CardDefinitionId } from "@netgrid/shared";
import type {
  LegalAction,
  PlayerView,
  PublicGameEvent,
  Side,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import {
  accessRevealFromLatestEvent,
  accessRevealFromCurrentRun,
  exposedBoardIceForReview,
  exposeReviewFromLatestEvent,
  gypsyScheduleAnalyzerRevealFromPendingChoice,
  hqAgendaRevealFromLatestEvent,
  nextOpponentReveal,
  retainedSecurityPurgeRevealEvent,
  securityPurgeRevealFromLatestEvent,
} from "../features/actions/access-review-derivation";
import { retainedExposeReviewEvent } from "./action-board-ui";

describe("Ice and Data’s Guide to the Net presentation", () => {
  const exposure = event(100, {
    actionType: "play_event",
    actor: "runner",
    sourceTitle: "Ice and Data’s Guide to the Net",
    sourceDefinitionId: 304,
    hiddenZoneAction: "v1911_expose_outermost_ice_each_data_fort",
    publicRevealKind: "expose",
    publicRevealDefinitionIds: "589,589,601",
    exposedServerIds: "hq,rd,r1",
    exposedPositionKeys: "ice:0,ice:0,ice:1",
    exposedServerLabels: "HQ,R&D,Remote 1",
  });
  const details = {
    589: catalogCard(589, "Wall of Static", "ice"),
    601: catalogCard(601, "Quandary", "ice"),
  };

  it("holds every exposed copy in server order until the event is confirmed", () => {
    const events = [exposure, event(101, { actionType: "gain_credit" })];
    const pending = retainedExposeReviewEvent(events, null);
    const catalog = { ...details, 9145: catalogCard(9145, "Unrevealed Sentinel", "agenda") };
    expect(exposeReviewFromLatestEvent(event(99, { actionType: "play_event" }), catalog, "runner")).toBeNull();
    expect(exposeReviewFromLatestEvent(event(99, { actionType: "play_event" }), catalog, "corp")).toBeNull();
    const review = exposeReviewFromLatestEvent(
      pending ?? undefined,
      catalog,
      "runner",
    );

    expect(
      review?.cards.map((card) => [card.definitionId, card.known]),
    ).toEqual([
      [589, true],
      [589, true],
      [601, true],
    ]);
    expect(review?.serverLabels).toEqual(["HQ", "F&E", "Remote 1"]);
    const corpReview = exposeReviewFromLatestEvent(pending ?? undefined, catalog, "corp");
    expect(corpReview?.cards).toEqual(review?.cards);
    expect(corpReview?.serverLabels).toEqual(review?.serverLabels);
    for (const rendered of [review, corpReview]) expect(JSON.stringify(rendered)).not.toContain("Unrevealed Sentinel");
    expect(retainedExposeReviewEvent(events, exposure.eventId)).toBeNull();
  });

  it("turns over only the public outer ICE in the matching board state", () => {
    const review = exposeReviewFromLatestEvent(exposure, details, "runner")!;
    const hiddenIce = (instanceId: string) => ({
      instanceId,
      known: false,
      rezzed: false,
    });
    const view = {
      stateVersion: exposure.stateVersionAfter,
      servers: [
        { id: "hq", label: "HQ", ice: [hiddenIce("hq_outer")], root: [] },
        { id: "rd", label: "R&D", ice: [hiddenIce("rd_outer")], root: [] },
        {
          id: "r1",
          label: "Remote 1",
          ice: [hiddenIce("remote_inner"), hiddenIce("remote_outer")],
          root: [hiddenIce("remote_root")],
        },
      ],
    } satisfies Pick<PlayerView, "stateVersion" | "servers">;

    const exposed = exposedBoardIceForReview(review, view);
    expect([...exposed.keys()]).toEqual([
      "hq_outer",
      "rd_outer",
      "remote_outer",
    ]);
    expect(exposed.get("remote_outer")).toMatchObject({
      instanceId: "remote_outer",
      definitionId: 601,
      known: true,
      rezzed: false,
    });
    expect(view.servers[2]?.ice.every((card) => !card.known)).toBe(true);
    expect(
      exposedBoardIceForReview(review, { ...view, stateVersion: 3 }).size,
    ).toBe(0);
  });
});

describe("Access outcome presentation", () => {
  it("binds a settled payment to this access, including copies and undo", () => {
    const first = event(100, {
      actionType: "access_card", actor: "runner", cardDefinitionId: 115,
      title: "Doppelganger Antibody", serverLabel: "R&D",
      ambushPaymentChoiceOpened: true, ambushPaymentAmount: 2,
    });
    const second = { ...first, eventId: 102 };
    const decline = event(101, {
      actionType: "resolve_choice", actor: "corp", ambushDefinitionId: 115,
      ambushPaymentDeclined: true, ambushPaidCost: 0,
    });
    const paid = event(103, {
      actionType: "resolve_choice", actor: "corp", ambushDefinitionId: 115, ambushPaidCost: 2,
    });
    const show = (access: PublicGameEvent, events: PublicGameEvent[]) =>
      accessRevealFromLatestEvent(access, {}, [], "runner", events)!;
    const history = [first, decline, second, paid];
    expect(show(first, history).followupNotices).toEqual([{ kind: "declined" }]);
    expect(show(second, history).followupNotices).toEqual([{ kind: "paid", amount: 2 }]);
    expect(show(second, history).status).toBeUndefined();
    expect(show(first, [first, second, paid]).followupNotices).toEqual([]);
    expect(show(first, [{ ...first, historyRevision: 1 }, paid]).followupNotices).toEqual([]);
    const unrelated = { ...paid, publicPayload: { ...paid.publicPayload, ambushDefinitionId: 116 } };
    expect(show(first, [first, unrelated]).status).toEqual({ kind: "pending", amount: 2, own: false });
  });

  it("explains a lethal Fetal AI access before any steal choice", () => {
    const access = event(100, {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 9145,
      title: "Fetal AI",
      serverLabel: "R&D",
      damageResolved: true,
      damageType: "net",
      damageAmount: 2,
      runnerGripBefore: 1,
      runnerGripAfter: 0,
      flatline: true,
    });

    expect(
      accessRevealFromLatestEvent(
        access,
        { 9145: catalogCard(9145, "Fetal AI", "agenda") },
        [],
        "runner",
        [access],
      ),
    ).toMatchObject({
      eventId: 100,
      status: {
        kind: "damage",
        amount: 2,
        damageType: "net",
        own: true,
        gripBefore: 1,
      },
      actions: [],
    });
  });

  it("adds the public trash outcome to the retained Setup access", () => {
    const access = event(101, {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 552,
      title: "Setup!",
      serverLabel: "R&D",
    });
    const trash = event(102, {
      actionType: "trash_accessed_card",
      actor: "runner",
      cardDefinitionId: 552,
      title: "Setup!",
      serverLabel: "R&D",
    });

    expect(
      accessRevealFromLatestEvent(
        access,
        {
          552: catalogCard(552, "Setup!", "asset"),
        },
        [],
        "corp",
        [access, trash],
      ),
    ).toMatchObject({
      eventId: 101,
      outcome: { kind: "trashed", actorSide: "runner" },
    });
  });

  it.each([
    ["R&D", "rd"],
    ["HQ", "hq"],
    ["Archive", "archives"],
    ["Remote 1", "remote_root"],
  ])(
    "presents a stolen agenda from %s as a read-only confirmation",
    (serverLabel, accessOrigin) => {
      const access = event(2, {
        actionType: "access_card",
        actor: "runner",
        cardDefinitionId: 9148,
        title: "Public Agenda",
        serverLabel,
        accessOrigin,
      });
      const steal = event(3, {
        actionType: "steal_agenda",
        actor: "runner",
        cardDefinitionId: 9148,
      });

      expect(
        accessRevealFromLatestEvent(
          access,
          {
            9148: catalogCard(9148, "Public Agenda", "agenda"),
          },
          [],
          "corp",
          [access, steal],
        ),
      ).toMatchObject({
        eventId: access.eventId,
        outcome: { kind: "stolen", actorSide: "runner" },
        actions: [],
        card: {
          definitionId: 9148,
          title: "Public Agenda",
          type: "agenda",
        },
      });
    },
  );

  it("separates central root upgrades from HQ, R&D and Archives cards", () => {
    const details = {
      9151: catalogCard(9151, "Root Upgrade", "upgrade"),
      9152: catalogCard(9152, "Central Card", "operation"),
    };
    const hqRoot = accessRevealFromLatestEvent(
      event(103, {
        actionType: "access_card",
        actor: "runner",
        cardDefinitionId: 9151,
        title: "Root Upgrade",
        serverLabel: "HQ",
        accessOrigin: "central_root",
        accessIndex: 0,
        effectiveAccessCount: 4,
        serverCardOrigin: "hq",
        currentAccessGroup: "installed_upgrades",
        serverCardsAccessed: 0,
        serverCardsTotal: 3,
        installedUpgradesAccessed: 1,
        installedUpgradesTotal: 1,
      }),
      details,
      [],
      "runner",
    );
    const hqCard = accessRevealFromLatestEvent(
      event(104, {
        actionType: "access_card",
        actor: "runner",
        cardDefinitionId: 9152,
        title: "Central Card",
        serverLabel: "HQ",
        accessOrigin: "hq",
        accessIndex: 3,
        effectiveAccessCount: 4,
        serverCardOrigin: "hq",
        currentAccessGroup: "server_cards",
        serverCardsAccessed: 3,
        serverCardsTotal: 3,
        installedUpgradesAccessed: 1,
        installedUpgradesTotal: 1,
      }),
      details,
      [],
      "runner",
    );
    const rdRoot = accessRevealFromLatestEvent(
      event(105, {
        actionType: "access_card",
        actor: "runner",
        cardDefinitionId: 9151,
        title: "Root Upgrade",
        serverLabel: "R&D",
        accessOrigin: "central_root",
      }),
      details,
      [],
      "runner",
    );
    const archivesCard = accessRevealFromLatestEvent(
      event(106, {
        actionType: "access_card",
        actor: "runner",
        cardDefinitionId: 9152,
        title: "Central Card",
        serverLabel: "Archive",
        accessOrigin: "archives",
      }),
      details,
      [],
      "runner",
    );

    expect(hqRoot).toMatchObject({
      serverLabel: "HQ",
      accessOrigin: "central_root",
      hasMoreAccesses: true,
    });
    expect(hqCard).toMatchObject({
      serverLabel: "HQ",
      accessOrigin: "hq",
      hasMoreAccesses: false,
    });
    expect(rdRoot).toMatchObject({
      serverLabel: "F&E",
      accessOrigin: "central_root",
    });
    expect(archivesCard).toMatchObject({
      serverLabel: "Archiv",
      accessOrigin: "archives",
    });
  });

  it("counts repeated R&D card definitions by position in their own group", () => {
    const firstAccess = event(12, {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 449,
      title: "Data Wall",
      serverLabel: "R&D",
      accessIndex: 0,
      baseAccessCount: 4,
      effectiveAccessCount: 4,
    });
    const secondAccess = event(13, {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 519,
      title: "Urban Renewal",
      serverLabel: "R&D",
      accessIndex: 1,
      baseAccessCount: 4,
      effectiveAccessCount: 4,
    });
    const thirdAccess = event(14, {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 449,
      title: "Data Wall",
      serverLabel: "R&D",
      accessIndex: 2,
      baseAccessCount: 4,
      effectiveAccessCount: 4,
    });
    const fourthAccess = event(15, {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 519,
      title: "Urban Renewal",
      serverLabel: "R&D",
      accessIndex: 3,
      baseAccessCount: 4,
      effectiveAccessCount: 4,
    });

    const accesses = [firstAccess, secondAccess, thirdAccess, fourthAccess];
    accesses.forEach((access, index) =>
      Object.assign(access.publicPayload, {
        serverCardOrigin: "rd",
        currentAccessGroup: "server_cards",
        serverCardsAccessed: index + 1,
        serverCardsTotal: 4,
        installedUpgradesAccessed: 0,
        installedUpgradesTotal: 0,
      }),
    );
    expect(
      accesses.map(
        (access) =>
          accessRevealFromLatestEvent(access, {}, [], "runner", accesses)
            ?.accessProgress?.serverCardsAccessed,
      ),
    ).toEqual([1, 2, 3, 4]);
  });

  it("keeps the two-card R&D count separate from an installed upgrade", () => {
    const payload = {
      actionType: "access_card",
      actor: "runner",
      cardDefinitionId: 9151,
      title: "Upgrade from R&D",
      serverLabel: "R&D",
      accessOrigin: "rd",
      accessIndex: 1,
      effectiveAccessCount: 3,
      serverCardOrigin: "rd",
      currentAccessGroup: "server_cards",
      serverCardsAccessed: 1,
      serverCardsTotal: 2,
      installedUpgradesAccessed: 1,
      installedUpgradesTotal: 1,
    };
    const review = accessRevealFromLatestEvent(
      event(106, payload),
      {
        9151: catalogCard(9151, "Upgrade from R&D", "upgrade"),
      },
      [],
      "runner",
    );
    expect(review?.accessProgress).toMatchObject({
      currentAccessGroup: "server_cards",
      serverCardsAccessed: 1,
      serverCardsTotal: 2,
      installedUpgradesAccessed: 1,
      installedUpgradesTotal: 1,
    });
    expect(() =>
      accessRevealFromLatestEvent(
        event(107, {
          ...payload,
          serverCardsAccessed: 4,
        }),
        {},
        [],
        "runner",
      ),
    ).toThrow("access_progress_payload_invalid");
  });

  it("counts Highlighter bonus accesses only within the R&D group", () => {
    const progress = {
      serverCardOrigin: "rd",
      currentAccessGroup: "server_cards",
      serverCardsAccessed: 3,
      serverCardsTotal: 3,
      installedUpgradesAccessed: 1,
      installedUpgradesTotal: 1,
    };
    const payload = {
      actionType: "access_card",
      actor: "runner",
      serverLabel: "R&D",
      accessOrigin: "rd",
      cardDefinitionId: 9152,
      title: "R&D Card",
      accessIndex: 3,
      effectiveAccessCount: 4,
      baseAccessCount: 2,
      highlighterCounterCount: 3,
      highlighterAccessBonus: 2,
      ...progress,
    };
    expect(
      accessRevealFromLatestEvent(event(106, payload), {}, [], "runner")
        ?.followupNotices,
    ).toEqual([{ kind: "highlighter", current: 3, total: 3, count: 3 }]);
    expect(
      accessRevealFromLatestEvent(
        event(107, {
          ...payload,
          currentAccessGroup: "installed_upgrades",
          serverCardsAccessed: 0,
          accessIndex: 0,
        }),
        {},
        [],
        "runner",
      )?.followupNotices,
    ).toEqual([]);
  });

  it("uses the current PlayerView progress after reconnect without an access event", () => {
    const accessProgress = {
      serverCardOrigin: "hq" as const,
      currentAccessGroup: "server_cards" as const,
      serverCardsAccessed: 2,
      serverCardsTotal: 3,
      installedUpgradesAccessed: 1,
      installedUpgradesTotal: 1,
    };
    const view = {
      stateVersion: 23,
      run: {
        attackedServerId: "hq",
        accessedCard: {
          instanceId: "hq_card",
          definitionId: 9152,
          known: true,
          title: "HQ Card",
          type: "operation",
        },
        breach: { serverId: "hq", remainingCount: 1, accessProgress },
      },
    } as unknown as PlayerView;
    const review = accessRevealFromCurrentRun(view, {}, [], "runner", [], null);
    expect(review?.accessProgress).toEqual(accessProgress);
    expect(review?.accessOrigin).toBe("hq");
    expect(review?.hasMoreAccesses).toBe(true);
  });
});

describe("Gypsy Schedule Analyzer reveal review", () => {
  it("opens an empty stepwise R&D reveal review from the pending choice", () => {
    const view = gypsyView({
      stateVersion: 7,
      choiceId: "gypsy_rd_reveal_run_1_7",
      choiceStateVersion: 7,
      optionId: "reveal_next",
      optionLabel: "Erste R&D-Karte zeigen",
    });
    const action = choiceAction("gypsy_rd_reveal_run_1_7");

    const review = gypsyScheduleAnalyzerRevealFromPendingChoice(
      view,
      { 588: catalogCard(588, "Unrevealed Gypsy Sentinel", "agenda") },
      [action],
      "runner",
      [
        {
          ...event(106, {
            actionType: "continue_run",
            hiddenZoneAction: "gypsy_schedule_analyzer_reveal_choice_opened",
            sourceDefinitionId: 42,
            sourceTitle: "Gypsy™ Schedule Analyzer",
          }),
          stateVersionAfter: 7,
        },
      ],
    );

    expect(review).toMatchObject({
      eventId: "gypsy-rd-reveal:7:gypsy_rd_reveal_run_1_7",
      kind: "gypsy_rd_reveal",
      serverLabel: "F&E",
      description: {
        kind: "gypsy_rd",
        source: { definitionId: 42, title: "Gypsy™ Schedule Analyzer" },
        count: 0,
      },
      status: { kind: "first" },
      choiceAction: action,
    });
    expect(review?.choice?.options.map((option) => option.id)).toEqual([
      "reveal_next",
    ]);
    expect(review?.revealedCards).toEqual([]);
    expect(JSON.stringify(review)).not.toContain("Unrevealed Gypsy Sentinel");
  });

  it("keeps the cumulative revealed R&D list while the finish choice is pending", () => {
    const view = gypsyView({
      stateVersion: 10,
      choiceId: "gypsy_rd_reveal_run_1_10",
      choiceStateVersion: 10,
      optionId: "finish",
      optionLabel: "Agenda nach HQ legen und R&D mischen",
    });
    const action = choiceAction("gypsy_rd_reveal_run_1_10");
    const review = gypsyScheduleAnalyzerRevealFromPendingChoice(
      view,
      {
        596: catalogCard(596, "Simple Economy Operation", "operation"),
        588: catalogCard(588, "Simple Agenda", "agenda"),
      },
      [action],
      "runner",
      [
        event(107, {
          actionType: "resolve_choice",
          hiddenZoneAction: "gypsy_schedule_analyzer_reveal_next",
          publicRevealDefinitionIds: "11005",
          publicRevealTitles: "Old Card",
        }),
        {
          ...event(108, {
            actionType: "resolve_choice",
            sourceDefinitionId: 42,
            sourceTitle: "Gypsy™ Schedule Analyzer",
            hiddenZoneAction: "gypsy_schedule_analyzer_reveal_next",
            publicRevealDefinitionIds: "596,588",
            publicRevealTitles: "Simple Economy Operation||Simple Agenda",
            revealedAgendaDefinitionIds: "588",
            revealedCount: 2,
          }),
          stateVersionAfter: 10,
        },
      ],
    );

    expect(review).toMatchObject({
      eventId: 108,
      kind: "gypsy_rd_reveal",
      status: { kind: "agenda" },
      choiceAction: action,
    });
    expect(review?.revealedCards?.map((card) => card.title)).toEqual([
      "Simple Economy Operation",
      "Simple Agenda",
    ]);
    expect(review?.choice?.options.map((option) => option.id)).toEqual([
      "finish",
    ]);
    expect(JSON.stringify(review)).not.toContain("cardInstances");
  });
});

describe("Security Purge reveal review", () => {
  it("shows the revealed R&D cards when Security Purge finds no ICE", () => {
    const review = securityPurgeRevealFromLatestEvent(
      event(109, {
        actionType: "score_agenda",
        actor: "corp",
        title: "Security Purge",
        sourceDefinitionId: 428,
        agendaAbility: "agenda_purge",
        hiddenZoneAction: "agenda_purge_rd_top3",
        publicRevealDefinitionIds: "594,596,588",
        publicRevealTitles:
          "Simple Economy Asset||Simple Economy Operation||Simple Agenda",
        revealedCount: 3,
        revealedIceCount: 0,
        trashedCount: 3,
        agendaPurgeTargetChoiceOpened: false,
      }),
      {
        594: catalogCard(594, "Simple Economy Asset", "asset"),
        596: catalogCard(596, "Simple Economy Operation", "operation"),
        588: catalogCard(588, "Simple Agenda"),
      },
      "corp",
    );

    expect(review).toMatchObject({
      eventId: 109,
      kind: "security_purge_reveal",
      serverLabel: "F&E",
      description: {
        kind: "rd_cards",
        source: { definitionId: 428, title: "Security Purge" },
        count: 3,
      },
      status: { kind: "noIce", count: 3 },
      sourceCardDisposition: "trashed",
      dismissLabel: "seen",
    });
    expect(review?.revealedCards?.map((card) => card.title)).toEqual([
      "Simple Economy Asset",
      "Simple Economy Operation",
      "Simple Agenda",
    ]);
    expect(JSON.stringify(review)).not.toContain("cardInstances");
  });

  it("retains a no-ICE reveal until it is explicitly dismissed", () => {
    const reveal = event(109, {
      actionType: "score_agenda",
      actor: "corp",
      agendaAbility: "agenda_purge",
      hiddenZoneAction: "agenda_purge_rd_top3",
      publicRevealDefinitionIds: "594",
      revealedCount: 1,
      revealedIceCount: 0,
      trashedCount: 1,
      agendaPurgeTargetChoiceOpened: false,
    });
    const laterAction = {
      ...event(110, {
        actionType: "mandatory_draw",
        actor: "corp",
      }),
      stateVersionAfter: 8,
    };

    expect(
      retainedSecurityPurgeRevealEvent([reveal, laterAction], [])?.eventId,
    ).toBe(109);
    expect(
      retainedSecurityPurgeRevealEvent([reveal, laterAction], [109]),
    ).toBeNull();
  });

  it("does not cover the active corp target-choice panel", () => {
    const reveal = event(111, {
      actionType: "score_agenda",
      actor: "corp",
      agendaAbility: "agenda_purge",
      hiddenZoneAction: "agenda_purge_rd_top3_target_choice",
      publicRevealDefinitionIds: "589,594",
      revealedCount: 2,
      revealedIceCount: 1,
      pendingTrashCount: 1,
      agendaPurgeTargetChoiceOpened: true,
    });

    expect(
      retainedSecurityPurgeRevealEvent([reveal], [], {
        suppressTargetChoiceOpened: true,
      }),
    ).toBeNull();
    expect(
      retainedSecurityPurgeRevealEvent([reveal], [], {
        suppressTargetChoiceOpened: false,
      })?.eventId,
    ).toBe(111);
  });

  it("stops retaining the initial reveal after Security Purge target choice resolves", () => {
    const reveal = event(111, {
      actionType: "score_agenda",
      actor: "corp",
      agendaAbility: "agenda_purge",
      hiddenZoneAction: "agenda_purge_rd_top3_target_choice",
      publicRevealDefinitionIds: "589,594",
      revealedCount: 2,
      revealedIceCount: 1,
      pendingTrashCount: 1,
      agendaPurgeTargetChoiceOpened: true,
    });
    const resolved = event(112, {
      actionType: "resolve_choice",
      actor: "corp",
      agendaAbility: "agenda_purge",
      hiddenZoneAction: "agenda_purge_install_targets",
      agendaPurgeTargetChoiceResolved: true,
    });

    expect(retainedSecurityPurgeRevealEvent([reveal, resolved], [])).toBeNull();
  });
});

describe("Corporate Negotiating Center reveal review", () => {
  it("builds a persistent HQ agenda reveal review with visible agenda cards", () => {
    const review = hqAgendaRevealFromLatestEvent(
      event(113, {
        actionType: "resolve_choice",
        actor: "corp",
        hiddenZoneAction: "corp_hq_agenda_reveal",
        sourceTitle: "Corporate Negotiating Center",
        sourceDefinitionId: 526,
        publicRevealKind: "reveal",
        publicRevealDefinitionIds: "588,415",
        publicRevealTitles: "Simple Agenda||Hostile Takeover",
        revealedCount: 2,
        gainedCredits: 2,
      }),
      {
        588: catalogCard(588, "Simple Agenda"),
        415: catalogCard(415, "Hostile Takeover"),
      },
      "runner",
    );

    expect(review).toMatchObject({
      eventId: 113,
      kind: "hq_agenda_reveal",
      serverLabel: "HQ",
      description: {
        kind: "hq_agendas",
        source: { definitionId: 526, title: "Corporate Negotiating Center" },
        count: 2,
      },
      status: { kind: "hq", count: 2 },
      dismissLabel: "finishViewing",
    });
    expect(review?.revealedCards?.map((card) => card.title)).toEqual([
      "Simple Agenda",
      "Hostile Takeover",
    ]);
    expect(JSON.stringify(review)).not.toContain("cardInstances");
  });

  it("retains the HQ agenda reveal until it is explicitly dismissed", () => {
    const reveal = event(113, {
      actionType: "resolve_choice",
      actor: "corp",
      hiddenZoneAction: "corp_hq_agenda_reveal",
      sourceDefinitionId: 526,
      sourceTitle: "Corporate Negotiating Center",
      publicRevealKind: "reveal",
      publicRevealDefinitionIds: "588",
      publicRevealTitles: "Simple Agenda",
    });
    const laterAction = {
      ...event(110, {
        actionType: "mandatory_draw",
        actor: "corp",
      }),
      stateVersionAfter: 8,
    };

    expect(
      nextOpponentReveal([reveal, laterAction], [], {}, "runner")?.eventId,
    ).toBe(113);
    expect(
      nextOpponentReveal([reveal, laterAction], [113], {}, "runner"),
    ).toBeNull();
  });

  it("does not open a card review when Corporate Negotiating Center reveals no agendas", () => {
    const previousReveal = event(114, {
      actionType: "resolve_choice",
      actor: "corp",
      hiddenZoneAction: "corp_hq_agenda_reveal",
      sourceDefinitionId: 526,
      sourceTitle: "Corporate Negotiating Center",
      publicRevealKind: "reveal",
      publicRevealDefinitionIds: "588",
      publicRevealTitles: "Simple Agenda",
    });
    const noReveal = event(115, {
      actionType: "resolve_choice",
      actor: "corp",
      hiddenZoneAction: "corp_hq_agenda_reveal",
      publicRevealKind: "reveal",
      publicRevealDefinitionIds: "",
      publicRevealTitles: "",
      revealedCount: 0,
      gainedCredits: 0,
    });

    expect(hqAgendaRevealFromLatestEvent(noReveal, {}, "runner")).toBeNull();
    expect(nextOpponentReveal([noReveal], [], {}, "runner")).toBeNull();
    expect(
      nextOpponentReveal([previousReveal, noReveal], [], {}, "runner")?.eventId,
    ).toBe(previousReveal.eventId);
    expect(nextOpponentReveal([previousReveal, noReveal], [114], {}, "runner")).toBeNull();
  });
});

function event(
  eventId: number,
  publicPayload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId,
    type: String(publicPayload.actionType ?? "action"),
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload,
  };
}

function catalogCard(
  catalogCardId: CardDefinitionId,
  title: string,
  type = "agenda",
) {
  return {
    catalogCardId,
    title,
    side: "corp" as Side,
    type,
    subtypes: [],
    setId: "test",
    setName: "Test",
    collectorNumber: "1",
    text: "Agenda.",
    numeric: {
      agendaPoints: 2,
    },
  };
}

function gypsyView(input: {
  stateVersion: number;
  choiceId: string;
  choiceStateVersion: number;
  optionId: string;
  optionLabel: string;
}): PlayerView {
  return {
    side: "runner",
    stateVersion: input.stateVersion,
    pendingChoice: {
      choiceId: input.choiceId,
      side: "runner",
      source: `successful_run.gypsy_rd_reveal:run_1::${input.choiceStateVersion}`,
      prompt: "Gypsy Schedule Analyzer: R&D aufdecken",
      kind: "select_option",
      options: [
        {
          id: input.optionId,
          label: input.optionLabel,
          value: input.optionId,
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: input.choiceStateVersion,
      visibility: "hidden_info_barrier",
    },
  } as PlayerView;
}

function choiceAction(choiceId: string): LegalAction {
  return {
    actionId: `rn.${choiceId}`,
    side: "runner",
    type: "resolve_choice",
    source: "runner",
    label: "Auswahl treffen",
    costs: [],
    timingPoint: "access.resolve_card",
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload: { choiceId },
  };
}
