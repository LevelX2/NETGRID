"use client";
import { useTranslations } from "use-intl/react";
import {
  useId,
  useSyncExternalStore,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { sets } from "./catalog";
import { useLibrary } from "./LocalImages";
import { replacePackage } from "./storage";

export function PackageControls() {
  const library = useLibrary();
  return library ? <Controls key={library.owner} library={library} /> : null;
}
function Controls({
  library,
}: {
  library: NonNullable<ReturnType<typeof useLibrary>>;
}) {
  const t = useTranslations("Settings.cardImages");
  const formatHintId = useId();
  const zip = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  const { job } = library;
  const message = useSyncExternalStore(job.subscribe, job.snapshot);
  const [removeFailed, setRemoveFailed] = useState(false);
  const [persisted, setPersisted] = useState<boolean>();
  const { owner, packages, refresh } = library;
  const busy =
    message?.type === "checking" ||
    message?.type === "ready" ||
    message?.type === "progress";
  const [expanded, setExpanded] = useState(
    busy || library.failed || message?.type === "failed",
  );
  function select(event: ChangeEvent<HTMLInputElement>) {
    setRemoveFailed(false);
    job.select(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = "";
  }
  const current =
    message?.type === "ready"
      ? sets.find((x) => x.id === message.id)
      : undefined;
  return (
    <details
      className="localImagePackages"
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary>
        {t("onDevice")} <span>({packages.length})</span>
      </summary>
      <div className="packageBody">
        <span className="meta">{t("localOnly")}</span>
        {(library.failed || removeFailed) && (
          <span role="alert">{t("storageError")}</span>
        )}
        {packages.map((pack) => {
          const set = sets.find((x) => x.id === pack.id)!;
          return (
            <div className="packageRow" key={pack.id}>
              <span>
                {set.name} ·{" "}
                {t("inventory", {
                  count: pack.count,
                  mb: Math.ceil(pack.bytes / 1024 ** 2),
                })}
              </span>
              <button
                className="button dangerButton"
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!window.confirm(t("confirmRemove", { name: set.name })))
                    return;
                  try {
                    await replacePackage(owner, set.id);
                    setRemoveFailed(false);
                    job.cancel();
                    refresh();
                  } catch {
                    setRemoveFailed(true);
                  }
                }}
              >
                {t("remove")}
              </button>
            </div>
          );
        })}
        <input
          type="file"
          ref={zip}
          hidden
          accept=".zip,application/zip"
          onChange={select}
        />
        <input
          type="file"
          hidden
          multiple
          ref={folder}
          {...{ webkitdirectory: "" }}
          onChange={select}
        />
        {!busy && (
          <span className="meta" id={formatHintId}>
            {t("packFormat")} {t("mobileImport")}
          </span>
        )}
        {!busy && (
          <div className="packageActions">
            <button
              className="button"
              type="button"
              aria-describedby={formatHintId}
              onClick={() => zip.current?.click()}
            >
              {t("zip")}
            </button>
            <button
              className="button"
              type="button"
              aria-describedby={formatHintId}
              onClick={() => folder.current?.click()}
            >
              {t("folder")}
            </button>
          </div>
        )}
        <div aria-live="polite">
          {message?.type === "checking" && t("checking")}
          {message?.type === "ready" && current && (
            <>
              <span>
                {t("ready", { name: current.name, count: message.total })}
              </span>
              <button className="button" type="button" onClick={job.start}>
                {packages.some((x) => x.id === current.id)
                  ? t("replace")
                  : t("install")}
              </button>
            </>
          )}
          {message?.type === "progress" && (
            <>
              <progress max={message.total} value={message.done} />
              {message.done === message.total
                ? t("saving")
                : t("progress", { done: message.done, total: message.total })}
            </>
          )}
          {busy &&
            !(
              message.type === "progress" && message.done === message.total
            ) && (
              <button className="button" type="button" onClick={job.cancel}>
                {t("cancel")}
              </button>
            )}
          {message?.type === "complete" && t("complete")}
          {message?.type === "failed" && (
            <span role="alert">{t(message.reason)}</span>
          )}
        </div>
        {packages.length > 0 &&
          typeof navigator.storage?.persist === "function" &&
          (persisted === undefined ? (
            <button
              className="button"
              type="button"
              onClick={() =>
                void navigator.storage
                  .persist()
                  .then(setPersisted, () => setPersisted(false))
              }
            >
              {t("persist")}
            </button>
          ) : (
            <span className="meta">
              {persisted ? t("protected") : t("notProtected")}
            </span>
          ))}
      </div>
    </details>
  );
}
