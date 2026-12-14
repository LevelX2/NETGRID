"use client";

import type { ComponentProps } from "react";
import { deferredWorkspace } from "./DeferredWorkspace";

export const CatalogPanel = deferredWorkspace<
  ComponentProps<typeof import("../catalog/CatalogPanel").CatalogPanel>
>(() =>
  import("../catalog/CatalogPanel").then((module) => ({
    default: module.CatalogPanel,
  })),
);
export const DeckEditorPanel = deferredWorkspace<
  ComponentProps<typeof import("../decks/DeckEditorPanel").DeckEditorPanel>
>(() =>
  import("../decks/DeckEditorPanel").then((module) => ({
    default: module.DeckEditorPanel,
  })),
);
export const OptionsPanel = deferredWorkspace<
  ComponentProps<typeof import("../settings/OptionsPanel").OptionsPanel>
>(() =>
  import("../settings/OptionsPanel").then((module) => ({
    default: module.OptionsPanel,
  })),
);
export const AudioLab = deferredWorkspace<
  ComponentProps<typeof import("../../app/audio-lab").AudioLab>
>(() =>
  import("../../app/audio-lab").then((module) => ({
    default: module.AudioLab,
  })),
);
export const FloatingAiDecisionDebugOverlay = deferredWorkspace<
  ComponentProps<
    typeof import("../debug/AiDecisionDebugOverlay").FloatingAiDecisionDebugOverlay
  >
>(() =>
  import("../debug/AiDecisionDebugOverlay").then((module) => ({
    default: module.FloatingAiDecisionDebugOverlay,
  })),
);
