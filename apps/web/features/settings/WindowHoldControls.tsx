"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { WindowHoldMode } from "@netgrid/shared";

type Controls = {
  mode: WindowHoldMode;
  pending?: boolean;
  setMode(mode: WindowHoldMode): void;
};
const Context = createContext<Controls | null>(null);

export function WindowHoldControls({
  children,
  ...controls
}: Controls & { children: ReactNode }) {
  return <Context.Provider value={controls}>{children}</Context.Provider>;
}
export const useWindowHoldControls = () => useContext(Context);
