/** Complete the captured switch only after explicit resolution and while the same account scope is current. */
export async function resolveWorkspaceSwitch(
  request: { save(): Promise<boolean>; discard(): boolean; switchTo(): void },
  choice: "save" | "discard" | "stay",
  isCurrent: () => boolean,
): Promise<boolean> {
  if (choice === "stay" || !isCurrent()) return false;
  const resolved = choice === "save" ? await request.save() : request.discard();
  if (!resolved || !isCurrent()) return false;
  request.switchTo();
  return true;
}
