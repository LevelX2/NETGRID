import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import { describe, expect, it } from "vitest";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { certifyCurrentTerminalHqStealTaxRez } from "../corp/defense/current-terminal-hq-steal-tax";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  aiInput,
  legalAction,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { createSemanticRuntimeDecisionContext } from "./semantic-runtime-decision-context";
import type { SemanticRuntimeDecisionContextDependencies } from "./semantic-runtime-decision-context";
import type {
  AiDecisionInput,
  LegalAction,
  PlayerView,
  VisibleCard,
} from "@netgrid/shared";

describe("competing HQ rez routes at match point", () => {
  function terminalHqRezInput() {
    const inner = {
      ...corpIce("inner-wall", 95, "Scaffolding", true),
      strength: 0,
      effectiveRunQuote: {
        iceInstanceId: "inner-wall",
        iceDefinitionId: 95,
        effectiveStrength: 0,
        encounterStrength: 0,
        subroutines: [{ id: "0", type: "end_the_run", sourceDefinitionId: 95 }],
      },
    } satisfies VisibleCard;
    const wall = corpIce("approached-wall", 491, "Wall of Static");
    wall.strength = 2;
    wall.effectiveRezCostQuote = {
      context: "installed",
      cardId: wall.instanceId,
      targetServerId: "hq",
      projectedServerId: "hq",
      expiresAtStateVersion: 1,
      complete: true,
      baseCredits: 3,
      finalCredits: 3,
      mandatoryAdditionalCosts: { agendaPoints: 0 },
      costKind: "fixed",
    };
    wall.effectivePostRezRunQuote = {
      context: "installed_post_rez",
      cardId: wall.instanceId,
      iceDefinitionId: 491,
      targetServerId: "hq",
      projectedServerId: "hq",
      expiresAtStateVersion: 1,
      complete: true,
      effectiveRunQuote: {
        iceInstanceId: wall.instanceId,
        iceDefinitionId: 491,
        effectiveStrength: 2,
        encounterStrength: 2,
        subroutines: [{ id: "0", type: "end_the_run", sourceDefinitionId: 491 }],
      },
    };
    const red = corpUpgrade("red-herrings", 578, "Red Herrings");
    const input = corpInput(
      [
        declineRez(),
        legalAction(
          "rez-wall",
          "corp",
          "rez_ice",
          "Rez Wall of Static",
          { credits: 3 },
          { source: wall.instanceId, payload: { cardId: wall.instanceId } },
        ),
        {
          ...rezAction(red, "rez-steal-tax", 1),
          payload: { cardId: red.instanceId, serverId: "hq", rootRez: true },
        },
      ],
      "run.approach_ice",
    );
    input.playerView.own.credits = 3;
    input.playerView.own.clicks = 0;
    input.playerView.own.gripOrHq = [
      visibleCard("owned-agenda", "corp", "agenda", {
        definitionId: 409,
        title: "Data Fort Reclamation",
      }),
    ];
    input.playerView.opponent.agendaPoints = input.playerView.agendaPointsToWin - 2;
    input.playerView.opponent.credits = 5;
    input.playerView.opponent.rig = [
      visibleCard("hammer", "runner", "program", {
        definitionId: 243,
        title: "Hammer",
        strength: 2,
        subtypes: ["icebreaker", "noisy"],
        rezzed: true,
      }),
    ];
    input.playerView.run = { ...activeRun("hq", 1), badPublicityCredits: 0 };
    input.playerView.corpCurrentCentralAccessQuote = {
      stateVersion: 1,
      runId: 1,
      serverId: "hq",
      accessCount: 1,
    };
    input.playerView.servers = [
      server("hq", [inner, wall], [red]),
      server("rd"),
      server("archives"),
    ];
    return { input, wall };
  }

  it("covers the terminal HQ steal with tax before the rival ICE rez consumes its credit", () => {
    resetResidentPlanPortfolioMemory();
    const { input } = terminalHqRezInput();

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "rez-steal-tax",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
      evidence: expect.arrayContaining([
        expect.stringContaining("corp_rez_agenda_steal_tax_blocks_current_terminal_hq"),
      ]),
    });
  });

  it("does not certify terminal HQ tax from a source installed in another fort", () => {
    const { input } = terminalHqRezInput();
    const hq = input.playerView.servers.find(s => s.id === "hq")!;
    const rd = input.playerView.servers.find(s => s.id === "rd")!;
    const tax = hq.root[0]!;
    const action = input.legalActions.find(a => a.actionId === "rez-steal-tax")!;
    expect(certifyCurrentTerminalHqStealTaxRez(input, action, tax)).toBeDefined();
    const hqPayload = action.payload!;
    action.payload = { cardId: tax.instanceId, serverId: "rd", rootRez: true };
    expect(certifyCurrentTerminalHqStealTaxRez(input, action, tax)).toBeUndefined();
    action.payload = hqPayload;
    hq.root = [];
    rd.root = [tax];
    expect(certifyCurrentTerminalHqStealTaxRez(input, action, tax)).toBeUndefined();
    action.payload = { cardId: tax.instanceId, serverId: "rd", rootRez: true };
    expect(certifyCurrentTerminalHqStealTaxRez(input, action, tax)).toBeUndefined();
  });

  it.each(["runner_can_pay", "corp_can_pay_both", "unquoted_ice", "off_server_access"] as const)(
    "keeps ordinary rez timing when the competing tax case is unproven: %s",
    (variant) => {
      resetResidentPlanPortfolioMemory();
      const { input, wall } = terminalHqRezInput();
      if (variant === "runner_can_pay") input.playerView.opponent.credits = 6;
      if (variant === "corp_can_pay_both") input.playerView.own.credits = 4;
      if (variant === "unquoted_ice") delete wall.effectivePostRezRunQuote;
      if (variant === "off_server_access") input.playerView.run!.accessServerOverride = "rd";

      const choice = liveContext().chooseSemanticRuntimeAction(input, {});
      expect(choice.actionId).not.toBe("rez-steal-tax");
      expect(choice.fallbackUsed).toBe(false);
    },
  );
});

