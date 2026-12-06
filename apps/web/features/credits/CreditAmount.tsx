import type { ReactNode } from "react";

import styles from "./CreditAmount.module.css";

// Match the 24-tooth rim, colours and number sizing of gridmarkSymbolSvg.
const rimPoints = Array.from({ length: 48 }, (_, index) => {
  const angle = -Math.PI / 2 + (index * Math.PI) / 24;
  const radius = 64 * (index % 2 === 0 ? 0.49 : 0.455);
  return `${32 + Math.cos(angle) * radius},${32 + Math.sin(angle) * radius}`;
}).join(" ");

export function CreditAmount({
  amount,
  label,
  className,
}: {
  amount: number | string;
  label: string;
  className?: string;
}) {
  const value = String(amount);
  return (
    <span
      className={[styles.coin, className].filter(Boolean).join(" ")}
      role="img"
      aria-label={label}
      title={label}
      data-credit-amount={value}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <polygon points={rimPoints} fill="#bdc6cc" />
        <circle cx="32" cy="32" r={64 * 0.415} fill="#141719" />
        <text
          x="32"
          y="32"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="Arial, sans-serif"
          fontSize={64 * Math.min(0.62, 1.03 / value.length)}
          fontWeight="700"
          fill="#f5f5ee"
        >
          {value}
        </text>
      </svg>
    </span>
  );
}

const qualifiers =
  "(?:weiter\\p{L}*|zusätzlich\\p{L}*|normal\\p{L}*|temporär\\p{L}*|wiederkehrend\\p{L}*|verfügbar\\p{L}*|gespeichert\\p{L}*|frei\\p{L}*|additional|extra|temporary|recurring|available|stored|remaining|further|more|free|regular)";
const creditAmountPattern = new RegExp(
  `(?<![\\p{L}\\p{N}\\p{M}_.,])([+−-]?[0-9]+(?:[.,][0-9]+)*|X|einen?|einem|eines|einer|one|an?|un)(\\s+(?:${qualifiers}\\s+)*)(crédits?|credits?)(?![\\p{L}\\p{N}\\p{M}_-])`,
  "giu",
);

/** Display localized amounts without changing their canonical accessible wording. */
export function CreditText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const match of text.matchAll(creditAmountPattern)) {
    if (match.index > offset) parts.push(text.slice(offset, match.index));
    const rawAmount = match[1]!;
    const amount = /^(?:[+−-]?[0-9]|X$)/i.test(rawAmount) ? rawAmount : "1";
    parts.push(
      <CreditAmount key={match.index} amount={amount} label={match[0]} />,
    );
    const qualifier = match[2]!.trim();
    if (qualifier)
      parts.push(
        <span key={`${match.index}-qualifier`} aria-hidden="true">
          {` ${qualifier}`}
        </span>,
      );
    offset = match.index + match[0].length;
  }
  if (offset < text.length) parts.push(text.slice(offset));
  return <>{parts}</>;
}
