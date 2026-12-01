"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "use-intl/react";
import { corpIceRezPaymentBalance } from "@netgrid/shared";
import type { PlayerView, SelectionId } from "../../lib/presented-player-view";
import { useCardDisplayTextResolver } from "../cards/card-display-settings";

export function IceRezPaymentChoice({
  choice,
  disabled,
  onSubmit,
}: {
  choice: NonNullable<PlayerView["pendingChoice"]>;
  disabled: boolean;
  onSubmit(ids: SelectionId[], amounts: number[]): void;
}) {
  const t = useTranslations("Actions.iceRezPayment");
  const displayText = useCardDisplayTextResolver(useLocale());
  const [edits, setEdits] = useState<Partial<Record<SelectionId, string>>>({});
  const payment = choice.corpIceRezPayment;
  const sources = choice.options.flatMap((option) => {
    const source = option.metadata?.corpIceRezPaymentSource;
    if (!source) return [];
    const value = edits[option.id] ?? "0";
    return [
      {
        option,
        source,
        value,
        amount: /^\d+$/.test(value) ? Number(value) : NaN,
      },
    ];
  });
  if (
    !payment ||
    sources.length !== choice.options.length ||
    sources.length === 0
  )
    return <p role="status">{t("unavailable")}</p>;
  const automaticBalance = corpIceRezPaymentBalance(payment, []);
  if (!automaticBalance) return <p role="status">{t("unavailable")}</p>;
  const requiredReserveCredits = Math.max(
    0,
    automaticBalance.regularCredits - payment.regularCreditsAvailable,
  );
  const validAmounts = sources.every(
    (s) =>
      Number.isSafeInteger(s.amount) &&
      s.amount >= 0 &&
      s.amount <= s.source.available,
  );
  const selected = sources.filter((s) => s.amount > 0);
  const balance = validAmounts
    ? corpIceRezPaymentBalance(
        payment,
        selected.map((s) => ({
          sourceCardInstanceId: s.source.sourceCardInstanceId,
          amount: s.amount,
        })),
      )
    : undefined;
  return (
    <form
      className="tracePaymentChoice"
      data-testid="ice-rez-payment-choice"
      onSubmit={(event) => {
        event.preventDefault();
        if (disabled || !balance?.canPay) return;
        onSubmit(
          selected.map((s) => s.option.id),
          selected.map((s) => s.amount),
        );
      }}
    >
      <p className="meta">{t("price", { amount: payment.creditCost })}</p>
      {balance && balance.automaticCredits > 0 ? (
        <p className="meta">
          {t("automatic", { amount: balance.automaticCredits })}
        </p>
      ) : null}
      <p className="meta">
        {requiredReserveCredits > 0
          ? t("required", { amount: requiredReserveCredits })
          : t("optional")}
      </p>
      {sources.map(({ option, source, value }) => (
        <label className="tracePaymentSource" key={option.id}>
          <span>
            {displayText(source.sourceDefinitionId, option.label).title}{" "}
            <small>{t("available", { amount: source.available })}</small>
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={source.available}
            step={1}
            value={value}
            disabled={disabled}
            onChange={(event) => {
              const value = event.target.value;
              setEdits((current) => ({ ...current, [option.id]: value }));
            }}
          />
        </label>
      ))}
      <p className="meta" role="status">
        {balance
          ? t("remaining", {
              amount: balance.regularCredits,
              available: payment.regularCreditsAvailable,
            })
          : t("invalidAmount")}
      </p>
      <button
        className="button primary wide"
        type="submit"
        disabled={disabled || !balance?.canPay}
      >
        {t("confirm")}
      </button>
    </form>
  );
}
