import React from "react";
import { Link, useLocation } from "wouter";
import { Activity, LayoutDashboard, ListOrdered, Settings, X } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/orders", label: "Đơn hàng", icon: ListOrdered },
  { href: "/events", label: "Nhật ký", icon: Activity },
  { href: "/settings", label: "Cài đặt", icon: Settings },
];

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const [location] = useLocation();

  const content = (
    <div className="w-64 border-r border-border bg-sidebar text-sidebar-foreground flex flex-col h-full">
      <div className="h-14 flex items-center px-4 border-b border-sidebar-border gap-2 font-mono">
        <Activity className="w-5 h-5 text-primary shrink-0" />
        <span className="font-bold tracking-tight flex-1 truncate">SMM_TERMINAL</span>
        {onClose && (
          <button
            onClick={onClose}
            className="md:hidden p-1 rounded hover:bg-sidebar-accent transition-colors"
            aria-label="Đóng menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 py-4 flex flex-col gap-1 px-2 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            location === item.href ||
            (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} onClick={onClose}>
              <div
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {item.label}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="p-4 border-t border-sidebar-border text-xs text-sidebar-foreground/50 font-mono">
        v1.0.0
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop: always visible sidebar */}
      <div className="hidden md:flex w-64 shrink-0 h-[100dvh] sticky top-0">
        {content}
      </div>

      {/* Mobile: drawer overlay */}
      {open && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={onClose}
          />
          {/* Drawer */}
          <div className="fixed inset-y-0 left-0 z-50 md:hidden flex">
            {content}
          </div>
        </>
      )}
    </>
  );
}
