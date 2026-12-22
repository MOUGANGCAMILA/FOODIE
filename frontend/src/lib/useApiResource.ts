"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ResourceState<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "error"; data: null; error: string }
  | { status: "empty"; data: T; error: null }
  | { status: "data"; data: T; error: null };

function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || (Array.isArray(value) && value.length === 0);
}

export function useApiResource<T>(
  resourceKey: string,
  load: () => Promise<T>,
): { resource: ResourceState<T>; retry(): void } {
  const loadRef = useRef(load);
  const retryCount = useRef(0);
  const [revision, setRevision] = useState(0);
  const [resource, setResource] = useState<ResourceState<T>>({
    status: "loading",
    data: null,
    error: null,
  });
  loadRef.current = load;

  const retry = useCallback(() => {
    retryCount.current += 1;
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      setResource({ status: "loading", data: null, error: null });
      loadRef.current()
        .then((data) => {
          if (!active) return;
          setResource(isEmptyValue(data)
            ? { status: "empty", data, error: null }
            : { status: "data", data, error: null });
        })
        .catch((error: unknown) => {
          if (!active) return;
          setResource({
            status: "error",
            data: null,
            error: error instanceof Error ? error.message : "The request could not be completed.",
          });
        });
    };
    refresh();
    return () => {
      active = false;
    };
  }, [resourceKey, revision]);

  return { resource, retry };
}
