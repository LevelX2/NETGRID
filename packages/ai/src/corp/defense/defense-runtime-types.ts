import { type CorpDefenseSignal } from "../../plans/corp-defense-contracts";

export type CorpRunDefenseAbilityAssessment = {
  productive: boolean;
  serverId: string;
  value: number;
  evidenceCode: string;
};

export type CorpExactCardRezSupportAssessment =
  CorpRunDefenseAbilityAssessment & {
    blocksCurrentTerminalSteal?: true;
    receiverIceInstanceId?: string;
  };

export type CorpDefensiveUpgradePlacement = {
  signal?: CorpDefenseSignal;
  evidenceCode: string;
};
