import React, { useState } from "react";
import { Sidebar } from "./sidebar";
import { useHealthCheck } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useUser } from "@clerk/react";
import { Menu } from "lucide-react";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/orders": "Đơn hàng",
  "/events": "Nhật ký",
  "/settings": "Cài đặt",
  "/admin": "Quản trị",
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: health } = useHealthCheck({ query: { queryKey: [], refetchInterval: 30000 } });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [location] = useLocation();
  const { user } = useUser();

  const pageTitle = Object.entries(PAGE_TITLES).find(([path]) =>
    location === path || (path !== "/" && location.startsWith(path))
  )?.[1] ?? "SMM Terminal";

  return (
    <div className="min-h-[100dvh] w-full flex bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-h-[100dvh] min-w-0">
        {/* Top header */}
        <header className="h-14 border-b border-border flex items-center justify-between px-4 md:px-6 bg-card/80 backdrop-blur-sm shrink-0 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              className="md:hidden p-1.5 rounded-md hover:bg-accent transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground/40 hidden sm:block uppercase tracking-wider">
                SMM_TERMINAL
              </span>
              <span className="text-muted-foreground/30 hidden sm:block">/</span>
              <span className="font-mono text-sm font-semibold">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* API status indicator */}
            <div className="flex items-center gap-1.5 text-xs font-mono">
              {health?.status === "ok" ? (
                <span className="flex items-center gap-1.5 text-green-500">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
                  </span>
                  <span className="hidden sm:inline text-green-500/80">Online</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-red-500">
                  <span className="inline-flex rounded-full h-1.5 w-1.5 bg-red-500" />
                  <span className="hidden sm:inline text-red-500/80">Offline</span>
                </span>
              )}
            </div>

            {/* User avatar */}
            {user && (
              <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
                <span className="text-primary text-xs font-mono font-bold">
                  {(user.firstName?.[0] ?? user.primaryEmailAddress?.emailAddress?.[0] ?? "U").toUpperCase()}
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-auto bg-background p-4 md:p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col gap-4 md:gap-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
