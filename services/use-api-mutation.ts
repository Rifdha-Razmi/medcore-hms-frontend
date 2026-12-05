"use client";

import { useRef } from "react";
import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, errorMessage } from "@/lib/api-client";
import { report } from "@/lib/monitoring";
import { sanitizePayload } from "@/lib/sanitize";

interface Options<TVars, TData> {
  mutationFn: (vars: TVars) => Promise<{ data: TData; message?: string }>;
  /** Query-key prefixes to invalidate on success. */
  invalidate?: QueryKey[];
  successMessage?: string | ((data: TData) => string) | false;
  onSuccess?: (data: TData, vars: TVars) => void;
  /** Sanitize string fields before sending (XSS defence, PRD §10). Default true. */
  sanitize?: boolean;
}

/** Mutation wrapper: sanitises input, unwraps the envelope, invalidates caches and toasts. */
export function useApiMutation<TVars = void, TData = unknown>(opts: Options<TVars, TData>) {
  const qc = useQueryClient();
  const message = useRef<string | undefined>(undefined);
  return useMutation<TData, Error, TVars>({
    mutationFn: async (vars: TVars) => {
      const res = await opts.mutationFn(opts.sanitize === false ? vars : sanitizePayload(vars));
      message.current = res.message;
      return res.data;
    },
    onSuccess: async (data, vars) => {
      await Promise.all(
        (opts.invalidate ?? []).map((key) => qc.invalidateQueries({ queryKey: key })),
      );
      if (opts.successMessage !== false) {
        const msg =
          typeof opts.successMessage === "function"
            ? opts.successMessage(data)
            : (opts.successMessage ?? message.current);
        if (msg) toast.success(msg);
      }
      opts.onSuccess?.(data, vars);
    },
    onError: (err) => {
      // 4xx are expected business errors (validation, conflicts); anything else is a bug.
      if (!(err instanceof ApiError) || err.status >= 500 || err.status === 0) report(err);
      toast.error(errorMessage(err));
    },
  });
}