describe("plan-first Corp conditional root-rez contract", () => {
  it("selects an exact guaranteed root-rez credit conversion as a P3 Corp Economy plan [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = rootRezEconomyInput("guaranteed");

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "rez-economy-root",
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P3",
        "plan_assessment_evidence:corp_engine_certified_immediate_root_rez_credit_conversion",
        `plan_scheduler:route:corp_window.rez:${planInstanceIdForProposal({ moduleId: "corp.economy", dedupeKey: "economy-campaign:economy-root" })}`,
      ]),
    );
  });

  it.each([
    ["missing", "missing"],
    ["Runner-interruptible", "runner_interruptible"],
    ["nonpositive", "nonpositive"],
    ["malformed", "malformed"],
  ] as const)(
    "fails closed for a %s root-rez credit outcome and leaves decline_rez as P6 window pass [legacy_compare]",
    (_label, outcome) => {
      resetResidentPlanPortfolioMemory();
      const input = rootRezEconomyInput(outcome);

      const decision = liveContext().chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: "decline-rez",
        reasonCode: "plan_first.corp.defend_servers",
        fallbackUsed: false,
      });
      expect(decision.evidence).toEqual(
        expect.arrayContaining([
          "plan_priority_class:P6",
          "plan_assessment_evidence:visible_rez_window_decline_without_defense_threat",
        ]),
      );
    },
  );

  it("does not infer a Chester Mix continuation without a future engine quote [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const chester = corpUpgrade(
      "chester",
      564,
      "Chester Mix",
    );
    const ice = corpIce("data-wall", 449, "Data Wall");
    const rezChester = rezAction(chester, "rez-chester");
    const installIce = legalAction(
      "install-hq-ice",
      "corp",
      "install_card",
      "Install Data Wall protecting HQ",
      { credits: 1, clicks: 1 },
      {
        source: ice.instanceId,
        payload: {
          cardId: ice.instanceId,
          serverId: "hq",
          placement: "ice",
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCardId: ice.instanceId,
          postInstallRezQuoteTargetServerId: "hq",
          postInstallRezQuoteProjectedServerId: "hq",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteBaseCredits: 3,
          postInstallRezQuoteFinalCredits: 3,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const input = corpInput([rezChester, installIce, endTurn()]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [ice];
    input.playerView.servers = [
      server(
        "hq",
        [corpIce("existing-hq-ice", 449, "Data Wall", true)],
        [chester],
      ),
      server("rd"),
      server("archives"),
    ];

    expect(() =>
      liveContext().chooseSemanticRuntimeAction(input, {}),
    ).toThrowError("missing_plan_module_coverage");
  });

  it("marks Chester Mix nonproductive without a bound productive same-fort ICE route [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const chester = corpUpgrade(
      "chester",
      564,
      "Chester Mix",
    );
    const gainCredit = legalAction(
      "gain-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = corpInput([
      rezAction(chester, "rez-chester"),
      gainCredit,
      endTurn(),
    ]);
    input.playerView.servers = [
      server("hq", [], [chester]),
      server("rd"),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gainCredit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("declines Dr. Dreff without an engine-certified future-encounter rez quote [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = drDreffInput({
      attackedServerId: "r1",
      dreffServerId: "r1",
      iceIndex: 0,
      hqIce: [corpIce("data-wall", 449, "Data Wall")],
      credits: 0,
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "decline-rez",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_assessment_evidence:visible_rez_window_decline_without_defense_threat",
      ]),
    );
  });

  it.each([
    {
      label: "an earlier ICE window",
      attackedServerId: "r1",
      dreffServerId: "r1",
      iceIndex: 1,
      hqIce: [corpIce("data-wall", 449, "Data Wall")],
      credits: 0,
    },
    {
      label: "a run on another fort",
      attackedServerId: "r2",
      dreffServerId: "r1",
      iceIndex: 0,
      hqIce: [corpIce("data-wall", 449, "Data Wall")],
      credits: 0,
    },
    {
      label: "no visible HQ ICE",
      attackedServerId: "r1",
      dreffServerId: "r1",
      iceIndex: 0,
      hqIce: [],
      credits: 4,
    },
    {
      label: "only unaffordable visible HQ ICE",
      attackedServerId: "r1",
      dreffServerId: "r1",
      iceIndex: 0,
      hqIce: [
        corpIce(
          "haunting-inquisition",
          459,
          "Haunting Inquisition",
        ),
      ],
      credits: 3,
    },
  ] satisfies Array<DrDreffInputParams & { label: string }>)(
    "does not create a Dr. Dreff rez route for $label [legacy_compare]",
    (variant) => {
      resetResidentPlanPortfolioMemory();
      const input = drDreffInput(variant);

      expect(
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toMatchObject({
        actionId: "decline-rez",
        fallbackUsed: false,
      });
    },
  );

  it("rezzes Jenny Jett in the last relevant window on her own fort [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = jennyJettInput({
      iceIndex: 0,
      installedIceCount: 1,
      credits: 2,
    });

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "rez-jenny",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "corp_rez_fort_run_support_same_fort_run_with_affordable_hq_ice_install",
        ),
      ]),
    );
  });

  it("defers Jenny Jett before the last relevant ICE window [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = jennyJettInput({
      iceIndex: 1,
      installedIceCount: 2,
      credits: 10,
      quote: "missing",
    });

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      fallbackUsed: false,
    });
  });

  it("declines Jenny Jett when the exact Engine quote is unpayable [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = jennyJettInput({
      iceIndex: 0,
      installedIceCount: 5,
      credits: 4,
    });

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      fallbackUsed: false,
    });
  });

  it("declines Jenny Jett when the exact Engine quote is missing [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const input = jennyJettInput({
      iceIndex: 0,
      installedIceCount: 1,
      credits: 10,
      quote: "missing",
    });

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      fallbackUsed: false,
    });
  });

  it.each([
    {
      label: "schema version mismatch",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteSchemaVersion =
          "stale-fort-run-quote";
      },
    },
    {
      label: "mechanic kind mismatch",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteKind =
          "different-fort-run-mechanic";
      },
    },
    {
      label: "incomplete quote",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteComplete = false;
      },
    },
    {
      label: "source card mismatch",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteSourceCardInstanceId =
          "other-jenny";
      },
    },
    {
      label: "target server mismatch",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteTargetServerId = "rd";
      },
    },
    {
      label: "stale state version",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteStateVersion = 0;
      },
    },
    {
      label: "stale action id",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteActionId =
          "stale-rez-jenny";
      },
    },
    {
      label: "rez credit mismatch",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteRezCredits = 0;
        payload.cardImplementationFortRunRezSupportQuoteTotalCredits = 1;
      },
    },
    {
      label: "inconsistent total",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteTotalCredits = 3;
      },
    },
    {
      label: "inconsistent payable verdict",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteTotalCreditsPayable = false;
      },
    },
    {
      label: "no certified HQ ICE",
      mutate: (payload: NonNullable<LegalAction["payload"]>) => {
        payload.cardImplementationFortRunRezSupportQuoteHasOwnHqIce = false;
      },
    },
  ])("declines Jenny Jett for $label [legacy_compare]", ({ mutate }) => {
    resetResidentPlanPortfolioMemory();
    const input = jennyJettInput({
      iceIndex: 0,
      installedIceCount: 1,
      credits: 10,
    });
    const rezJenny = input.legalActions.find(
      (action) => action.actionId === "rez-jenny",
    );
    if (!rezJenny?.payload) throw new Error("Jenny quote fixture missing");
    mutate(rezJenny.payload);

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      fallbackUsed: false,
    });
  });

  it("routes Encoder Inc. only when a visible installed code gate makes its exact rez productive [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const encoder = visibleCard("encoder", "corp", "asset", {
      definitionId: 532,
      title: "Encoder, Inc.",
      rezzed: false,
    });
    const input = corpInput([
      rezAction(encoder, "rez-encoder"),
      legalAction("gain-credit", "corp", "gain_credit", "Gain 1 Credit", {
        credits: 0,
        clicks: 1,
      }),
    ]);
    input.playerView.servers = [
      server("hq", [
        corpIce("quandary", 473, "Quandary", true),
      ]),
      server("rd"),
      server("archives"),
      server("r1", [], [encoder]),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "rez-encoder",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("disposes Encoder Inc. exactly when no installed code gate can use it [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const encoder = visibleCard("encoder", "corp", "asset", {
      definitionId: 532,
      title: "Encoder, Inc.",
      rezzed: false,
    });
    const gainCredit = legalAction(
      "gain-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = corpInput([
      rezAction(encoder, "rez-encoder"),
      gainCredit,
      endTurn(),
    ]);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [encoder]),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gainCredit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("rezes a fort-bound stealth-credit lockout through the exact Defense-plan route [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const lockout = corpUpgrade(
      "fort-stealth-lockout",
      585,
      "Fort Stealth Lockout",
    );
    const input = corpInput(
      [rezAction(lockout, "rez-fort-stealth-lockout", 1), declineRez()],
      "run.approach_ice",
    );
    input.playerView.own.credits = 13;
    input.playerView.opponent.rig = [
      runnerStealthCreditPool("stealth-pool", 6),
    ];
    input.playerView.run = activeRun("hq", 0);
    input.playerView.servers = [
      server(
        "hq",
        [corpIce("hq-ice", 449, "Data Wall", true)],
        [lockout],
      ),
      server("rd"),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "rez-fort-stealth-lockout",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_module:corp.defend_servers",
        expect.stringContaining("plan_step_id:"),
        "plan_assessment_evidence:corp_rez_fort_stealth_credit_lockout_blocks_visible_credits:6",
      ]),
    );
  });

  it.each([
    {
      label: "when the Runner has no visible usable stealth credits",
      rig: [] as VisibleCard[],
      runServerId: "hq" as const,
    },
    {
      label: "when the current run attacks another fort",
      rig: [runnerStealthCreditPool("stealth-pool", 6)],
      runServerId: "r1" as const,
    },
  ])(
    "declines a fort-bound stealth-credit lockout $label [legacy_compare]",
    ({ rig, runServerId }) => {
      resetResidentPlanPortfolioMemory();
      const lockout = corpUpgrade(
        "fort-stealth-lockout",
        585,
        "Fort Stealth Lockout",
      );
      const input = corpInput(
        [rezAction(lockout, "rez-fort-stealth-lockout", 1), declineRez()],
        "run.approach_ice",
      );
      input.playerView.own.credits = 13;
      input.playerView.opponent.rig = rig;
      input.playerView.run = activeRun(runServerId, 0);
      input.playerView.servers = [
        server(
          "hq",
          [corpIce("hq-ice", 449, "Data Wall", true)],
          [lockout],
        ),
        server("rd"),
        server("archives"),
        ...(runServerId === "r1" ? [server("r1")] : []),
      ];

      const decision = liveContext().chooseSemanticRuntimeAction(input, {});

      expect(decision).toMatchObject({
        actionId: "decline-rez",
        reasonCode: "plan_first.corp.defend_servers",
        fallbackUsed: false,
      });
      expect(decision.evidence).toEqual(
        expect.arrayContaining([
          "plan_module:corp.defend_servers",
          `plan_scheduler:route:corp_window.decline_rez:${expectedPlanId("corp.defend_servers", "server-defense-portfolio")}`,
        ]),
      );
    },
  );

  it.each([
    {
      label: "during the Corp main phase",
      timingPoint: "corp_action.main" as const,
      includeDecline: false,
    },
    {
      label: "during a run rez window",
      timingPoint: "run.approach_ice" as const,
      includeDecline: true,
    },
  ])(
    "does not rez zero-counter Pacifica Regional AI $label [legacy_compare]",
    ({ timingPoint, includeDecline }) => {
      resetResidentPlanPortfolioMemory();
      const pacifica = visibleCard("pacifica", "corp", "asset", {
        definitionId: 546,
        title: "Pacifica Regional AI",
        rezzed: false,
        advancementCounters: 0,
      });
      const alternative = includeDecline
        ? declineRez()
        : legalAction("gain-credit", "corp", "gain_credit", "Gain 1 Credit", {
            credits: 0,
            clicks: 1,
          });
      const input = corpInput(
        [
          rezAction(pacifica, "rez-pacifica"),
          alternative,
          ...(includeDecline ? [] : [endTurn()]),
        ],
        timingPoint,
      );
      input.playerView.servers = [
        server("hq"),
        server("rd"),
        server("archives"),
        server("r1", [], [pacifica]),
      ];
      if (includeDecline) {
        input.playerView.run = activeRun("r1", 0);
      }

      expect(
        liveContext().chooseSemanticRuntimeAction(input, {}),
      ).toMatchObject({
        actionId: alternative.actionId,
        fallbackUsed: false,
      });
    },
  );

  it("routes Data Masons only through visible installed Wall support [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const dataMasons = visibleCard("data-masons", "corp", "asset", {
      definitionId: 529,
      title: "Data Masons",
      rezzed: false,
    });
    const input = corpInput([
      rezAction(dataMasons, "rez-data-masons"),
      legalAction("gain-credit", "corp", "gain_credit", "Gain 1 Credit", {
        credits: 0,
        clicks: 1,
      }),
    ]);
    input.playerView.servers = [
      server("hq", [
        corpIce("data-wall", 449, "Data Wall", true),
      ]),
      server("rd"),
      server("archives"),
      server("r1", [], [dataMasons]),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "rez-data-masons",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("keeps productive Data Masons executable when central ICE allocation is unknown [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const dataMasons = visibleCard("data-masons", "corp", "asset", {
      definitionId: 529,
      title: "Data Masons",
      rezzed: false,
    });
    const rdIce = corpIce("rd-data-wall", 449, "Data Wall");
    const installCentralIce = (serverId: "hq" | "rd") =>
      legalAction(
        `install-${serverId}-ice`,
        "corp",
        "install_card",
        `Install Data Wall protecting ${serverId.toUpperCase()}`,
        { credits: serverId === "rd" ? 1 : 0, clicks: 1 },
        {
          source: rdIce.instanceId,
          payload: {
            cardId: rdIce.instanceId,
            serverId,
            placement: "ice",
            postInstallRezQuoteComplete: true,
            postInstallRezQuoteCardId: rdIce.instanceId,
            postInstallRezQuoteTargetServerId: serverId,
            postInstallRezQuoteProjectedServerId: serverId,
            postInstallRezQuoteExpiresAtStateVersion: 1,
            postInstallRezQuoteBaseCredits: 3,
            postInstallRezQuoteFinalCredits: 3,
            postInstallRezQuoteMandatoryAgendaPointCost: 0,
          },
        },
      );
    const input = corpInput([
      rezAction(dataMasons, "rez-data-masons"),
      installCentralIce("hq"),
      installCentralIce("rd"),
      legalAction("gain-credit", "corp", "gain_credit", "Gain 1 Credit", {
        credits: 0,
        clicks: 1,
      }),
      endTurn(),
    ]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [rdIce];
    input.playerView.corpCentralAccessQuotes = ["hq", "rd"].map((serverId) => ({
      serverId: serverId as "hq" | "rd",
      stateVersion: 1,
      complete: true as const,
      effectiveAccessCount: 1,
      isMultiaccess: false,
      sourceDefinitionIds: [],
      serverBoundEffects: [],
    }));
    input.playerView.servers = [
      server("hq", [
        corpIce("installed-wall", 449, "Data Wall", true),
      ]),
      server("rd"),
      server("archives"),
      server("r1", [], [dataMasons]),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "rez-data-masons",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P5",
        expect.stringContaining(
          "corp_rez_structured_ice_support_matches:installed-wall",
        ),
      ]),
    );
  });

  it("routes Tesseract only for an upcoming ICE encounter on its exact fort [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const tesseract = corpUpgrade(
      "tesseract",
      582,
      "Tesseract Fort Construction",
    );
    const input = corpInput(
      [rezAction(tesseract, "rez-tesseract"), declineRez()],
      "run.approach_ice",
    );
    input.playerView.run = activeRun("r1", 0);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [corpIce("remote-ice", 449, "Data Wall")],
        [tesseract],
      ),
    ];

    input.playerView.servers.find(
      (s) => s.id === "r1",
    )!.ice[0]!.effectiveRezCostQuote = {
      context: "installed",
      cardId: "remote-ice",
      targetServerId: "r1",
      projectedServerId: "r1",
      expiresAtStateVersion: input.playerView.stateVersion,
      complete: true,
      baseCredits: 1,
      finalCredits: 1,
      mandatoryAdditionalCosts: { agendaPoints: 0 },
      costKind: "fixed",
    };

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "rez-tesseract",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("does not use already-passed ICE to fund the current Tesseract encounter", () => {
    resetResidentPlanPortfolioMemory();
    const tesseract = corpUpgrade(
      "tesseract",
      582,
      "Tesseract Fort Construction",
    );
    const input = corpInput(
      [rezAction(tesseract, "rez-tesseract"), declineRez()],
      "run.approach_ice",
    );
    input.playerView.run = activeRun("r1", 0);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          corpIce("inner", 449, "Data Wall"),
          corpIce("passed", 449, "Data Wall", true),
        ],
        [tesseract],
      ),
    ];
    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      fallbackUsed: false,
    });
  });

  it("declines Tesseract after the run has passed the last ICE [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const tesseract = corpUpgrade(
      "tesseract",
      582,
      "Tesseract Fort Construction",
    );
    const input = corpInput(
      [rezAction(tesseract, "rez-tesseract"), declineRez()],
      "run.movement_rez_window",
    );
    input.playerView.run = {
      ...activeRun("r1", 0),
      phase: "movement",
      position: { kind: "server", serverId: "r1" },
    };
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [corpIce("remote-ice", 449, "Data Wall", true)],
        [tesseract],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      fallbackUsed: false,
    });
  });

  it("routes persistent fort-wide ICE strength support through the exact defended fort [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const interfaceRoutines = corpUpgrade(
      "interface-routines",
      562,
      "Antiquated Interface Routines",
    );
    const input = corpInput([
      rezAction(interfaceRoutines, "rez-interface-routines"),
      legalAction("gain-credit", "corp", "gain_credit", "Gain 1 Credit", {
        credits: 0,
        clicks: 1,
      }),
    ]);
    input.playerView.servers = [
      server(
        "hq",
        [corpIce("hq-ice", 449, "Data Wall", true)],
        [interfaceRoutines],
      ),
      server("rd"),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "rez-interface-routines",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "corp_rez_establishes_persistent_exact_fort_ice_strength_support",
        ),
      ]),
    );
  });

  it("selects a productive fort-wide rez action through the global defense allocation [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const interfaceRoutines = corpUpgrade(
      "interface-routines",
      562,
      "Antiquated Interface Routines",
    );
    const rdIce = corpIce("rd-data-wall", 449, "Data Wall");
    const installRdIce = legalAction(
      "install-rd-ice",
      "corp",
      "install_card",
      "Install Data Wall protecting R&D",
      { credits: 1, clicks: 1 },
      {
        source: rdIce.instanceId,
        payload: {
          cardId: rdIce.instanceId,
          serverId: "rd",
          placement: "ice",
          postInstallRezQuoteComplete: true,
          postInstallRezQuoteCardId: rdIce.instanceId,
          postInstallRezQuoteTargetServerId: "rd",
          postInstallRezQuoteProjectedServerId: "rd",
          postInstallRezQuoteExpiresAtStateVersion: 1,
          postInstallRezQuoteBaseCredits: 3,
          postInstallRezQuoteFinalCredits: 3,
          postInstallRezQuoteMandatoryAgendaPointCost: 0,
        },
      },
    );
    const input = corpInput([
      rezAction(interfaceRoutines, "rez-interface-routines"),
      installRdIce,
      endTurn(),
    ]);
    input.playerView.own.credits = 5;
    input.playerView.own.gripOrHq = [rdIce];
    input.playerView.opponent.agendaPoints =
      input.playerView.agendaPointsToWin - 1;
    input.playerView.servers = [
      server(
        "hq",
        [corpIce("hq-ice", 449, "Data Wall", true)],
        [interfaceRoutines],
      ),
      server("rd"),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "rez-interface-routines",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("disposes fort-wide ICE strength support without ICE on its exact fort [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const interfaceRoutines = corpUpgrade(
      "interface-routines",
      562,
      "Antiquated Interface Routines",
    );
    const gainCredit = legalAction(
      "gain-credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { credits: 0, clicks: 1 },
    );
    const input = corpInput([
      rezAction(interfaceRoutines, "rez-interface-routines"),
      gainCredit,
      endTurn(),
    ]);
    input.playerView.servers = [
      server("hq", [], [interfaceRoutines]),
      server("rd"),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gainCredit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("disposes a fort ICE swap when HQ has no affordable visible improvement [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const grid = corpUpgrade(
      "singapore-grid",
      581,
      "Singapore City Grid",
    );
    grid.rezzed = true;
    const currentIce = corpIce(
      "current-fatal-attractor",
      454,
      "Fatal Attractor",
    );
    currentIce.strength = 4;
    currentIce.rulesText = "Do 3 Net damage.";
    const sameIce = corpIce(
      "hq-fatal-attractor",
      454,
      "Fatal Attractor",
    );
    sameIce.strength = 4;
    sameIce.rulesText = "Do 3 Net damage.";
    const input = corpInput(
      [iceSwapAction(grid), declineRez()],
      "run.approach_ice",
    );
    input.playerView.own.credits = 6;
    input.playerView.own.gripOrHq = [sameIce];
    input.playerView.run = activeRun("hq", 0);
    input.playerView.servers = [
      server("hq", [currentIce], [grid]),
      server("rd"),
      server("archives"),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: "decline-rez",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
  });

  it("declines a fort ICE swap without an engine-certified rez quote [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const grid = corpUpgrade(
      "singapore-grid",
      581,
      "Singapore City Grid",
    );
    grid.rezzed = true;
    const currentIce = corpIce("current-filter", 456, "Filter");
    currentIce.strength = 0;
    currentIce.rulesText = "End the run.";
    const replacementIce = corpIce(
      "hq-data-naga",
      447,
      "Data Naga",
    );
    replacementIce.strength = 5;
    replacementIce.rezCost = 9;
    replacementIce.rulesText = "Trash a program. End the run.";
    const input = corpInput(
      [iceSwapAction(grid), declineRez()],
      "run.approach_ice",
    );
    input.playerView.own.credits = 10;
    input.playerView.own.gripOrHq = [replacementIce];
    input.playerView.run = activeRun("hq", 0);
    input.playerView.servers = [
      server("hq", [currentIce], [grid]),
      server("rd"),
      server("archives"),
    ];

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: "decline-rez",
      reasonCode: "plan_first.corp.defend_servers",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_assessment_evidence:visible_rez_window_decline_without_defense_threat",
      ]),
    );
  });
});

