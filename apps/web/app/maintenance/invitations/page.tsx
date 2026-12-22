"use client";

import { Mail } from "lucide-react";
import { useTranslations } from "use-intl/react";
import { maintenanceAccountFetch } from "../../../features/account/maintenance-account-fetch";
import { RegistrationManager } from "../../../features/account/RegistrationManager";
import { useMaintenanceSession } from "../../maintenance-auth-ui";

export default function MaintenanceInvitationsPage() {
  const auth = useMaintenanceSession();
  const t = useTranslations("Maintenance.storage");
  const errors = useTranslations("Maintenance.auth.errors");
  return (
    <main className="accountPanel maintenanceInvitationsPage">
      <h1>
        <Mail size={24} aria-hidden="true" /> {t("invitationsTab")}
      </h1>
      {auth.accountAdmin &&
      (auth.internet || auth.capabilities?.mode === "invite_only") &&
      auth.csrfToken ? (
        <RegistrationManager
          maintenance
          visible
          fetcher={maintenanceAccountFetch(auth.request)}
          csrfToken={auth.csrfToken}
          mailEnabled={auth.capabilities?.invitationMailEnabled === true}
        />
      ) : (
        <p role="alert" className="notice">
          {errors("unavailable")}
        </p>
      )}
    </main>
  );
}
