import { parentPort } from "node:worker_threads";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Keep the common activation module and its verified hashes off the scheduler's
// event loop. The caller serializes publications and checks the source revision.
parentPort.on("message", async ({ root, validator }) => {
  try {
    const { activateCardImageManifests } = await import(
      pathToFileURL(
        path.join(validator, "scripts/activate-card-image-manifests.mjs"),
      ).href
    );
    let validation;
    const started = performance.now();
    await activateCardImageManifests({
      root,
      onValidation: (report) => {
        validation = report;
      },
    });
    parentPort.postMessage({
      duration: Math.round(performance.now() - started),
      validation,
    });
  } catch (error) {
    parentPort.postMessage({
      error: {
        message: error.message,
        code: error.code,
        file: error.file,
        stack: error.stack,
      },
    });
  }
});
