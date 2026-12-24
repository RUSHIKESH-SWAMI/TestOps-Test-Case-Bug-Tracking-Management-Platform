import { useCallback, useEffect, useState } from "react";
import { projectsApi } from "../api/projects";
import type { Project } from "../types";
import { parseApiError } from "../utils/errors";

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    projectsApi
      .list()
      .then((data) => {
        if (!cancelled) {
          setProjects(data.results);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(parseApiError(err, "Failed to load projects."));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  return { projects, isLoading, error, refetch };
}
