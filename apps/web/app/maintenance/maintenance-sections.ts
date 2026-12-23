export type MaintenanceCapabilities = {
  mode?: string;
  betaAdmissionEnabled?: boolean;
  webUpdatesEnabled?: boolean;
  publicOverviewEnabled?: boolean;
  invitationMailEnabled?: boolean;
};

export function enabledMaintenanceSections(
  session: { internet?: boolean; accountAdmin?: boolean },
  capabilities?: MaintenanceCapabilities,
) {
  const local = session.internet !== true;
  const internetAdmin = !local && session.accountAdmin === true;
  const beta = internetAdmin && capabilities?.betaAdmissionEnabled === true;
  return {
    status: true,
    capacity: beta,
    controls: beta,
    legal: beta,
    announcements: local ? capabilities?.publicOverviewEnabled === true : beta,
    accounts: true,
    invitations:
      session.accountAdmin === true &&
      (!local || capabilities?.mode === "invite_only"),
    updates: internetAdmin && capabilities?.webUpdatesEnabled === true,
    "card-images": local,
  } as const;
}

export type MaintenanceSection = keyof ReturnType<
  typeof enabledMaintenanceSections
>;

export function maintenanceSectionForPath(
  path: string,
): MaintenanceSection | undefined {
  const section = path.replace(/\/$/, "").split("/")[2];
  switch (section) {
    case undefined:
    case "status":
    case "ai-traces":
      return "status";
    case "capacity":
    case "controls":
    case "legal":
    case "announcements":
    case "accounts":
    case "invitations":
    case "updates":
    case "card-images":
      return section;
    default:
      return undefined;
  }
}
