import { BadgeCheck } from "lucide-react";

export function MatchStartAccountIdentity({
  displayName,
  profileLabel,
  accountLabel,
}: {
  displayName: string;
  profileLabel: string;
  accountLabel: string;
}) {
  return (
    <section className="matchStartIdentity account" aria-label={profileLabel}>
      <BadgeCheck size={18} aria-hidden="true" />
      <div className="matchStartIdentityLabel">
        <strong data-testid="match-start-account-name">{displayName}</strong>
        <span className="playerIdentityBadge account">{accountLabel}</span>
      </div>
    </section>
  );
}
