import { planFirstSources } from "../runtime/plan-first-sources.test-support";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const runnerDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(runnerDir, "..");

describe.each([
  "../corp/virus-pressure",
  "credit-bank",
  "recurring-economy",
  "resource-lifecycle",
  "rig-coverage",
  "economy",
  "defense-recovery",
  "shell-traders",
  "expose-information",
  "terminal-win",
  "installed-agenda",
])("%s owner boundary", (owner) => {
  const ownerDir = path.join(runnerDir, owner);
  it("does not import the central runtime, composition or core registry", () => {
    const violations: string[] = [];
    for (const name of readdirSync(ownerDir)) {
      if (!name.endsWith(".ts") || name.endsWith(".test.ts")) continue;
      const source = ts.createSourceFile(
        name,
        readFileSync(path.join(ownerDir, name), "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const statement of source.statements) {
        if (
          !ts.isImportDeclaration(statement) &&
          !ts.isExportDeclaration(statement)
        )
          continue;
        const specifier = statement.moduleSpecifier;
        if (!specifier || !ts.isStringLiteral(specifier)) continue;
        if (
          /plan-first-live-runtime|runtime\/plan-first\/|corp-core-plan-modules|corp-tactical-plan-modules|runner-core-plan-modules|runner-tactical-plan-modules|semantic-runtime-decision-context|selected-choices-for-decision|composition/.test(
            specifier.text,
          )
        ) {
          violations.push(`${name}: ${specifier.text}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

describe("vertical plan owners", () => {
  it("keeps the Runner core registry free of owner implementation functions", () => {
    const source = ts.createSourceFile(
      "runner-core-plan-modules.ts",
      readFileSync(
        path.join(srcDir, "plans/runner-core-plan-modules.ts"),
        "utf8",
      ),
      ts.ScriptTarget.Latest,
      true,
    );
    expect(
      source.statements
        .filter(ts.isFunctionDeclaration)
        .map((declaration) => declaration.name?.text),
    ).toEqual(["createRunnerCorePlanModules"]);
  });

  it("keeps extracted phase decisions out of the live orchestrator", () => {
    const ownerImplementations = planFirstSources
      .flatMap(
        ({ file, source }) =>
          ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
            .statements,
      )
      .filter(ts.isFunctionDeclaration)
      .map((declaration) => declaration.name?.text)
      .filter(
        (name) =>
          name &&
          /^(buildCorpVirusPressure|visibleRunnerVirusCounters|runnerCreditBank|runnerMatureCreditBank|creditBankBuilt|runnerRecurringEconomy|recurringEconomy|runnerInstalledCompatibleRestrictedCredit|runnerResourceLifecycle|runnerCandidateIsLeavePlayPaymentLifecycle|runnerLifecycleLeavePlayPayment|uniqueCoverageGaps|runnerCoverage|runnerCostEffectiveCoverage|runnerCostEffectiveDeckCoverage|runnerBreakerUpgrade|runnerBreakerCoverage|runnerVisibleBreakerUpgrade|bindSelectedCoverage|bindSelectedRunnerCoverage|bindRunnerCoverage|reconcileRunnerCoverage|preserveSelectedRunnerCoverage|runnerEconomyReserveFacts|buildRunnerEconomySignals|runnerResidentTurnLiquidityTarget|runnerDefenseSupport|runnerDefenseHandBuffer|buildRunnerDefense|runnerRiskAdjustedHandBufferForAttractiveRuns|runnerTraceDefenseInstallValue|runnerDefinitionProvidesTraceDefense|visiblePendingDamage|runnerShellTraders|buildRunnerShellTraders|runnerExposeInformation|runnerProactiveExposeInformation|runnerCurrentExposeInformation|bindSelectedRunnerExposeInformation|runnerTerminalWin|runnerImmediateAgendaPointTerminalWin|runnerInstalledAgendaScore)/.test(
            name,
          ),
      );
    expect(ownerImplementations).toEqual([]);
  });
});
