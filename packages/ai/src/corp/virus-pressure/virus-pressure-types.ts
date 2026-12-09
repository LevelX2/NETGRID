export type CorpVirusPressureSignal = {
  pressureId: string;
  actionId: string;
  stateVersion: number;
  actionCost: number;
  virusCounters: number;
  impactValue: number;
  critical: boolean;
  purgeUseful: boolean;
  removesMandatoryDrawShortfall?: true;
  evidenceCode: string;
};

export type VirusState = { kind: "virus"; signal: CorpVirusPressureSignal };
