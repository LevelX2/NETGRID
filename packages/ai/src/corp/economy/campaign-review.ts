import type { readEconomyInstallationPrice } from "./economy-installation-facts";
import type { readCampaignIncome } from "./campaign-income-facts";
import type { CorpEconomyAssetPaybackRisk } from "./economy-asset-payback";
import type { CentralRezShortfall } from "../defense/corp-defense-domain-signals";
import type { CorpScoreFundingSpendAssessment } from "../score/corp-score-funding";

// One observation per actual action, source and destination. A pass at the
// campaign gate is neither a route admission nor a decision to play the card.
export type CampaignCheck = {
  version: number;
  phase: "install" | "rez";
  source: string;
  definition: number;
  site: string;
  action: string;
  option?: string;
  income: NonNullable<ReturnType<typeof readCampaignIncome>>;
  credits: number;
  actionCost: number;
  installation?: ReturnType<typeof readEconomyInstallationPrice>;
  setup?: {
    credits: number;
    clicks: number;
    remainingGeneral: number;
    centralReserve: number;
  };
  shortfall?: CentralRezShortfall;
  iceProtection?: NonNullable<
    ReturnType<typeof import("../defense/corp-server-protection-reserve").campaignIceProtection>
  >;
  payback?: CorpEconomyAssetPaybackRisk;
  deferredStart?: NonNullable<
    ReturnType<typeof import("./deferred-start-campaign").deferredStartCampaign>
  >;
  reserveComparison?: CorpEconomyAssetPaybackRisk | null;
  siteGaps?: { project: string; required: number | null; available: number }[];
  beforeReplacement?: CorpEconomyAssetPaybackRisk | null;
  need?: string;
  score?: CorpScoreFundingSpendAssessment & { spend: number };
  custody?: { required: number; remaining: number };
  result:
    | "campaign_wait_for_paid_runner_window"
    | "campaign_price_unavailable"
    | "campaign_consumes_rez_reserve"
    | "campaign_loses_central_protection"
    | "campaign_horizon_unknown"
    | "campaign_break_even"
    | "campaign_net_loss"
    | "campaign_reserved_site"
    | "campaign_site_funding_unproven"
    | "campaign_replacement_horizon_unknown"
    | "campaign_replacement_no_profit"
    | "campaign_score_wait_unproven"
    | "campaign_grouped"
    | "campaign_score_reserve"
    | "campaign_agenda_custody_reserve"
    | "campaign_admitted";
};

// Only the first failed condition for a standalone conversion. Funding a
// different plan through the same command remains a separate decision.
export type IncomeRefusal = {
  action: string;
  source: string;
  version: number;
  kind: "play_operation" | "activated_card_ability";
  reason:
    | "source"
    | "action"
    | "payout"
    | "draw_horizon"
    | "terms"
    | "low_yield"
    | "capacity"
    | "demand_met"
    | "grouped"
    | "bank_retained";
};
