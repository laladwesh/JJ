"use client";
import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "./api";

export type Remote<T> = { data: T | null; error: boolean; loading: boolean; retry: () => void };
const cache = new Map<string, unknown>(); // per page-load only; the API itself sends Cache-Control

export function useApi<T>(path: string | null): Remote<T> {
  const [data, setData] = useState<T | null>(path && cache.has(path) ? (cache.get(path) as T) : null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    if (cache.has(path) && tick === 0) { setData(cache.get(path) as T); return; }
    let live = true;
    setError(false);
    fetch(apiUrl(path))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j) => { cache.set(path, j); if (live) setData(j); })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [path, tick]);
  const retry = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: !data && !error, retry };
}
