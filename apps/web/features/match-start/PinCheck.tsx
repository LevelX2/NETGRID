"use client";
import { useState, useEffect, useRef } from "react";
import { useTranslations } from "use-intl/react";
import { isLobbyPin, isApiUserErrorCode } from "@netgrid/shared";
import { postJson } from "../../lib/client-api";
import { userErrorMessageKey } from "../../i18n/presentation";
import { LobbyPinField } from "./LobbyControls";

export function PinCheck({
  matchId,
  onVerified,
}: {
  matchId: string;
  onVerified(pin: string): void;
}) {
  const t = useTranslations("MatchStart.join");
  const errorT = useTranslations("Errors");
  const localizedUserError = ({ code }: { code: string }) =>
    errorT(
      userErrorMessageKey(
        isApiUserErrorCode(code) ? code : "server_operation_failed",
      ),
    );
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return (
    <form
      className="joinPinCheck"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || !isLobbyPin(value)) return;
        setBusy(true);
        setError("");
        try {
          const response = await postJson<{
            verified?: boolean;
            matchId?: string;
            error?: { code: string };
          }>(`/api/matches/${encodeURIComponent(matchId)}/join-pin`, {
            lobbyPin: value,
          });
          if (!active.current) return;
          if (response.verified === true && response.matchId === matchId)
            onVerified(value);
          else
            setError(
              localizedUserError(
                response.error ?? { code: "server_operation_failed" },
              ),
            );
        } catch {
          if (active.current)
            setError(localizedUserError({ code: "server_operation_failed" }));
        } finally {
          if (active.current) setBusy(false);
        }
      }}
    >
      <LobbyPinField
        value={value}
        onChange={(next) => {
          if (!busy) {
            setValue(next);
            setError("");
          }
        }}
      />
      <button
        className="button primary"
        disabled={!isLobbyPin(value) || busy}
        type="submit"
      >
        {t("checkPin")}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
