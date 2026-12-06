export type ScoredIceInstallSelection = Readonly<
  | { kind: "decline" }
  | {
      kind: "install";
      optionId: string;
      cardId: string;
      definitionId: number;
      serverId: string;
      credits: number;
    }
>;
