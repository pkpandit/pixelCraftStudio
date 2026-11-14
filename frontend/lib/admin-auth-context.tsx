"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AdminUser,
  adminLogin,
  adminLogout,
  getAdminProfile,
  getStoredToken,
} from "./admin-api";

interface AdminAuthContextType {
  admin: AdminUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize admin state from localStorage and verify with backend
  useEffect(() => {
    async function initAuth() {
      const token = getStoredToken();
      if (!token) {
        setIsLoading(false);
        return;
      }

      // Read optimistic user from localStorage
      try {
        const cached = localStorage.getItem("pcs_admin_user");
        if (cached) {
          setAdmin(JSON.parse(cached));
        }

        // Validate token against live backend profile endpoint
        const liveAdmin = await getAdminProfile();
        setAdmin(liveAdmin);
        localStorage.setItem("pcs_admin_user", JSON.stringify(liveAdmin));
      } catch (err) {
        console.warn("[AdminAuth] Session expired or invalid, logging out:", err);
        localStorage.removeItem("pcs_admin_token");
        localStorage.removeItem("pcs_admin_user");
        setAdmin(null);
      } finally {
        setIsLoading(false);
      }
    }

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const result = await adminLogin(email, password);
      setAdmin(result.admin);
      router.push("/admin/dashboard");
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await adminLogout();
      setAdmin(null);
      router.push("/admin/login");
    } finally {
      setIsLoading(false);
    }
  };

  const refreshProfile = async () => {
    try {
      const liveAdmin = await getAdminProfile();
      setAdmin(liveAdmin);
      localStorage.setItem("pcs_admin_user", JSON.stringify(liveAdmin));
    } catch {
      // Ignore profile refresh errors
    }
  };

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        isLoading,
        isAuthenticated: !!admin,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  }
  return context;
}
