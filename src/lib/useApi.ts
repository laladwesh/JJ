"use client";
import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "./api";

export type Remote<T> = { data: T | null; error: boolean; loading: boolean; retry: () => void };
const cache = new Map<string, unknown>(); // per page-load; the API itself sends Cache-Control
/** Last good copy of each endpoint, kept in the browser: a returning visitor sees content at once while a fresh copy loads. */
const KEEP = "jj:v1:";
const saved = <T,>(p: string): T | null => { try { const s = localStorage.getItem(KEEP + p); return s ? (JSON.parse(s) as T) : null; } catch { return null; } };
const save = (p: string, v: unknown) => { try { localStorage.setItem(KEEP + p, JSON.stringify(v)); } catch { /* storage full or blocked: ignore */ } };

export function useApi<T>(path: string | null): Remote<T> {
  const [data, setData] = useState<T | null>(path && cache.has(path) ? (cache.get(path) as T) : null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    if (cache.has(path) && tick === 0) { setData(cache.get(path) as T); return; }
    let live = true;
    setError(false);
    const old = saved<T>(path);
    if (old) setData(old); // show the saved copy now, then replace it with the fresh one below
    fetch(apiUrl(path))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((j) => { cache.set(path, j); save(path, j); if (live) setData(j); })
      .catch(() => { if (live && !old) setError(true); });
    return () => { live = false; };
  }, [path, tick]);
  const retry = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading: !data && !error, retry };
}