type DrDreffInputParams = {
  attackedServerId: "r1" | "r2";
  dreffServerId: "r1" | "r2";
  iceIndex: number;
  hqIce: VisibleCard[];
  credits: number;
};

function drDreffInput(params: DrDreffInputParams): AiDecisionInput {
  const dreff = corpUpgrade("dr-dreff", 570, "Dr. Dreff");
  const input = corpInput(
    [rezAction(dreff, "rez-dr-dreff"), declineRez()],
    "run.approach_ice",
  );
  input.playerView.own.credits = params.credits;
  input.playerView.own.gripOrHq = params.hqIce;
  input.playerView.run = activeRun(params.attackedServerId, params.iceIndex);
  input.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server(
      "r1",
      [
        corpIce("remote-1-inner", 449, "Data Wall", true),
        ...(params.iceIndex > 0
          ? [
              corpIce(
                "remote-1-outer",
                449,
                "Data Wall",
                true,
              ),
            ]
          : []),
      ],
      params.dreffServerId === "r1" ? [dreff] : [],
    ),
    server(
      "r2",
      [corpIce("remote-2-inner", 449, "Data Wall", true)],
      params.dreffServerId === "r2" ? [dreff] : [],
    ),
  ];
  return input;
}

function jennyJettInput(params: {
  iceIndex: number;
  installedIceCount: number;
  credits: number;
  quote?: "exact" | "missing";
}): AiDecisionInput {
  const jenny = corpUpgrade("jenny", 571, "Jenny Jett");
  const hqIce = corpIce(
    "haunting-inquisition",
    459,
    "Haunting Inquisition",
  );
  const rezJenny = rezAction(jenny, "rez-jenny", 1);
  if (params.quote !== "missing") {
    const totalCredits = 1 + params.installedIceCount;
    rezJenny.payload = {
      ...(rezJenny.payload ?? {}),
      cardImplementationFortRunRezSupportQuoteSchemaVersion:
        "corp-fort-run-rez-support-quote-v1",
      cardImplementationFortRunRezSupportQuoteKind:
        "install_hq_ice_innermost_after_successful_run",
      cardImplementationFortRunRezSupportQuoteComplete: true,
      cardImplementationFortRunRezSupportQuoteSourceCardInstanceId:
        jenny.instanceId,
      cardImplementationFortRunRezSupportQuoteTargetServerId: "r1",
      cardImplementationFortRunRezSupportQuoteStateVersion: 1,
      cardImplementationFortRunRezSupportQuoteActionId: rezJenny.actionId,
      cardImplementationFortRunRezSupportQuoteRezCredits: 1,
      cardImplementationFortRunRezSupportQuoteInstallCredits:
        params.installedIceCount,
      cardImplementationFortRunRezSupportQuoteFollowupCredits:
        params.installedIceCount,
      cardImplementationFortRunRezSupportQuoteTotalCredits: totalCredits,
      cardImplementationFortRunRezSupportQuoteTotalCreditsPayable:
        params.credits >= totalCredits,
      cardImplementationFortRunRezSupportQuoteHasOwnHqIce: true,
    };
  }
  const input = corpInput([rezJenny, declineRez()], "run.approach_ice");
  input.playerView.own.credits = params.credits;
  input.playerView.own.gripOrHq = [hqIce];
  input.playerView.run = activeRun("r1", params.iceIndex);
  input.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server(
      "r1",
      Array.from({ length: params.installedIceCount }, (_entry, index) =>
        corpIce(
          `remote-ice-${index}`,
          449,
          "Data Wall",
          true,
        ),
      ),
      [jenny],
    ),
  ];
  return input;
}

