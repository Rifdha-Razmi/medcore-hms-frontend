"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Keeps list filters + pagination in the URL so views are shareable and survive refresh.
 */
export function useListParams<T extends Record<string, string>>(defaults: T) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const params = useMemo(() => {
    const out: Record<string, string> = { ...defaults };
    sp.forEach((v, k) => (out[k] = v));
    return out as T & { page: string };
  }, [sp, defaults]);

  const page = Number(params.page ?? 1) || 1;

  const set = useCallback(
    (patch: Partial<Record<keyof T | "page", string | undefined>>) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined || v === "" || v === defaults[k as keyof T]) next.delete(k);
        else next.set(k, String(v));
      }
      if (!("page" in patch)) next.delete("page");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [sp, router, pathname, defaults],
  );

  return { params, page, set };
}
