import type { CardEffectFamilyInput } from "./family-runtime";

/** Restricted installation and install-bundle effects, not run transitions. */
export function executeCardInstallationEffect(
  input: CardEffectFamilyInput,
): boolean {
  const { context, effect, publicPayload, runtime } = input;
  const { assertPublicVisibility, mergePublicPayload } = runtime;
  switch (effect.kind) {
    case "install_corp_root_from_faceup_archives": {
      if (
        effect.installPayment !== "normal" ||
        effect.optionalRez !== "normal" ||
        effect.allowedTypes.join(",") !== "asset,upgrade" ||
        effect.visibility !== "private_to_side" ||
        !context.installCorpRootFromFaceupArchives
      )
        throw new Error(
          "ARCHIVES_INSTALL_EFFECT: Der normale Installationsvertrag fehlt.",
        );
      const result = context.installCorpRootFromFaceupArchives();
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    case "start_runner_hardware_install_bundle": {
      assertPublicVisibility(effect.kind, effect.visibility);
      if (!context.startRunnerHardwareInstallBundle)
        throw Error("RUNNER_HARDWARE_INSTALL_BUNDLE_CONTEXT_MISSING");
      context.startRunnerHardwareInstallBundle(
        effect.limit,
        effect.singleInstallDiscount,
      );
      return true;
    }
    case "start_runner_program_install_action_bundle": {
      assertPublicVisibility(
        "start_runner_program_install_action_bundle",
        effect.visibility,
      );
      if (
        !(
          (effect.actionCount === 5 && effect.temporaryCredit === 1) ||
          (effect.actionCount === 3 && effect.temporaryCredit === 0)
        ) ||
        effect.allowedActionKind !== "install_program" ||
        effect.mayStopEarly !== true
      )
        throw new Error(
          "start_runner_program_install_action_bundle requires a valid consecutive program-install profile.",
        );
      if (!context.startRunnerProgramInstallActionBundle)
        throw new Error(
          "start_runner_program_install_action_bundle requires a restricted-action context.",
        );
      const result = context.startRunnerProgramInstallActionBundle(
        effect.actionCount,
        effect.temporaryCredit,
      );
      mergePublicPayload(publicPayload, result.publicPayload);
      return true;
    }
    default:
      return false;
  }
}
