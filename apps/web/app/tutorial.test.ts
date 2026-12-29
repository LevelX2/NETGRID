import { getLegalActions, hashState } from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import {
  applyTutorialAction,
  createTutorialSession,
  getTutorialGlossary,
  listTutorialScenarios,
  tutorialAiSparringSuggestion,
} from "./tutorial";

describe("V1.6.0 tutorial and rule-help", () => {
  it("provides a separated tutorial scenario catalog for core lessons", () => {
    const scenarios = listTutorialScenarios();
    expect(new Set(scenarios.map((s) => s.scenarioId)).size).toBe(
      scenarios.length,
    );
    expect(scenarios.map((entry) => entry.scenarioId)).toEqual(
      expect.arrayContaining([
        "v160_setup_mulligan",
        "v160_clicks_credits_draw",
        "v160_run_basics",
        "v160_encounter_breaker",
        "v160_access_basics",
        "v160_score_basics",
        "v160_game_end_basics",
        "v160_damage_flatline",
      ]),
    );
  });

  it("creates tutorial sessions with legal-action based hints", () => {
    for (const scenario of listTutorialScenarios()) {
      const session = createTutorialSession(scenario.scenarioId);
      expect(session.mode).toBe("tutorial_local");
      expect(session.scenario.scenarioId).toBe(scenario.scenarioId);
      expect(session.hint.stepId).toBe(
        scenario.steps[session.stepIndex]?.stepId,
      );
      expect(session.legalActions.length).toBeGreaterThan(0);
      expect(session.hint.legalActionIds.length).toBeGreaterThan(0);
      const legalIds = new Set(
        getLegalActions(session.state, session.learnerSide).map(
          (action) => action.actionId,
        ),
      );
      expect(
        session.hint.legalActionIds.every((actionId) => legalIds.has(actionId)),
      ).toBe(true);
    }
  });

  it("keeps AI sparring suggestions on existing legal actions", () => {
    const session = createTutorialSession("v160_run_basics");
    const suggestion = tutorialAiSparringSuggestion(session);
    const run = session.legalActions.find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    )!;
    expect(run).toBeDefined();
    expect(session.hint.legalActionIds).toContain(run.actionId);
    const beforeHash = hashState(session.state);
    expect(() =>
      applyTutorialAction(session, "foreign-action-not-in-offer"),
    ).toThrow();
    expect(hashState(session.state)).toBe(beforeHash);
    const after = applyTutorialAction(session, run.actionId);
    expect(after.state.run?.attackedServerId).toBe("rd");
    expect(after.state.runner.clicks).toBe(session.state.runner.clicks - 1);
    if (!suggestion) {
      expect(session.legalActions.length).toBe(0);
      return;
    }
    expect(
      session.legalActions.some(
        (action) => action.actionId === suggestion.actionId,
      ),
    ).toBe(true);
  });

  it("exposes a project-internal glossary with required terms", () => {
    const glossary = getTutorialGlossary();
    const terms = new Set(glossary.map((entry) => entry.term));
    for (const term of [
      "Korp",
      "Runner",
      "Klick",
      "Credit",
      "HQ",
      "F&E",
      "Archiv",
      "Remote",
      "Run",
      "Begegnung",
      "Zugriff",
      "Agenda",
      "Tag",
      "Schaden",
      "LegalAction",
    ]) {
      expect(terms.has(term), term).toBe(true);
    }
  });
});
