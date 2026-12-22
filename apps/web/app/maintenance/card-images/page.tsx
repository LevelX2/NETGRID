"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "use-intl/react";
import type { CSSProperties } from "react";
import {
  CheckCircle2,
  Download,
  FileUp,
  Images,
  LoaderCircle,
  Package,
  Play,
  RefreshCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useMaintenanceSession } from "../../maintenance-auth-ui";
import {
  cardImageJobIsTerminal,
  cardImageJobProgressPercent,
  cardImagePackTransport,
  importReportFromJob,
  mappingInboxEntries,
  packInboxEntries,
  type CardImageCollectionInventory,
  type CardImageConflictMode,
  type CardImageInboxInventory,
  type CardImageMaintenanceJob,
  type CardImagePackTransport,
  type CardImageProfileId,
} from "../../card-image-maintenance";

export default function CardImageMaintenancePage() {
  const t = useTranslations("Maintenance.cardImages");
  const tabs = ["packages", "mapping", "build"] as const;
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>("packages");
  const auth = useMaintenanceSession();
  const [inventory, setInventory] =
    useState<CardImageCollectionInventory | null>(null);
  const [inbox, setInbox] = useState<CardImageInboxInventory | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingMapping, setUploadingMapping] = useState(false);
  const [packUploadProgress, setPackUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [uploadingPackArchive, setUploadingPackArchive] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [job, setJob] = useState<CardImageMaintenanceJob | null>(null);
  const [mapping, setMapping] = useState("");
  const [sourceMode, setSourceMode] = useState<"local" | "https">("local");
  const [conflictMode, setConflictMode] =
    useState<CardImageConflictMode>("fail");
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [pack, setPack] = useState("");
  const [packConflictMode, setPackConflictMode] =
    useState<CardImageConflictMode>("fail");
  const [buildProfile, setBuildProfile] = useState<CardImageProfileId>("");
  const [replaceBuild, setReplaceBuild] = useState(false);
  const [buildFormat, setBuildFormat] =
    useState<CardImagePackTransport>("directory");
  const mappings = useMemo(() => mappingInboxEntries(inbox), [inbox]);
  const packs = useMemo(() => packInboxEntries(inbox), [inbox]);
  const selectedPack = useMemo(
    () => packs.find((entry) => entry.relativePath === pack),
    [pack, packs],
  );
  const selectedPackTransport = selectedPack
    ? cardImagePackTransport(selectedPack)
    : "directory";
  const activeJob = Boolean(job && !cardImageJobIsTerminal(job));
  const importReport = importReportFromJob(job);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const [inventoryResponse, inboxResponse] = await Promise.all([
        auth.request("/api/storage/maintenance/card-images/inventory", {
          cache: "no-store",
        }),
        auth.request("/api/storage/maintenance/card-images/inbox", {
          cache: "no-store",
        }),
      ]);
      const inventoryPayload =
        await responsePayload<CardImageCollectionInventory>(
          inventoryResponse,
          "Bildbestand konnte nicht geladen werden.",
        );
      const inboxPayload = await responsePayload<CardImageInboxInventory>(
        inboxResponse,
        "Bild-Inbox konnte nicht geladen werden.",
      );
      setInventory(inventoryPayload);
      setBuildProfile((previous) =>
        inventoryPayload.sets.some((set) => set.profileId === previous)
          ? previous
          : (inventoryPayload.sets[0]?.profileId ?? ""),
      );
      setInbox(inboxPayload);
      setMapping((current) =>
        current &&
        inboxPayload.entries.some(
          (entry) =>
            entry.relativePath === current && entry.usage === "mapping",
        )
          ? current
          : (mappingInboxEntries(inboxPayload)[0]?.relativePath ?? ""),
      );
      setPack((current) =>
        current &&
        inboxPayload.entries.some(
          (entry) =>
            entry.relativePath === current &&
            (entry.usage === "pack" || entry.usage === "pack-archive"),
        )
          ? current
          : (packInboxEntries(inboxPayload)[0]?.relativePath ?? ""),
      );
    } catch (loadError) {
      setError(errorMessage(loadError, t("m001")));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auth.status === "authenticated") void refresh();
  }, [auth.status]);

  useEffect(() => {
    if (!job || cardImageJobIsTerminal(job)) return;
    let closed = false;
    const timer = window.setInterval(() => {
      void auth
        .request(
          `/api/storage/maintenance/card-images/jobs/${encodeURIComponent(job.jobId)}`,
          { cache: "no-store" },
        )
        .then((response) =>
          responsePayload<{ job: CardImageMaintenanceJob }>(
            response,
            "Jobstatus konnte nicht geladen werden.",
          ),
        )
        .then(({ job: nextJob }) => {
          if (closed) return;
          setJob(nextJob);
          if (nextJob.status === "succeeded") {
            setNotice(t("m002"));
            void refresh();
          }
          if (nextJob.status === "failed") setError(t("m003"));
        })
        .catch((pollError) => {
          if (!closed) setError(errorMessage(pollError, t("m004")));
        });
    }, 750);
    return () => {
      closed = true;
      window.clearInterval(timer);
    };
  }, [job?.jobId, job?.status]);

  const startJob = async (path: string, body: Record<string, unknown>) => {
    setError("");
    setNotice("");
    const response = await auth.request(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await responsePayload<{ job: CardImageMaintenanceJob }>(
      response,
      "Kartenbildjob konnte nicht gestartet werden.",
    );
    setJob(payload.job);
  };

  const mappingBody = () => ({
    sourceMode,
    mapping,
    onExisting: conflictMode,
    rightsConfirmed,
  });

  const downloadTemplate = async (profile: CardImageProfileId | "all") => {
    setError("");
    try {
      const response = await auth.request(
        `/api/storage/maintenance/card-images/template?profile=${profile}`,
      );
      if (!response.ok)
        throw new Error(
          await responseError(response, "Vorlage konnte nicht geladen werden."),
        );
      const blob = await response.blob();
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `netgrid-card-images-${profile}.csv`;
      link.click();
      URL.revokeObjectURL(href);
    } catch (downloadError) {
      setError(errorMessage(downloadError, t("m005")));
    }
  };

  const uploadMapping = async (file: File) => {
    setUploadingMapping(true);
    setError("");
    setNotice("");
    try {
      const response = await auth.request(
        "/api/storage/maintenance/card-images/inbox/mappings",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            content: await file.text(),
          }),
        },
      );
      const uploaded = await responsePayload<{ relativePath: string }>(
        response,
        "Zuordnungsdatei konnte nicht bereitgestellt werden.",
      );
      await refresh();
      setMapping(uploaded.relativePath);
      setNotice(t("uploadedToInbox", { path: uploaded.relativePath }));
    } catch (uploadError) {
      setError(errorMessage(uploadError, t("m006")));
    } finally {
      setUploadingMapping(false);
    }
  };

  const uploadPackDirectory = async (selectedFiles: FileList) => {
    const files = [...selectedFiles];
    setError("");
    setNotice("");
    try {
      if (!files.length)
        throw new Error("Der ausgewählte Paketordner ist leer.");
      const paths = files.map((file) => file.webkitRelativePath);
      const rootName = paths[0]?.split("/")[0];
      if (
        !rootName ||
        paths.some(
          (relativePath) =>
            !relativePath.startsWith(`${rootName}/`) ||
            relativePath.split("/").length < 2,
        )
      )
        throw new Error(
          "Der Browser hat keinen vollständigen Paketordner bereitgestellt.",
        );
      const packageFiles = files.map((file, index) => ({
        file,
        relativePath: paths[index]!.slice(rootName.length + 1),
      }));
      const invalidFile = packageFiles.find(
        ({ relativePath }) => !isUploadablePackFile(relativePath),
      );
      if (invalidFile)
        throw new Error(
          `Der Paketordner enthält die unzulässige Datei ${invalidFile.relativePath}.`,
        );
      if (
        !packageFiles.some(
          ({ relativePath }) => relativePath === "netgrid-card-image-pack.json",
        ) ||
        !packageFiles.some(({ relativePath }) => relativePath === "mapping.csv")
      )
        throw new Error(
          "Der gewählte Ordner enthält kein vollständiges IMG07-Paket.",
        );
      const safeRootName =
        rootName
          .normalize("NFKD")
          .replace(/[^a-zA-Z0-9._-]+/g, "-")
          .replace(/^-+|-+$/g, "") || "bildpaket";
      const uploadName = `upload-${Date.now()}-${safeRootName}`.slice(0, 128);
      packageFiles.sort((left, right) =>
        left.relativePath === "netgrid-card-image-pack.json"
          ? 1
          : right.relativePath === "netgrid-card-image-pack.json"
            ? -1
            : left.relativePath.localeCompare(right.relativePath),
      );
      setPackUploadProgress({ completed: 0, total: packageFiles.length });
      let uploadedPackage = "";
      for (const [index, { file, relativePath }] of packageFiles.entries()) {
        const response = await auth.request(
          `/api/storage/maintenance/card-images/inbox/package-files?package=${encodeURIComponent(uploadName)}&path=${encodeURIComponent(relativePath)}`,
          {
            method: "POST",
            headers: { "content-type": "application/octet-stream" },
            body: file,
          },
        );
        const uploaded = await responsePayload<{
          package: string;
          file: string;
        }>(
          response,
          `Paketdatei ${relativePath} konnte nicht bereitgestellt werden.`,
        );
        uploadedPackage = uploaded.package;
        setPackUploadProgress({
          completed: index + 1,
          total: packageFiles.length,
        });
      }
      await refresh();
      setPack(uploadedPackage);
      setNotice(t("uploadedToInbox", { path: uploadedPackage }));
    } catch (uploadError) {
      setError(errorMessage(uploadError, t("m007")));
    } finally {
      setPackUploadProgress(null);
    }
  };

  const uploadPackArchive = async (file: File) => {
    setUploadingPackArchive(true);
    setError("");
    setNotice("");
    try {
      if (!file.name.toLowerCase().endsWith(".zip"))
        throw new Error("Bitte wähle ein ZIP-Bildpaket aus.");
      const safeBase =
        file.name
          .slice(0, -4)
          .normalize("NFKD")
          .replace(/[^a-zA-Z0-9._-]+/g, "-")
          .replace(/^-+|-+$/g, "") || "bildpaket";
      const fileName = `upload-${Date.now()}-${safeBase.slice(0, 90)}.zip`;
      const response = await auth.request(
        `/api/storage/maintenance/card-images/inbox/package-archives?fileName=${encodeURIComponent(fileName)}`,
        {
          method: "POST",
          headers: { "content-type": "application/zip" },
          body: file,
        },
      );
      const uploaded = await responsePayload<{ relativePath: string }>(
        response,
        "ZIP-Bildpaket konnte nicht bereitgestellt werden.",
      );
      await refresh();
      setPack(uploaded.relativePath);
      setNotice(t("uploadedToInbox", { path: uploaded.relativePath }));
    } catch (uploadError) {
      setError(errorMessage(uploadError, t("m008")));
    } finally {
      setUploadingPackArchive(false);
    }
  };

  return (
    <main style={pageShell} className="maintenanceCardImages">
      <div style={page}>
        <header style={header}>
          <div style={headerTitle}>
            <Images size={26} aria-hidden="true" />
            <div>
              <h1 style={h1}>{t("m009")}</h1>
              <p style={subtle}>{t("m010")}</p>
            </div>
          </div>
          <div>
            <button
              type="button"
              style={button}
              onClick={() => void refresh()}
              disabled={loading}
            >
              {loading ? <LoaderCircle size={16} /> : <RefreshCcw size={16} />}
              {loading ? t("m012") : t("m013")}
            </button>
          </div>
        </header>

        {error ? (
          <p role="alert" style={errorBox}>
            {error}
          </p>
        ) : null}
        {notice ? <p style={successBox}>{notice}</p> : null}

        <details className="maintenanceImageInventory">
          <summary>
            {t("m015")}
            {inventory
              ? ` · ${t("workflow.setCount", { count: inventory.sets.length })}`
              : ""}
          </summary>
          <div style={metricGrid}>
            {(inventory?.sets ?? []).map((set) => (
              <article key={set.profileId} style={metric}>
                <span style={metricLabel}>{set.displayName}</span>
                <strong style={metricValue}>
                  {set.bound} / {set.total}
                </strong>
                <span style={subtle}>
                  {set.missing} {t("m016")}
                </span>
              </article>
            ))}
            {!inventory && loading ? <p>{t("m017")}</p> : null}
            {inventory?.sets.length === 0 && (
              <p style={subtle}>{t("workflow.emptyInventory")}</p>
            )}
          </div>
        </details>

        <div
          role="tablist"
          aria-label={t("tasksLabel")}
          className="maintenanceImageTabs"
          style={buttonRow}
        >
          {tabs.map((tab, index) => (
            <button
              key={tab}
              id={`images-tab-${tab}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              aria-controls={`images-panel-${tab}`}
              tabIndex={activeTab === tab ? 0 : -1}
              style={activeTab === tab ? primaryButton : button}
              onClick={() => setActiveTab(tab)}
              onKeyDown={(event) => {
                const next =
                  event.key === "ArrowRight"
                    ? (index + 1) % tabs.length
                    : event.key === "ArrowLeft"
                      ? (index + tabs.length - 1) % tabs.length
                      : event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? tabs.length - 1
                          : undefined;
                if (next === undefined) return;
                event.preventDefault();
                setActiveTab(tabs[next]!);
                event.currentTarget.parentElement
                  ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  [next]?.focus();
              }}
            >
              {t(`tabs.${tab}`)}
            </button>
          ))}
        </div>
        {uploadingMapping || uploadingPackArchive || packUploadProgress ? (
          <p role="status" style={infoBox}>
            {packUploadProgress
              ? t("folderProgress", packUploadProgress)
              : uploadingPackArchive
                ? t("m037")
                : t("m020")}
          </p>
        ) : null}

        <section
          role="tabpanel"
          id="images-panel-mapping"
          className="maintenanceImageTask"
          aria-labelledby="images-tab-mapping"
          hidden={activeTab !== "mapping"}
          style={{
            ...panel,
            display: activeTab === "mapping" ? "grid" : "none",
          }}
        >
          <div style={panelHeader}>
            <div>
              <h2 style={h2}>{t("m018")}</h2>
              <p style={subtle}>{t("mappingHelp")}</p>
              <p style={subtle}>{t("m019")}</p>
            </div>
            <div style={buttonRow}>
              <label style={button} className="maintenanceImageFile">
                <FileUp size={15} />
                {uploadingMapping ? t("m020") : t("m021")}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="maintenanceImageFileInput"
                  disabled={uploadingMapping || activeJob}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadMapping(file);
                  }}
                />
              </label>
              {[
                { profileId: "all", displayName: t("m022") },
                ...(inventory?.sets ?? []),
              ].map(({ profileId: profile, displayName }) => (
                <button
                  key={profile}
                  type="button"
                  style={button}
                  onClick={() => void downloadTemplate(profile)}
                >
                  <Download size={15} />
                  {displayName}
                </button>
              ))}
            </div>
          </div>
          <div style={formGrid}>
            <Field label={t("m023")}>
              <select
                style={input}
                value={mapping}
                onChange={(event) => setMapping(event.target.value)}
              >
                <option value="">{t("m024")}</option>
                {mappings.map((entry) => (
                  <option key={entry.relativePath} value={entry.relativePath}>
                    {entry.relativePath}
                  </option>
                ))}
              </select>
              {!mappings.length ? (
                <span style={subtle}>{t("m025")}</span>
              ) : null}
            </Field>
            <Field label={t("m026")}>
              <select
                style={input}
                value={sourceMode}
                onChange={(event) =>
                  setSourceMode(
                    event.target.value === "https" ? "https" : "local",
                  )
                }
              >
                <option value="local">{t("m027")}</option>
                <option value="https">{t("m028")}</option>
              </select>
            </Field>
            <ConflictField value={conflictMode} onChange={setConflictMode} />
          </div>
          {mapping && <ImagePath value={mapping} />}
          {sourceMode === "https" ? (
            <label style={checkField}>
              <input
                type="checkbox"
                checked={rightsConfirmed}
                onChange={(event) => setRightsConfirmed(event.target.checked)}
              />
              {t("m029")}
            </label>
          ) : null}
          <div className="maintenanceImageActions">
            <div>
              <p style={subtle}>{t("workflow.previewExplanation")}</p>
              <button
                type="button"
                style={primaryButton}
                disabled={
                  !mapping ||
                  activeJob ||
                  (sourceMode === "https" && !rightsConfirmed)
                }
                onClick={() =>
                  void startJob(
                    "/api/storage/maintenance/card-images/imports/preview",
                    mappingBody(),
                  ).catch((jobError) =>
                    setError(errorMessage(jobError, t("m030"))),
                  )
                }
              >
                <Play size={16} /> {t("m031")}
              </button>
            </div>
            <div>
              <p style={subtle}>{t("workflow.applyExplanation")}</p>
              <button
                type="button"
                style={button}
                disabled={
                  !mapping ||
                  activeJob ||
                  (sourceMode === "https" && !rightsConfirmed)
                }
                onClick={() =>
                  void startJob(
                    "/api/storage/maintenance/card-images/imports/apply",
                    mappingBody(),
                  ).catch((jobError) =>
                    setError(errorMessage(jobError, t("m032"))),
                  )
                }
              >
                <ShieldCheck size={16} /> {t("m033")}
              </button>
            </div>
          </div>
        </section>

        <section
          role="tabpanel"
          id="images-panel-packages"
          className="maintenanceImageTask"
          aria-labelledby="images-tab-packages"
          hidden={activeTab !== "packages"}
          style={{
            ...panel,
            display: activeTab === "packages" ? "grid" : "none",
          }}
        >
          <div style={panelHeader}>
            <div>
              <h2 style={h2}>{t("m034")}</h2>
              <p style={subtle}>{t("packageHelp")}</p>
              <p style={subtle}>{t("m035")}</p>
            </div>
            <div style={buttonRow}>
              <label style={button} className="maintenanceImageFile">
                <FileUp size={15} />
                {packUploadProgress
                  ? t("folderProgress", {
                      completed: packUploadProgress.completed,
                      total: packUploadProgress.total,
                    })
                  : t("m036")}
                <input
                  type="file"
                  multiple
                  className="maintenanceImageFileInput"
                  disabled={
                    Boolean(packUploadProgress) ||
                    uploadingPackArchive ||
                    activeJob
                  }
                  {...({ webkitdirectory: "", directory: "" } as Record<
                    string,
                    string
                  >)}
                  onChange={(event) => {
                    const files = event.target.files;
                    event.target.value = "";
                    if (files) void uploadPackDirectory(files);
                  }}
                />
              </label>
              <label style={button} className="maintenanceImageFile">
                <FileUp size={15} />
                {uploadingPackArchive ? t("m037") : t("m038")}
                <input
                  type="file"
                  accept=".zip,application/zip"
                  className="maintenanceImageFileInput"
                  disabled={
                    Boolean(packUploadProgress) ||
                    uploadingPackArchive ||
                    activeJob
                  }
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadPackArchive(file);
                  }}
                />
              </label>
            </div>
          </div>
          <Field label={t("m039")}>
            <select
              style={input}
              value={pack}
              onChange={(event) => setPack(event.target.value)}
            >
              <option value="">{t("m040")}</option>
              {packs.map((entry) => (
                <option key={entry.relativePath} value={entry.relativePath}>
                  {cardImagePackTransport(entry) === "zip"
                    ? t("m041")
                    : t("m042")}
                  {" · "}
                  {entry.relativePath}
                </option>
              ))}
            </select>
            {!packs.length ? <span style={subtle}>{t("m043")}</span> : null}
          </Field>
          {pack && <ImagePath value={pack} />}
          <ConflictField
            value={packConflictMode}
            onChange={setPackConflictMode}
          />
          <div className="maintenanceImageActions">
            <div>
              <p style={subtle}>{t("workflow.previewExplanation")}</p>
              <button
                type="button"
                style={primaryButton}
                disabled={!pack || activeJob}
                title={!pack ? t("m044") : undefined}
                onClick={() =>
                  void startJob(
                    "/api/storage/maintenance/card-images/packs/preview",
                    {
                      pack,
                      packTransport: selectedPackTransport,
                      onExisting: packConflictMode,
                    },
                  ).catch((jobError) =>
                    setError(errorMessage(jobError, t("m045"))),
                  )
                }
              >
                <Package size={16} /> {t("m046")}
              </button>
            </div>
            <div>
              <p style={subtle}>{t("workflow.applyExplanation")}</p>
              <button
                type="button"
                style={button}
                disabled={!pack || activeJob}
                title={!pack ? t("m044") : undefined}
                onClick={() =>
                  void startJob(
                    "/api/storage/maintenance/card-images/packs/import",
                    {
                      pack,
                      packTransport: selectedPackTransport,
                      onExisting: packConflictMode,
                    },
                  ).catch((jobError) =>
                    setError(errorMessage(jobError, t("m047"))),
                  )
                }
              >
                <ShieldCheck size={16} /> {t("m048")}
              </button>
            </div>
          </div>
        </section>

        <section
          role="tabpanel"
          id="images-panel-build"
          className="maintenanceImageTask"
          aria-labelledby="images-tab-build"
          hidden={activeTab !== "build"}
          style={{ ...panel, display: activeTab === "build" ? "grid" : "none" }}
        >
          <div>
            <h2 style={h2}>{t("m049")}</h2>
            <p style={subtle}>{t("buildHelp")}</p>
          </div>
          {!inventory?.sets.length && !loading && (
            <p style={subtle}>{t("workflow.emptyInventory")}</p>
          )}
          {!mappings.length && !loading && <p style={subtle}>{t("m025")}</p>}
          <div style={formGrid}>
            <Field label={t("m051")}>
              <select
                style={input}
                value={buildProfile}
                onChange={(event) =>
                  setBuildProfile(event.target.value as CardImageProfileId)
                }
              >
                {inventory?.sets.map(({ profileId, displayName }) => (
                  <option key={profileId} value={profileId}>
                    {displayName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("m055")}>
              <select
                style={input}
                value={mapping}
                onChange={(event) => setMapping(event.target.value)}
              >
                <option value="">{t("m024")}</option>
                {mappings.map((entry) => (
                  <option key={entry.relativePath} value={entry.relativePath}>
                    {entry.relativePath}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("m056")}>
              <select
                style={input}
                value={buildFormat}
                onChange={(event) =>
                  setBuildFormat(
                    event.target.value === "zip" ? "zip" : "directory",
                  )
                }
              >
                <option value="directory">{t("m057")}</option>
                <option value="zip">{t("m058")}</option>
              </select>
            </Field>
          </div>
          {mapping && <ImagePath value={mapping} />}
          <p style={subtle}>{t("workflow.buildOutput")}</p>
          <label style={checkField}>
            <input
              type="checkbox"
              checked={replaceBuild}
              onChange={(event) => setReplaceBuild(event.target.checked)}
            />
            {t("m059")}
          </label>
          <button
            type="button"
            style={primaryButton}
            disabled={!mapping || !buildProfile || activeJob}
            onClick={() =>
              void startJob(
                "/api/storage/maintenance/card-images/packs/build",
                {
                  mapping,
                  profileId: buildProfile,
                  replace: replaceBuild,
                  outputFormat: buildFormat,
                },
              ).catch((jobError) => setError(errorMessage(jobError, t("m060"))))
            }
          >
            <Package size={16} /> {t("m061")}
          </button>
        </section>

        {job || importReport ? (
          <div className="maintenanceImageResults">
            {job ? <JobPanel job={job} /> : null}
            {importReport ? <ImportReportPanel report={importReport} /> : null}
          </div>
        ) : null}
      </div>
    </main>
  );
}

function ImagePath({ value }: { value: string }) {
  const t = useTranslations("Maintenance.cardImages");
  return (
    <details className="maintenanceImagePath">
      <summary>{t("workflow.pathDetails")}</summary>
      <code>{value}</code>
    </details>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label style={field}>
      {label}
      {children}
    </label>
  );
}

function isUploadablePackFile(relativePath: string): boolean {
  return (
    relativePath === "netgrid-card-image-pack.json" ||
    relativePath === "mapping.csv" ||
    /^images\/[a-z0-9][a-z0-9_-]{0,191}\.(?:png|jpe?g|webp)$/i.test(
      relativePath,
    )
  );
}

function ConflictField({
  value,
  onChange,
}: {
  value: CardImageConflictMode;
  onChange: (value: CardImageConflictMode) => void;
}) {
  const t = useTranslations("Maintenance.cardImages");
  return (
    <Field label={t("m062")}>
      <select
        style={input}
        value={value}
        onChange={(event) =>
          onChange(event.target.value as CardImageConflictMode)
        }
      >
        <option value="fail">{t("m063")}</option>
        <option value="skip">{t("m064")}</option>
        <option value="replace">{t("m065")}</option>
      </select>
    </Field>
  );
}

function JobPanel({ job }: { job: CardImageMaintenanceJob }) {
  const t = useTranslations("Maintenance.cardImages");
  const percent = cardImageJobProgressPercent(job);
  const terminal = cardImageJobIsTerminal(job);
  const jobLabels = {
    mapping_preview: t("jobMappingPreview"),
    mapping_import: t("jobMappingImport"),
    pack_preview: t("jobPackPreview"),
    pack_import: t("jobPackImport"),
    pack_build: t("jobPackBuild"),
  };
  const statusLabels = {
    queued: t("statusQueued"),
    running: t("statusRunning"),
    succeeded: t("statusSucceeded"),
    failed: t("statusFailed"),
  };
  const phaseLabels = {
    preparing: t("phasePreparing"),
    storing: t("phaseStoring"),
    validating: t("phaseValidating"),
    building: t("phaseBuilding"),
    importing: t("phaseImporting"),
    archiving: t("phaseArchiving"),
    extracting: t("phaseExtracting"),
  };
  return (
    <section style={panel} aria-live="polite">
      <div style={panelHeader}>
        <div style={headerTitle}>
          {job.status === "failed" ? (
            <XCircle size={20} color="var(--danger)" />
          ) : job.status === "succeeded" ? (
            <CheckCircle2 size={20} color="var(--ok)" />
          ) : (
            <LoaderCircle size={20} />
          )}
          <div>
            <h2 style={h2}>{t("m066")}</h2>
            <p style={subtle}>
              {jobLabels[job.kind]} · {statusLabels[job.status]}
            </p>
          </div>
        </div>
        <ImagePath value={job.jobId} />
      </div>
      <div style={progressTrack}>
        <div style={{ ...progressFill, width: `${percent}%` }} />
      </div>
      <p style={subtle}>
        {phaseLabels[job.progress.phase]} · {job.progress.completed} /{" "}
        {job.progress.total || "?"}
        {job.progress.printingId ? ` · ${job.progress.printingId}` : ""}
      </p>
      {job.progress.relativePath && (
        <ImagePath value={job.progress.relativePath} />
      )}
      {job.error ? <p style={errorBox}>{t("m003")}</p> : null}
      {terminal &&
      job.report?.schemaVersion ===
        "netgrid-card-image-pack-maintenance-report-v1" ? (
        <p style={successBox}>
          {t("m067")}
          {job.report.packId} (
          {job.report.transport === "zip" ? "ZIP" : t("m057")}):{" "}
          {job.report.operation === "preview"
            ? t("operationPreview")
            : job.report.operation === "import"
              ? t("operationImport")
              : t("operationBuild")}{" "}
          {t("m068")}
          {job.report.cardCount} {t("m069")}
        </p>
      ) : null}
    </section>
  );
}

function ImportReportPanel({
  report,
}: {
  report: NonNullable<ReturnType<typeof importReportFromJob>>;
}) {
  const t = useTranslations("Maintenance.cardImages");
  return (
    <section style={panel}>
      <div>
        <h2 style={h2}>{report.dryRun ? t("m070") : t("m071")}</h2>
        <p style={subtle}>
          {report.selectedRows} {t("m072")}
          {report.summary.bound} {t("m073")} {report.summary.replaced}{" "}
          {t("m074")}
          {report.summary.skipped} {t("m075")}
          {report.summary.unchanged} {t("m076")}
        </p>
      </div>
      <div
        style={tableWrap}
        className="maintenanceImageReportTable"
        role="region"
        aria-label={t("workflow.reportRows")}
        tabIndex={0}
      >
        <table style={table}>
          <thead>
            <tr>
              <th style={th}>{t("m077")}</th>
              <th style={th}>{t("m078")}</th>
              <th style={th}>{t("m079")}</th>
              <th style={th}>{t("m080")}</th>
            </tr>
          </thead>
          <tbody>
            {report.results.map((result) => (
              <tr key={result.printingId}>
                <td style={td}>
                  <code>{result.printingId}</code>
                </td>
                <td style={td}>
                  <code>{result.sourceFileName}</code>
                </td>
                <td style={td}>{t(`workflow.result.${result.status}`)}</td>
                <td style={td}>
                  {imageFormatLabel(result.sourceMediaType)}{" "}
                  {result.sourceWidth}
                  {" × "}
                  {result.sourceHeight} → {imageFormatLabel(result.mediaType)}{" "}
                  {result.width}
                  {" × "}
                  {result.height}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function imageFormatLabel(
  mediaType: "image/png" | "image/jpeg" | "image/webp",
): string {
  if (mediaType === "image/png") return "PNG";
  if (mediaType === "image/jpeg") return "JPEG";
  return "WebP";
}

async function responsePayload<T>(
  response: Response,
  fallback: string,
): Promise<T> {
  const payload = (await response.json()) as T & {
    error?: { message?: string };
  };
  if (!response.ok) throw new Error(payload.error?.message ?? fallback);
  return payload;
}

async function responseError(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    await response.json();
    return fallback;
  } catch {
    return fallback;
  }
}

function errorMessage(_error: unknown, fallback: string): string {
  return fallback;
}

const pageShell: CSSProperties = { color: "var(--text)" };
const page: CSSProperties = { display: "grid", gap: "1rem", minWidth: 0 };
const header: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "1rem",
  alignItems: "center",
  flexWrap: "wrap",
};
const headerTitle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.75rem",
};
const h1: CSSProperties = { margin: 0, fontSize: "1.55rem" };
const h2: CSSProperties = { margin: 0, fontSize: "1rem", color: "var(--text)" };
const subtle: CSSProperties = {
  margin: 0,
  color: "var(--muted)",
  fontSize: "0.9rem",
};
const button: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.4rem",
  border: "1px solid var(--line)",
  background: "var(--panel)",
  color: "var(--text)",
  borderRadius: 6,
  padding: "0.5rem 0.7rem",
  cursor: "pointer",
};
const primaryButton: CSSProperties = {
  ...button,
  border: "1px solid var(--primary-border)",
  background: "var(--primary-bg)",
  color: "var(--primary-text)",
};
const linkButton: CSSProperties = { ...button, textDecoration: "none" };
const buttonRow: CSSProperties = {
  display: "flex",
  gap: "0.5rem",
  flexWrap: "wrap",
};
const panel: CSSProperties = {
  border: "1px solid var(--line)",
  borderRadius: 8,
  padding: "0.9rem",
  background: "var(--panel)",
  display: "grid",
  gap: "0.8rem",
};
const panelHeader: CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: "0.75rem",
  alignItems: "center",
  flexWrap: "wrap",
};
const metricGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 150px), 1fr))",
  gap: "0.75rem",
};
const metric: CSSProperties = {
  ...panel,
  gap: "0.25rem",
  minWidth: 0,
};
const metricLabel: CSSProperties = {
  color: "var(--muted)",
  fontSize: "0.82rem",
};
const metricValue: CSSProperties = {
  fontSize: "1.35rem",
  color: "var(--text)",
};
const formGrid: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 210px), 1fr))",
  gap: "0.65rem",
};
const field: CSSProperties = {
  display: "grid",
  gap: "0.3rem",
  color: "var(--muted)",
  fontSize: "0.83rem",
};
const checkField: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "0.5rem",
  fontSize: "0.88rem",
};
const input: CSSProperties = {
  minHeight: 36,
  border: "1px solid var(--line)",
  borderRadius: 6,
  padding: "0.35rem 0.45rem",
  background: "var(--panel)",
  color: "var(--text)",
};
const infoBox: CSSProperties = {
  margin: 0,
  border: "1px solid var(--line)",
  background: "var(--panel-soft)",
  color: "var(--primary-text)",
  borderRadius: 8,
  padding: "0.75rem",
};
const errorBox: CSSProperties = {
  margin: 0,
  border: "1px solid var(--danger)",
  background: "var(--status-danger-bg)",
  color: "var(--danger)",
  borderRadius: 8,
  padding: "0.75rem",
};
const successBox: CSSProperties = {
  margin: 0,
  border: "1px solid var(--ok)",
  background: "var(--status-ok-bg)",
  color: "var(--ok)",
  borderRadius: 8,
  padding: "0.75rem",
};
const progressTrack: CSSProperties = {
  height: 9,
  borderRadius: 999,
  overflow: "hidden",
  background: "var(--panel-soft)",
};
const progressFill: CSSProperties = {
  height: "100%",
  borderRadius: 999,
  background: "var(--primary-bg)",
  transition: "width 180ms ease",
};
const tableWrap: CSSProperties = { overflow: "auto", maxHeight: 460 };
const table: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: 480,
  tableLayout: "fixed",
};
const th: CSSProperties = {
  textAlign: "left",
  fontSize: "0.8rem",
  color: "var(--muted)",
  borderBottom: "1px solid var(--line)",
  padding: "0.45rem 0.5rem",
  position: "sticky",
  top: 0,
  background: "var(--panel)",
};
const td: CSSProperties = {
  borderBottom: "1px solid var(--line)",
  padding: "0.45rem 0.5rem",
  fontSize: "0.86rem",
};
