import type { ChronicleItem } from "./types";

export type ChronicleDetail = Partial<ChronicleItem> & {
  /** Actual installation cost stated by the selected result, including zero. */
  reportedInstallCost?: number;
  /** Offer following the completed run-start transactions. */
  runStartTollOffer?: string;
  /** A gain question opens after the operation's completed effects. */
  operationAllocation?: string;
  /** Immediate entry follows all simultaneous start-of-run decisions. */
  runStartEncounter?: string;
  /** This result already states the actual rez payment. */
  reportedRezPayment?: true;
  reportedDrawTax?: true;
  reportedSourceTrash?: true;
  /** The receipt supplies its own card, which may have no public identity. */
  replaceCardContext?: true;
  /** A separate public action happened alongside this receipt. */
  includeActionTitle?: true;
};
