import { buildRealEngineDecisionCorpusScenarios } from "./real-engine-decision-corpus-fixtures";
import type { RealEngineDecisionCorpusScenario } from "./real-engine-decision-corpus";

// One lazy template per test file, even when Vitest reuses a worker.
// Only data crosses the boundary. Live decisions need their own Engine state
// and callbacks. Scoring and calibration still run on each test's own copy.
export function createCorpusScenarioReader() {
  let template: RealEngineDecisionCorpusScenario[] | undefined;
  return () => {
    template ??= buildRealEngineDecisionCorpusScenarios().map(
      ({
        engineOptions: _options,
        applyEngineSelection: _apply,
        ...scenario
      }) => scenario,
    );
    return structuredClone(template);
  };
}
