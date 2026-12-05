"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import { useThemeStore } from "@/store/theme-store";

function Toaster(props: ToasterProps) {
  const theme = useThemeStore((s) => s.theme);
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      richColors
      closeButton
      position="top-right"
      {...props}
    />
  );
}

export { Toaster };