function corpInput(
  actions: LegalAction[],
  timingPoint: PlayerView["timingPoint"] = "corp_action.main",
  stateVersion = 1,
): AiDecisionInput {
  const timedActions = actions.map((action) => ({
    ...action,
    timingPoint,
    expiresAtStateVersion: stateVersion,
  }));
  const input = aiInput("corp", timedActions);
  for (const action of timedActions) {
    action.expiresAtStateVersion = stateVersion;
  }
  input.playerView.stateVersion = stateVersion;
  input.playerView.timingPoint = timingPoint;
  input.playerView.legalActions = timedActions;
  input.legalActions = timedActions;
  return input;
}

function activeRun(
  attackedServerId: "hq" | "r1" | "r2",
  iceIndex: number,
): NonNullable<PlayerView["run"]> {
  return {
    runId: 1,
    attackedServerId,
    phase: "approach_ice",
    position: {
      kind: "ice",
      serverId: attackedServerId,
      iceIndex,
    },
    successful: false,
  };
}

function corpUpgrade(
  instanceId: string,
  definitionId: number,
  title: string,
): VisibleCard {
  return visibleCard(instanceId, "corp", "upgrade", {
    definitionId,
    title,
    rezzed: false,
  });
}

function corpIce(
  instanceId: string,
  definitionId: number,
  title: string,
  rezzed = false,
): VisibleCard {
  return visibleCard(instanceId, "corp", "ice", {
    definitionId,
    title,
    rezzed,
    subtypes: [...(planningCardFactsByDefinitionId(definitionId)?.subtypes ?? [])],
  });
}

