"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ENDPOINTS } from "@/constants/api";
import { ROLE_HOME } from "@/constants/roles";
import { api, errorMessage, setSessionHint } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import type { AuthUser, LoginResponse } from "@/types";
import type { LoginInput, RegisterInput } from "@/lib/validators/auth";
import { queryClient } from "@/lib/query-client";

export function useLogin(next?: string | null) {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: (input: LoginInput) =>
      api.post<LoginResponse>(ENDPOINTS.auth.login, {
        email: input.email,
        password: input.password,
      }),
    onSuccess: (data) => {
      setSession(data.accessToken, data.user);
      setSessionHint(data.user.role);
      toast.success(`Welcome back, ${data.user.firstName}`);
      const home = ROLE_HOME[data.user.role];
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : home);
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) => {
      const { confirmPassword: _c, acceptTerms: _a, ...payload } = input;
      return api.mutate<{ email: string }>("POST", ENDPOINTS.auth.register, payload);
    },
  });
}

export const useVerifyEmail = () =>
  useMutation({
    mutationFn: (v: { email: string; code: string }) =>
      api.mutate<{ phone?: string }>("POST", ENDPOINTS.auth.verifyEmail, v),
  });

export const useVerifyPhone = () =>
  useMutation({
    mutationFn: (v: { email: string; code: string }) =>
      api.mutate("POST", ENDPOINTS.auth.verifyPhone, v),
  });

export const useResendOtp = () =>
  useMutation({
    mutationFn: (v: { email: string; purpose: "EMAIL" | "PHONE" }) =>
      api.mutate("POST", ENDPOINTS.auth.resendOtp, v),
    onSuccess: (r) => toast.success(r.message ?? "Code sent"),
    onError: (e) => toast.error(errorMessage(e)),
  });

export const useForgotPassword = () =>
  useMutation({
    mutationFn: (v: { email: string }) => api.mutate("POST", ENDPOINTS.auth.forgotPassword, v),
  });

export const useResetPassword = () =>
  useMutation({
    mutationFn: (v: { token: string; email: string; password: string }) =>
      api.mutate("POST", ENDPOINTS.auth.resetPassword, v),
  });

export function useLogout() {
  const router = useRouter();
  const clear = useAuthStore((s) => s.clear);
  return useMutation({
    mutationFn: () => api.post(ENDPOINTS.auth.logout),
    onSettled: () => {
      clear();
      setSessionHint(null);
      queryClient.clear();
      router.replace("/login");
    },
  });
}

export const fetchMe = () => api.get<AuthUser>(ENDPOINTS.auth.me);
