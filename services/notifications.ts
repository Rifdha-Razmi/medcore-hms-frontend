"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ENDPOINTS } from "@/constants/api";
import { api } from "@/lib/api-client";
import type { AppNotification, ListParams, SearchResult } from "@/types";
import { qk } from "./keys";
import { useApiMutation } from "./use-api-mutation";

export const useNotifications = (params: ListParams = {}) =>
  useQuery({
    queryKey: [...qk.notifications, params],
    queryFn: ({ signal }) =>
      api.list<AppNotification>(`${ENDPOINTS.notifications}/me`, params, signal),
    placeholderData: keepPreviousData,
  });

export const useMarkNotificationRead = () =>
  useApiMutation({
    mutationFn: (id: string) =>
      api.mutate<AppNotification>("PATCH", `${ENDPOINTS.notifications}/${id}/read`),
    invalidate: [qk.notifications],
    successMessage: false,
  });

export const useMarkAllRead = () =>
  useApiMutation({
    mutationFn: () => api.mutate("PATCH", `${ENDPOINTS.notifications}/read-all`),
    invalidate: [qk.notifications],
  });

export const useGlobalSearch = (params: ListParams & { q: string; entity?: string }) =>
  useQuery({
    queryKey: [...qk.search, params],
    queryFn: ({ signal }) => api.list<SearchResult>(ENDPOINTS.search, params, signal),
    enabled: params.q.trim().length >= 2,
    placeholderData: keepPreviousData,
  });