function runnerStealthCreditPool(
  instanceId: string,
  amount: number,
): VisibleCard {
  return visibleCard(instanceId, "runner", "program", {
    definitionId: 223,
    title: "Visible Stealth Credit Pool",
    subtypes: ["stealth"],
    counterDisplays: [
      {
        id: `${instanceId}-recurring`,
        amount,
        displayKind: "recurring_credit",
        label: "Recurring credits",
        ariaLabel: "Recurring credits",
        creditPool: {
          kind: "recurring_credit",
          uses: ["using_icebreaker_during_run_non_noisy"],
        },
      },
    ],
  });
}

function corpAsset(
  instanceId: string,
  definitionId: number,
  title: string,
): VisibleCard {
  return visibleCard(instanceId, "corp", "asset", {
    definitionId,
    title,
    rezzed: false,
  });
}

function rootRezEconomyInput(
  outcome:
    | "guaranteed"
    | "missing"
    | "runner_interruptible"
    | "nonpositive"
    | "malformed",
): AiDecisionInput {
  const asset = corpAsset(
    "economy-root",
    594,
    "Simple Economy Asset",
  );
  const rezCredits = outcome === "nonpositive" ? 3 : 1;
  const rez = legalAction(
    "rez-economy-root",
    "corp",
    "rez_card",
    "Rez Simple Economy Asset",
    { credits: rezCredits },
    {
      source: asset.instanceId,
      payload: {
        cardId: asset.instanceId,
        rootRez: true,
        serverId: "r1",
        ...(outcome === "missing"
          ? {}
          : {
              rootRezCreditOutcomeQuoteSchemaVersion:
                "corp-root-rez-credit-outcome-quote-v1",
              rootRezCreditOutcomeQuoteComplete: true,
              rootRezCreditOutcomeQuoteSourceCardInstanceId: asset.instanceId,
              rootRezCreditOutcomeQuoteTargetServerId: "r1",
              rootRezCreditOutcomeQuoteStateVersion: 2,
              rootRezCreditOutcomeQuoteTimingPoint: "run.movement_rez_window",
              rootRezCreditOutcomeQuoteActionId:
                outcome === "malformed" ? "stale-action" : "rez-economy-root",
              rootRezCreditOutcomeQuoteResolution:
                outcome === "runner_interruptible"
                  ? "runner_interruptible"
                  : "guaranteed",
              rootRezCreditOutcomeQuoteGrossCreditGain: 3,
              rootRezCreditOutcomeQuoteRezCredits: rezCredits,
              rootRezCreditOutcomeQuoteNetCreditGain: 3 - rezCredits,
            }),
      },
    },
  );
  const input = corpInput([rez, declineRez()], "run.movement_rez_window", 2);
  input.playerView.own.credits = 5;
  input.playerView.run = {
    runId: 2,
    attackedServerId: "r1",
    phase: "movement",
    position: { kind: "server", serverId: "r1" },
    successful: false,
  };
  input.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server("r1", [], [asset]),
  ];
  return input;
}

