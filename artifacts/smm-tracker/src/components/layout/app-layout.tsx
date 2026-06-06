import React from "react";
import { Sidebar } from "./sidebar";
import { useHealthCheck } from "@workspace/api-client-react";
import { Activity } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: health } = useHealthCheck({ query: { refetchInterval: 30000 } });

  return (
    <div className="min-h-[100dvh] w-full flex bg-background text-foreground dark">
      <Sidebar />
      <div className="flex-1 flex flex-col h-[100dvh] overflow-hidden">
        <header className="h-14 border-b border-border flex items-center justify-between px-6 bg-card shrink-0">
          <div className="font-mono text-sm font-semibold tracking-tight text-muted-foreground flex items-center gap-2">
            TERMINAL // ACTIVE
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            {health?.status === "ok" ? (
              <span className="flex items-center gap-1.5 text-green-500">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                </span>
                API CONNECTED
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-red-500">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                API DISCONNECTED
              </span>
            )}
          </div>
        </header>
        <main className="flex-1 overflow-auto bg-background p-6">
          <div className="max-w-7xl mx-auto h-full flex flex-col gap-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
