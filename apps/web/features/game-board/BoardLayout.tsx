"use client";

import { createContext, useContext, type RefObject } from "react";
import { useTranslations } from "use-intl/react";

import type { IceOverlap } from "./ice-overlap";

export { usePhonePortrait as usePhoneBoard } from "../usePhonePortrait";

export const BoardLayoutContext = createContext<{
  columns: boolean;
  phone: boolean;
  preferColumns: boolean;
  iceOverlap?: IceOverlap;
  setIceOverlap?: (value: IceOverlap) => void;
  handInfo: boolean;
  playerBars?: boolean;
  runFortRef?: RefObject<HTMLElement | null>;
  setColumns?: (value: boolean) => void;
  setHandInfo?: (value: boolean) => void;
}>({ columns: false, phone: false, preferColumns: false, handInfo: false });

export function useBoardLayout() {
  return useContext(BoardLayoutContext);
}

export function BoardLayoutSettings() {
  const {
    iceOverlap = "auto",
    setIceOverlap,
    preferColumns,
    setColumns,
    handInfo,
    setHandInfo,
    phone,
  } = useBoardLayout();
  const t = useTranslations("Board.layout");
  return (
    <div className="handPlacementSettings">
      <span className="settingsTitle">{t("layout")}</span>
      <div role="group" className="segmented" aria-label={t("layout")}>
        {([false, true] as const).map((value) => (
          <button
            type="button"
            className={preferColumns === value ? "active" : ""}
            key={String(value)}
            aria-pressed={preferColumns === value}
            onClick={() => setColumns?.(value)}
          >
            {t(value ? "columns" : "classic")}
          </button>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={handInfo}
          onChange={(e) => setHandInfo?.(e.target.checked)}
        />{" "}
        {t("extras")}
      </label>
      <p className="settingsHelp">{t(phone ? "mobileActive" : "help")}</p>
      <span className="settingsTitle">{t("iceOverlap")}</span>
      <div role="group" className="segmented" aria-label={t("iceOverlap")}>
        <button
          type="button"
          className={iceOverlap === "auto" ? "active" : ""}
          aria-pressed={iceOverlap === "auto"}
          onClick={() => setIceOverlap?.("auto")}
        >
          {t("iceAuto")}
        </button>
        <button
          type="button"
          className={iceOverlap !== "auto" ? "active" : ""}
          aria-pressed={iceOverlap !== "auto"}
          onClick={() => {
            if (iceOverlap === "auto") setIceOverlap?.(0);
          }}
        >
          {t("iceFixed")}
        </button>
      </div>
      {iceOverlap === "auto" ? (
        <p className="settingsHelp">{t("iceHelp")}</p>
      ) : (
        <label className="iceOverlapSlider">
          <input
            type="range"
            min={0}
            max={60}
            value={iceOverlap}
            aria-label={t("iceOverlap")}
            aria-valuetext={iceOverlap + " %"}
            onChange={(event) => setIceOverlap?.(event.target.valueAsNumber)}
          />
          <output>{iceOverlap} %</output>
        </label>
      )}
    </div>
  );
}
