import { planFirstSources } from "./plan-first-sources.test-support";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import ts from "typescript";

import {
  CORP_CORE_ACTION_OWNERSHIP,
  createCorpCorePlanModules,
} from "../plans/corp-core-plan-modules";
import { createCorpTacticalPlanModules } from "../plans/corp-tactical-plan-modules";

const runtimeDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(runtimeDir, "..");

const readSource = (...segments: string[]): string =>
  readFileSync(path.join(srcDir, ...segments), "utf8");

const planFirstRuntime = planFirstSources
  .map(({ source }) => source)
  .join("\n");

const extractedOwnerSources = [
  ["corp", "defense"],
  ["runner", "run-window"],
  ["corp", "punish"],
  ["corp", "hand-management"],
  ["corp", "economy"],
  ["runner", "hand-development"],
  ["corp", "ambush"],
  ["corp", "scoring-remote"],
  ["corp", "score"],
  ["runner", "central-pressure"],
  ["runner", "remote-contest"],
]
  .flatMap((segments) =>
    readdirSync(path.join(srcDir, ...segments))
      .filter((file) => file.endsWith(".ts") && !file.includes(".test."))
      .sort()
      .map((file) => readSource(...segments, file)),
  )
  .join("\n");

const occurrences = (source: string, pattern: RegExp): number =>
  [...source.matchAll(pattern)].length;