function rezAction(
  card: VisibleCard,
  actionId: string,
  credits = 0,
): LegalAction {
  return legalAction(
    actionId,
    "corp",
    "rez_card",
    `Rez ${card.title}`,
    { credits },
    {
      source: card.instanceId,
      payload: { cardId: card.instanceId },
    },
  );
}

function declineRez(): LegalAction {
  return legalAction(
    "decline-rez",
    "corp",
    "decline_rez",
    "Do not rez",
    { credits: 0 },
    { source: "game_rule" },
  );
}

function iceSwapAction(card: VisibleCard): LegalAction {
  return legalAction(
    "trigger-ice-swap",
    "corp",
    "trigger_ability",
    "Swap unrezzed fort ICE with HQ ICE",
    { credits: 0 },
    {
      source: card.instanceId,
      payload: {
        cardId: card.instanceId,
        serverId: "hq",
        abilityId: "hq_ice_swap",
        effectKind: "hidden_zone",
      },
    },
  );
}

function endTurn(): LegalAction {
  return legalAction(
    "end-turn",
    "corp",
    "end_turn",
    "End turn",
    { credits: 0 },
    { source: "game_rule" },
  );
}

function liveContext() {
  const dependencies = {
    buildActionSemanticCandidates,
    deckCapabilitiesForInput: () => ({}),
    runnerStrategicIntentForInput: () => ({
      primaryWinIntent: "runner.access_agendas",
    }),
    evaluateRunnerHandDevelopment: () => [],
    buildRunnerEconomyPosture: () => ({
      minimumCreditFloor: 3,
      desiredCreditReserve: 5,
      fundingNeed: true,
      evidence: ["test_visible_funding_need"],
    }),
    evaluateRunnerRunTargets: () => [],
    runnerEncounterActionExclusion: () => undefined,
    semanticRuntimeChoices: () => [],
    selectedChoicesForDecision: () => undefined,
    practicalMicroRuntimeCandidates: () => [],
  } as unknown as SemanticRuntimeDecisionContextDependencies;
  const context = createSemanticRuntimeDecisionContext(dependencies);
  return {
    chooseSemanticRuntimeAction: (
      input: Parameters<typeof context.chooseSemanticRuntimeAction>[0],
      options: Parameters<typeof context.chooseSemanticRuntimeAction>[1],
    ) =>
      context.chooseSemanticRuntimeAction(input, {
        corpTurnPlannerMode: "legacy_compare",
        ...options,
      }),
  };
}
