import { BadgeCheck } from "lucide-react";
import { useProfilePortrait } from "../settings/ProfilePreferences";
import { PlayerIdentity } from "../account/PlayerPortrait";

export function MatchStartAccountIdentity({
  displayName,
  profileLabel,
  accountLabel,
}: {
  displayName: string;
  profileLabel: string;
  accountLabel: string;
}) {
  const portraitId = useProfilePortrait();
  return (
    <section className="matchStartIdentity account" aria-label={profileLabel}>
      {!portraitId && <BadgeCheck size={18} aria-hidden="true" />}
      <div className="matchStartIdentityLabel">
        <strong data-testid="match-start-account-name">
          <PlayerIdentity name={displayName} portraitId={portraitId} />
        </strong>
        <span className="playerIdentityBadge account">{accountLabel}</span>
      </div>
    </section>
  );
}
