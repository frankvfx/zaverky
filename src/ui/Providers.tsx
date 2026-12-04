"use client";
import type { ReactNode } from "react";
import { MinimalProvider } from "@/minimal";

export function Providers({ children }: { children: ReactNode }) {
  return <MinimalProvider>{children}</MinimalProvider>;
}
