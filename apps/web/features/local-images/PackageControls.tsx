"use client";
import { useTranslations } from "use-intl/react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { sets, type ImportMessage } from "./catalog";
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
  const zip = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const [message, setMessage] = useState<
    ImportMessage | { type: "checking" }
  >();
  const [persisted, setPersisted] = useState<boolean>();
  const { owner, packages, refresh } = library;
  const busy =
    message?.type === "checking" ||
    message?.type === "ready" ||
    message?.type === "progress";
  useEffect(
    () => () => {
      worker.current?.terminate();
    },
    [],
  );
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setMessage(undefined);
  }
  function select(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    stop();
    setMessage({ type: "checking" });
    try {
      const job = new Worker(new URL("./import.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = job;
      job.onmessage = ({ data }: { data: ImportMessage }) => {
        if (worker.current !== job) return;
        if (data.type === "complete" || data.type === "failed") stop();
        if (data.type === "complete") refresh();
        setMessage(data);
      };
      job.onerror = () => {
        if (worker.current === job) {
          stop();
          setMessage({ type: "failed", reason: "workerError" });
        }
      };
      job.postMessage({ files, owner });
    } catch {
      stop();
      setMessage({ type: "failed", reason: "workerError" });
    }
  }
  const current =
    message?.type === "ready"
      ? sets.find((x) => x.id === message.id)
      : undefined;
  return (
    <div className="localImagePackages">
      <strong>{t("onDevice")}</strong>
      <span className="meta">{t("localOnly")}</span>
      {library.failed && <span role="alert">{t("storageError")}</span>}
      {packages.map((pack) => {
        const set = sets.find((x) => x.id === pack.id)!;
        return (
          <div key={pack.id}>
            <span>
              {set.name} ·{" "}
              {t("inventory", {
                count: pack.count,
                mb: Math.ceil(pack.bytes / 1024 ** 2),
              })}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (!window.confirm(t("confirmRemove", { name: set.name })))
                  return;
                try {
                  await replacePackage(owner, set.id);
                  setMessage(undefined);
                  refresh();
                } catch {
                  setMessage({ type: "failed", reason: "storageError" });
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
        <div>
          <button type="button" onClick={() => zip.current?.click()}>
            {t("zip")}
          </button>
          <button type="button" onClick={() => folder.current?.click()}>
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
            <button
              type="button"
              onClick={() => {
                setMessage({ type: "progress", done: 0, total: message.total });
                worker.current?.postMessage("start");
              }}
            >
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
          !(message.type === "progress" && message.done === message.total) && (
            <button type="button" onClick={stop}>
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
  );
}