describe("plan-first live authority structure", () => {
  it("keeps extracted owners independent from runtime dispatchers and plan registries", () => {
    const forbiddenOwnerDependency =
      /(?:plan-first-live-runtime|runtime\/plan-first\/[^"']+|selected-choices-for-decision|(?:corp|runner)-(?:core|tactical)-plan-modules)/;
    const ownerDependencies = (text: string) =>
      ts
        .createSourceFile("owners.ts", text, ts.ScriptTarget.Latest, true)
        .statements.flatMap((statement) =>
          (ts.isImportDeclaration(statement) ||
            ts.isExportDeclaration(statement)) &&
          statement.moduleSpecifier &&
          ts.isStringLiteral(statement.moduleSpecifier)
            ? [statement.moduleSpecifier.text]
            : [],
        );
    expect(
      ownerDependencies(extractedOwnerSources).filter((dependency) =>
        forbiddenOwnerDependency.test(dependency),
      ),
    ).toEqual([]);
  });

  it("locks the public live action boundary to the plan-first scheduler", () => {
    const publicIndex = readSource("index.ts");
    const publicEntrypoints = readSource("ai-runtime-public-entrypoints.ts");
    const decisionContext = readSource(
      "runtime",
      "semantic-runtime-decision-context.ts",
    );

    expect(publicIndex).toContain('from "./ai-runtime-public-entrypoints";');
    expect(publicEntrypoints).toContain(
      "createAiLiveRuntimeComposition(aiLiveRuntimeDependencies)",
    );
    expect(decisionContext).toContain('from "./plan-first-live-runtime";');
    expect(decisionContext).toContain("choosePlanFirstLiveAction,");
    expect(occurrences(decisionContext, /\bchoosePlanFirstLiveAction\(/g)).toBe(
      1,
    );
    expect(decisionContext).toContain("return choosePlanFirstLiveAction(");
    const source = ts.createSourceFile(
      "plan-first-live-runtime.ts",
      readSource("runtime", "plan-first-live-runtime.ts"),
      ts.ScriptTarget.Latest,
      true,
    );
    const frames: string[] = [];
    function collect(node: ts.Node) {
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(source) === "prepareCorpTurnPlanner"
      ) {
        const options = node.arguments[0];
        if (options && ts.isObjectLiteralExpression(options)) {
          for (const prop of options.properties) {
            if (
              ts.isPropertyAssignment(prop) &&
              prop.name.getText(source) === "strategicFrames" &&
              ts.isArrowFunction(prop.initializer)
            )
              frames.push(prop.getText(source));
          }
        }
      }
      ts.forEachChild(node, collect);
    }
    collect(source);
    expect(frames).toHaveLength(1);
    const variant = frames[0]!;
    expect(occurrences(variant, /\brunPlanScheduler\(/g)).toBe(1);
    expect(variant).toMatch(
      /const scheduled = runPlanScheduler\(\{\s*context: variant,/,
    );
    expect(variant).toContain('scheduled.lane !== "plan"');
    expect(variant).toContain("runtimeResult: scheduled");
    const live = planFirstRuntime.replace(variant, "");
    expect(occurrences(live, /\brunPlanScheduler\(/g)).toBe(1);
    expect(live).toMatch(/let result = runPlanScheduler\(\{\s*context,/);
  });

  it("keeps action-over-plan choosers, overlays and coverage fallbacks out of the productive selector", () => {
    const decisionContext = readSource(
      "runtime",
      "semantic-runtime-decision-context.ts",
    );
    const forbiddenProductiveSelectors = [
      "semanticRuntimeChoices",
      "bestSemanticRuntimeChoice",
      "bestSemanticRuntimeChoiceForTacticalPlanOverride",
      "tacticalPlanMappedChoice",
      "applyPracticalTacticOverlay",
      "practicalMicroRuntimeCandidates",
      "semantic_coverage_fallback",
      "coverage_fallback",
    ];

    expect(decisionContext).not.toMatch(
      /import\s+\{[^}]*chooseSemanticRuntimeAction[^}]*\}\s+from\s+["']\.\/semantic-runtime["']/s,
    );
    expect(decisionContext).not.toContain('from "./practical-tactic-overlay"');
    expect(decisionContext).not.toMatch(
      /\b(?:semanticRuntimeChoices|bestSemanticRuntimeChoice|bestSemanticRuntimeChoiceForTacticalPlanOverride|tacticalPlanMappedChoice|applyPracticalTacticOverlay|practicalMicroRuntimeCandidates)\s*\(/,
    );
    for (const forbidden of forbiddenProductiveSelectors) {
      expect(planFirstRuntime, forbidden).not.toContain(forbidden);
      expect(extractedOwnerSources, forbidden).not.toContain(forbidden);
    }
    expect(planFirstRuntime).not.toMatch(/\bfallbackUsed\s*:\s*true\b/);
  });

  it("keeps legacy TacticalGoal and semantic-choice wiring outside the live composition", () => {
    const liveSources = [
      readSource("ai-runtime-public-entrypoints.ts"),
      readSource("runtime", "ai-live-runtime-composition.ts"),
      readSource("runtime", "semantic-runtime-orchestration-composition.ts"),
      readSource("runtime", "semantic-runtime-entrypoints-composition.ts"),
      readSource("runtime", "semantic-runtime-decision-context.ts"),
      planFirstRuntime,
      extractedOwnerSources,
    ].join("\n");
    const publicIndex = readSource("index.ts");
    const decisionInput = readSource("runtime", "ai-decision-input.ts");

    for (const forbidden of [
      "SemanticRuntimeDependencies",
      "TacticalGoalLike",
      "buildRunnerTacticalGoals",
      "buildCorpTacticalGoals",
      "buildMergedTacticalGoals",
      "evaluateTacticalPlans",
      "getTacticalPlanMemorySnapshot",
      "rememberTacticalPlanRuntime",
      "semanticRuntimeChoices",
      "bestSemanticRuntimeChoice",
      "bestSemanticRuntimeChoiceForTacticalPlanOverride",
      "tacticalPlanMappedChoice",
      "practicalMicroRuntimeCandidates",
    ]) {
      expect(liveSources, forbidden).not.toContain(forbidden);
    }
    expect(publicIndex).not.toContain('from "./runner-tactical-goals"');
    expect(decisionInput).not.toContain("ownRunnerTacticalGoals");
  });

  it("keeps the public simulation adapter independent from legacy TacticalPlan memory", () => {
    const simulationEntrypoints = readSource(
      "ai-simulation-public-entrypoints.ts",
    );
    const simulator = readSource("simulation", "ai-game-simulator.ts");

    for (const source of [simulationEntrypoints, simulator]) {
      expect(source).not.toContain('from "./tactical-plans"');
      expect(source).not.toContain('from "../tactical-plans"');
      expect(source).not.toContain("getPlanContinuityMemorySnapshot");
      expect(source).not.toContain("resetTacticalPlanMemory");
    }
  });

  it("keeps legacy central-reserve scoring inputs outside the productive plan-first path", () => {
    const productiveSources = [
      readSource("runtime", "semantic-runtime-decision-context.ts"),
      planFirstRuntime,
      extractedOwnerSources,
    ];
    const forbiddenLegacyInputs = [
      "semanticRuntimeCorpCentralRezReserveAssessment",
      "semanticRuntimeCorpHasCentralRezFloorFundingNeed",
      "semanticRuntimeCorpActionIceRezCost",
      "corpComponents",
      "corpEvidence",
    ];

    for (const source of productiveSources) {
      for (const forbidden of forbiddenLegacyInputs) {
        expect(source).not.toContain(forbidden);
      }
    }
  });

  it("keeps legacy score-window layer and funded-protection authority outside the productive plan-first path", () => {
    const decisionContext = readSource(
      "runtime",
      "semantic-runtime-decision-context.ts",
    );
    const forbiddenLegacyScoreWindowAuthority = [
      "semanticRuntimeCorpScoringWindowAssessment",
      "scoringWindowRezBudget",
      "corpScoringWindowHasFundedPreScoreProtection",
      "CorpScoringWindowAssessment",
      "affordableIceCount",
      "relevantIceCount",
      "durableRelevantIceCount",
      "dynamicProtectionReserve",
      "corpCanRezFullPathWithDynamicReserve",
    ];

    for (const source of [
      decisionContext,
      planFirstRuntime,
      extractedOwnerSources,
    ]) {
      for (const forbidden of forbiddenLegacyScoreWindowAuthority) {
        expect(source, forbidden).not.toContain(forbidden);
      }
    }

    const fundedProtection = readSource(
      "runtime",
      "corp-funded-score-protection.ts",
    );
    const satisfiedStart = fundedProtection.indexOf(
      "export function corpFundedScoreProtectionCertifiesBinding(",
    );
    const satisfiedEnd = fundedProtection.indexOf(
      "\nexport type KnownCorpFundedIceInstallRouteProjection",
      satisfiedStart,
    );
    expect(satisfiedStart).toBeGreaterThanOrEqual(0);
    expect(satisfiedEnd).toBeGreaterThan(satisfiedStart);
    const satisfiedSource = fundedProtection.slice(
      satisfiedStart,
      satisfiedEnd,
    );
    expect(satisfiedSource).toContain(
      "need.parentProjectId === expectedParentProjectId",
    );
    expect(satisfiedSource).toContain(
      "need.targetServerId === expectedTargetServerId",
    );
    expect(satisfiedSource).toContain(
      "need.observedAtStateVersion === observedAtStateVersion",
    );
    expect(satisfiedSource).toContain('need.baseline.knowledge === "known"');
    expect(satisfiedSource).toContain("need.baseline.fundedProtection");
    expect(satisfiedSource).toContain("need.baseline.protection.protectsScore");
    expect(satisfiedSource).not.toMatch(
      /\b(?:ice|layer|quality|dynamicProtection)\b/i,
    );
  });

  it("binds defense funding to exact parent needs and fully financed productive staging", () => {
    const reserveSource = readSource(
      "corp",
      "defense",
      "corp-defense-funding-facts.ts",
    );
    const economySignals = readSource("corp", "economy", "economy-signals.ts");
    expect(reserveSource).toContain("export function corpDefenseReserveNeeds(");
    expect(economySignals).toContain(
      'from "../defense/corp-defense-funding-facts";',
    );
    expect(economySignals).toContain("corpDefenseReserveNeeds(");
    expect(
      [planFirstRuntime, reserveSource, economySignals].join("\n"),
    ).not.toContain("function corpCentralRezReserveNeeds(");
    const reserveAst = ts.createSourceFile(
      "corp-defense-funding-facts.ts",
      reserveSource,
      ts.ScriptTarget.Latest,
      true,
    );
    const pathOf = (node: ts.Node): string | undefined =>
      ts.isIdentifier(node)
        ? node.text
        : ts.isPropertyAccessExpression(node)
          ? `${pathOf(node.expression)}.${node.name.text}`
          : undefined;
    let guardedFundingProjection = false;
    const visit = (node: ts.Node): void => {
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken &&
        ts.isBinaryExpression(node.left) &&
        pathOf(node.left.left) === "need.installRoute.disposition" &&
        node.left.operatorToken.kind ===
          ts.SyntaxKind.EqualsEqualsEqualsToken &&
        ts.isStringLiteral(node.left.right) &&
        node.left.right.text === "funding_only" &&
        ts.isCallExpression(node.right) &&
        pathOf(node.right.expression) ===
          "knownInstallRouteHasUsefulEffectBlockedByFunding" &&
        node.right.arguments.length === 1 &&
        pathOf(node.right.arguments[0]!) === "need.installRoute.projection"
      )
        guardedFundingProjection = true;
      ts.forEachChild(node, visit);
    };
    visit(reserveAst);
    expect(guardedFundingProjection).toBe(true);
    expect(reserveSource).toContain("stagedInstallFundingActionIds.length > 0");
    expect(reserveSource).toContain(
      "const gain = immediateCorpLiquidCreditGain(candidate)",
    );
    expect(reserveSource).toContain("const fundedGain = repeatableBasicCredit");
    expect(reserveSource).toContain(
      "fundedGain >= requirement.gap",
    );
    expect(reserveSource).toContain(
      "corpEconomyCandidateHasExecutablePayload(input, candidate)",
    );
    const fundingContract = readSource(
      "plans",
      "corp-defense-funding-contract.ts",
    );
    expect(fundingContract).toContain(
      "export function genericDefenseFundingRequirement(",
    );
    expect(reserveSource).toContain(
      "genericDefenseFundingRequirement(need)?.gap",
    );
    expect(reserveSource).toContain('moduleId: "corp.defend_servers"');
    expect(reserveSource).toContain(
      "const fundingPriority = corpGenericDefensePriorityClass([need])",
    );
    expect(reserveSource).toContain("parentPriorityClass: fundingPriority");
    expect(reserveSource).not.toMatch(
      /\b(?:source|definition)\.rezCost\b|CARD_DEFINITIONS_BY_ID/,
    );
  });

  it("binds fort-run rez support only to the complete exact Engine quote", () => {
    const quoteProjection = readSource(
      "actions",
      "conditional-defense-followup-quote.ts",
    );
    const defenseResponse = readSource(
      "corp",
      "defense",
      "defense-run-response.ts",
    );
    const assessmentStart = defenseResponse.indexOf(
      "function corpFortRunRezSupportAssessment(",
    );
    const assessmentEnd = defenseResponse.indexOf(
      "\nexport function corpExactCardRezSupportAssessment",
      assessmentStart,
    );

    expect(assessmentStart).toBeGreaterThanOrEqual(0);
    expect(assessmentEnd).toBeGreaterThan(assessmentStart);

    const assessmentSource = defenseResponse.slice(
      assessmentStart,
      assessmentEnd,
    );
    const requiredQuoteFields = [
      "cardImplementationFortRunRezSupportQuoteSchemaVersion",
      "cardImplementationFortRunRezSupportQuoteKind",
      "cardImplementationFortRunRezSupportQuoteComplete",
      "cardImplementationFortRunRezSupportQuoteSourceCardInstanceId",
      "cardImplementationFortRunRezSupportQuoteTargetServerId",
      "cardImplementationFortRunRezSupportQuoteStateVersion",
      "cardImplementationFortRunRezSupportQuoteActionId",
      "cardImplementationFortRunRezSupportQuoteRezCredits",
      "cardImplementationFortRunRezSupportQuoteInstallCredits",
      "cardImplementationFortRunRezSupportQuoteTotalCredits",
      "cardImplementationFortRunRezSupportQuoteTotalCreditsPayable",
      "cardImplementationFortRunRezSupportQuoteHasOwnHqIce",
    ];

    for (const field of requiredQuoteFields) {
      expect(quoteProjection, field).toContain(field);
    }
    expect(quoteProjection).toContain(
      "CORP_FORT_RUN_REZ_SUPPORT_QUOTE_SCHEMA_VERSION",
    );
    expect(quoteProjection).toContain("CORP_FORT_RUN_REZ_SUPPORT_KIND");
    expect(quoteProjection).toContain("action.costs");
    expect(assessmentSource).toContain("conditionalDefenseFollowupQuote");
    expect(assessmentSource).toContain("quote.sourceCardInstanceId");
    expect(assessmentSource).toContain("quote.targetServerId");
    expect(assessmentSource).toContain("quote.stateVersion");
    expect(assessmentSource).toContain("quote.actionId");
    expect(assessmentSource).toContain("quote.totalCreditsPayable");
    expect(assessmentSource).toContain("legalAction.costs");
    expect(assessmentSource).not.toMatch(
      /\bgripOrHq\b|\bvisibleKnownCardType\b|\bserver\.ice\.length\b/,
    );
    expect(assessmentSource).not.toMatch(
      /\bcandidate\.costProfile\b|\?\?\s*0|\b(?:source|definition)\.rezCost\b/,
    );
  });

  it("keeps corp.defend_servers as the only global ICE allocator", () => {
    const corpModules = [
      ...createCorpCorePlanModules(),
      ...createCorpTacticalPlanModules(),
    ];
    const defenseAllocators = corpModules.filter(
      (module) => module.moduleId === "corp.defend_servers",
    );
    const productionPlanSources = [
      readSource("plans", "corp-core-plan-modules.ts"),
      readSource("plans", "corp-tactical-plan-modules.ts"),
      extractedOwnerSources,
    ].join("\n");

    expect(CORP_CORE_ACTION_OWNERSHIP["install.ice"]).toBe(
      "corp.defend_servers",
    );
    expect(defenseAllocators).toHaveLength(1);
    expect(
      occurrences(
        productionPlanSources,
        /["']install\.ice["']\s*:\s*["'][^"']+["']/g,
      ),
    ).toBe(1);
    expect(productionPlanSources).toContain(
      '"install.ice": "corp.defend_servers"',
    );
  });

  it("keeps the former ICE placement module sensor-and-facts only", () => {
    const icePlacement = [
      readSource("runtime", "corp-ice-placement", "corp-ice-placement.ts"),
      readSource(
        "runtime",
        "corp-ice-placement",
        "corp-ice-placement-costs.ts",
      ),
    ].join("\n");

    expect(icePlacement).not.toMatch(
      /from\s+["'][^"']*(?:plans\/|plan-scheduler|plan-assessment|choice-ranking|action-order)[^"']*["']/,
    );
    expect(icePlacement).not.toMatch(
      /\b(?:recommend(?:ation|ed)?|hold|override|policy|priority|veto|admission|admitted|selectedActionId|choose|rank)\b/i,
    );
    expect(icePlacement).not.toMatch(
      /\b(?:PlanModule|PlanProposal|PlanAssessment|AiDecision)\b/,
    );
    expect(icePlacement).not.toContain(
      "classifyCorpFutureRunIcePlacementProfile",
    );
    expect(icePlacement).toContain(
      "export function corpIcePlacementActionCostAgreementFact",
    );
    expect(icePlacement).toContain(
      "export function corpIcePlacementPostInstallRezCostFact",
    );

    const productiveDefenseSources = [
      readSource("plans", "corp-core-plan-modules.ts"),
      planFirstRuntime,
      extractedOwnerSources,
      icePlacement,
    ].join("\n");
    for (const forbidden of [
      "assessCorpIceServerFitForAction",
      "buildCorpIceCardPlacementProfile",
      "genericLocalFit",
      "localFitValue",
      "visibleZeroEffectRisk",
      "defenseCandidateFit",
      "priorPlacements",
      "bestRemainingDefenseAllocationValue",
      "projectedSameServerFutureCreditCommitment",
      "effectiveRezValue",
      "currentIcePlacementAssessment",
      "defensePlacementEdges",
    ]) {
      expect(productiveDefenseSources, forbidden).not.toContain(forbidden);
    }
  });

  it("lets generic central-defense draw consume only the global allocator", () => {
    const defensiveDraw = readSource(
      "runtime",
      "corp-economy",
      "corp-defensive-draw.ts",
    );
    const targetStart = defensiveDraw.indexOf(
      "function corpMissingConcreteCentralDefenseTarget(",
    );
    const targetEnd = defensiveDraw.indexOf(
      "\nexport function corpProjectedDrawCount(",
      targetStart,
    );

    expect(targetStart).toBeGreaterThanOrEqual(0);
    expect(targetEnd).toBeGreaterThan(targetStart);
    const targetSource = defensiveDraw.slice(targetStart, targetEnd);
    expect(targetSource).toContain('allocation?.status !== "known"');
    expect(targetSource).toContain(
      "const serverId = allocation.selectedServerId",
    );
    expect(targetSource).not.toContain(
      "semanticRuntimeCorpCentralPressureAssessment",
    );
    expect(targetSource).not.toMatch(/\.sort\(|\bpressure\s*:/);
  });
});
