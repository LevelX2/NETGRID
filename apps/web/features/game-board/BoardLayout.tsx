"use client";

import { createContext, useContext, type RefObject } from "react";
import { useTranslations } from "use-intl/react";

import { BOARD_VIEWS, type BoardView } from "./board-view";
import type { IceOverlap } from "./ice-overlap";

export { usePhonePortrait as usePhoneBoard } from "../usePhonePortrait";

export const BoardLayoutContext = createContext<{
  phone: boolean;
  boardView?: BoardView;
  setBoardView?: (value: BoardView) => void;
  iceOverlap?: IceOverlap;
  setIceOverlap?: (value: IceOverlap) => void;
  runFortRef?: RefObject<HTMLElement | null>;
}>({ phone: false });

export function useBoardLayout() {
  return useContext(BoardLayoutContext);
}

/** Portrait phones have no width to spare and always use the tall view. */
export function useWideBoard() {
  const { boardView, phone } = useBoardLayout();
  return boardView === "wide" && !phone;
}

export function BoardLayoutSettings() {
  const {
    boardView = "tall",
    setBoardView,
    iceOverlap = "auto",
    setIceOverlap,
  } = useBoardLayout();
  const t = useTranslations("Board.layout");
  return (
    <div className="handPlacementSettings">
      <h3>{t("layout")}</h3>
      <span className="settingsTitle">{t("view")}</span>
      <div role="group" className="segmented" aria-label={t("view")}>
        {BOARD_VIEWS.map((view) => (
          <button
            key={view}
            type="button"
            className={boardView === view ? "active" : ""}
            aria-pressed={boardView === view}
            onClick={() => setBoardView?.(view)}
          >
            {t(`views.${view}`)}
          </button>
        ))}
      </div>
      <p className="settingsHelp">{t("viewHelp")}</p>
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
