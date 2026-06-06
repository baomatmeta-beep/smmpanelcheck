import React, { useState } from "react";
import { Sidebar } from "./sidebar";
import { useHealthCheck } from "@workspace/api-client-react";
import { Menu } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: health } = useHealthCheck({ query: { queryKey: [], refetchInterval: 30000 } });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-[100dvh] w-full flex bg-background text-foreground">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-h-[100dvh] min-w-0">
        <header className="h-14 border-b border-border flex items-center justify-between px-4 md:px-6 bg-card shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger — mobile only */}
            <button
              className="md:hidden p-1.5 rounded hover:bg-accent transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="font-mono text-xs font-semibold tracking-tight text-muted-foreground hidden sm:block">
              TERMINAL // ACTIVE
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono">
            {health?.status === "ok" ? (
              <span className="flex items-center gap-1.5 text-green-500">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
                <span className="hidden sm:inline">API CONNECTED</span>
                <span className="sm:hidden">OK</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-red-500">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                <span className="hidden sm:inline">API DISCONNECTED</span>
                <span className="sm:hidden">ERR</span>
              </span>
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
