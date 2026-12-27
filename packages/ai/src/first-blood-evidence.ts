import type {
  EvidenceScope,
  Execution,
  FirstBloodController,
  Step,
} from "./first-blood-capabilities";

// Review 1, sections 2–3. The same fixtures and decisions were verified
// on each listed revision, including the Publicity changes at integration.
export const FIRST_BLOOD_EVIDENCE_REVISION = "fb04-evidence-v4";
const verified = [
  "e3f043fc5a831b1d7a09cf6a764ee9021add7e2b",
  "e78fdd3f6a876d83c00ea143f56a5d9943bcc0d3",
  "18bf364bb5ec92280c9126149168920d99024108",
  "40c863633e4ce74a9a78fd4f5aa15d3835b5cf97",
];
// SHA-256 of the full FB-02 binding, including normalized quantities, rules,
// card and hint revisions. It excludes titles, guide IDs and list order.
const fixer =
  "67835279ba2381fbe7ed25bd1d8f295310caf7857db6856292a1c619ac628ef6";
const express =
  "dc8f83e2c78f441bdbceadf91d6d7171da95cdfa769aa6d1d9ef48dfa6905a6b";

const runner: Execution[] = [1, 3].map((grip) => ({
  id: "fixer-" + grip,
  conditions:
    grip === 1
      ? "six_bp_five_credits_last_click_hit_only_no_response"
      : "six_bp_five_credits_last_click_hit_loan_neto_no_response",
  steps: [
    {
      cardId: 166,
      purpose: "direct_points",
      use: "play",
      observations: [
        {
          source: "review-1/runner/" + grip,
          outcome: "decisive_miss",
          offers: grip === 1 ? 7 : 9,
          choice: "start_run_rd",
          effect:
            grip === 1
              ? "controlled_hit_wins_despite_flatline"
              : "controlled_hit_wins",
          acrossTurns: false,
          countercase: "not_tested",
        },
      ],
    },
  ],
}));

function operation(
  cardId: number,
  purpose: string,
  offers: number,
  effect: string,
  source: string,
): Step {
  return {
    cardId,
    purpose,
    use: "play",
    observations: [
      {
        source,
        offers,
        effect,
        outcome: "effect_reached",
        choice: "play_operation",
        acrossTurns: false,
        countercase: "not_legal",
      },
    ],
  };
}
const corp: Execution[] = [
  {
    id: "express-tagged",
    conditions: "one_tag_three_grip_three_credits_last_click_only_scorched",
    steps: [
      operation(
        514,
        "deal_tagged_damage",
        4,
        "four_meat_flatline",
        "review-1/existing-tag",
      ),
    ],
  },
  {
    id: "express-chain",
    conditions:
      "previous_steal_no_tags_five_grip_five_credits_three_clicks_only_chain",
    steps: [
      operation(518, "give_tags", 4, "one_tag", "review-1/chain/1"),
      operation(514, "deal_tagged_damage", 5, "four_meat", "review-1/chain/2"),
      operation(
        513,
        "deal_tagged_damage",
        4,
        "two_meat_flatline",
        "review-1/chain/3",
      ),
    ],
  },
];

function finish(
  controller: FirstBloodController,
  path: string,
  factsKey: string,
  executions: Execution[],
): EvidenceScope {
  return {
    binding: {
      ...controller,
      factsKey,
      analysisRevision: "fb03-paths-v6",
      evidenceRevision: "fb04-evidence-v4",
      preferenceKey: null,
    },
    path,
    capability: "finish",
    exhaustive: false,
    executions,
  };
}

export const reviewedEvidence: readonly EvidenceScope[] = verified.flatMap(
  (softwareRevision) => [
    ...(["normal", "hard"] as const).map((difficulty) =>
      finish(
        {
          variant: "runner",
          difficulty,
          profileId: "runner-ai-v0.9-" + difficulty,
          softwareRevision,
        },
        "runner.direct_publicity",
        fixer,
        runner,
      ),
    ),
    finish(
      {
        variant: "oldboy",
        difficulty: "hard",
        profileId: "corp-ai-v0.9-hard",
        softwareRevision,
      },
      "corp.tag_and_bag",
      express,
      corp,
    ),
    finish(
      {
        variant: "maestro",
        difficulty: "hard",
        profileId: "corp-maestro-v0.1-hard",
        softwareRevision,
      },
      "corp.tag_and_bag",
      express,
      corp,
    ),
  ],
);
