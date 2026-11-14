"use client";

import { usePathname } from "next/navigation";
import React from "react";

export function MainContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith("/admin");

  return (
    <main
      id="main-content"
      className={`flex-1 w-full ${isAdmin ? "" : "pt-16 sm:pt-20"}`}
    >
      {children}
    </main>
  );
}
