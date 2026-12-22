"use client";

import { BetaGate } from "../../features/account/BetaGate";
import { BetaPlayerAccess } from "../../features/account/BetaPlayerAccess";
import { useAccountSession } from "../../features/account/useAccountSession";
import { ProfilePreferences } from "../../features/settings/ProfilePreferences";
import { SpectatorMatch } from "../../features/spectate/SpectatorMatch";

export default function SpectatePage() {
  const accountSession = useAccountSession();
  return (
    <ProfilePreferences session={accountSession}>
      <BetaGate
        accountSession={accountSession}
        key={
          accountSession.accessPolicy?.betaAdmissionEnabled
            ? accountSession.session?.sessionId
            : "local"
        }
      >
        {(access) => (
          <SpectatorMatch
            accountSession={accountSession}
            accessPanel={<BetaPlayerAccess access={access} area="menu" />}
          />
        )}
      </BetaGate>
    </ProfilePreferences>
  );
}
