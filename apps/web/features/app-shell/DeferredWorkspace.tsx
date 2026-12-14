"use client";

import {
  Component,
  Suspense,
  createContext,
  lazy,
  useContext,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useTranslations } from "use-intl/react";

/** A reload must never silently discard the drafts owned by the application. */
export const WorkspaceReloadContext = createContext({ hasUnsavedDecks: false });

class WorkspaceBoundary extends Component<
  { children: ReactNode; onFailure: (chunkFailure: boolean) => ReactNode },
  { failed: boolean; chunkFailure: boolean }
> {
  state = { failed: false, chunkFailure: false };

  static getDerivedStateFromError(error: unknown) {
    return {
      failed: true,
      chunkFailure: error instanceof Error && error.name === "ChunkLoadError",
    };
  }

  render() {
    return this.state.failed
      ? this.props.onFailure(this.state.chunkFailure)
      : this.props.children;
  }
}

/** Declare once at module scope. A retry replaces only this view, never its owners. */
export function deferredWorkspace<Props extends object>(
  load: () => Promise<{ default: ComponentType<Props> }>,
) {
  return function DeferredWorkspace(props: Props) {
    const t = useTranslations("AppShell.workspaceLoading");
    const { hasUnsavedDecks } = useContext(WorkspaceReloadContext);
    const [attempt, setAttempt] = useState(() => ({
      component: lazy(load),
      revision: 0,
    }));
    const View = attempt.component;
    return (
      <WorkspaceBoundary
        key={attempt.revision}
        onFailure={(chunkFailure) => (
          <section className="notice" role="alert">
            <p>{t("failed")}</p>
            {chunkFailure ? (
              <>
                <p>
                  {t(hasUnsavedDecks ? "saveBeforeReload" : "reloadRequired")}
                </p>
                <button
                  type="button"
                  disabled={hasUnsavedDecks}
                  onClick={() => window.location.reload()}
                >
                  {t("reload")}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setAttempt((current) => ({
                    component: lazy(load),
                    revision: current.revision + 1,
                  }))
                }
              >
                {t("retry")}
              </button>
            )}
          </section>
        )}
      >
        <Suspense fallback={<p role="status">{t("loading")}</p>}>
          <View {...props} />
        </Suspense>
      </WorkspaceBoundary>
    );
  };
}
