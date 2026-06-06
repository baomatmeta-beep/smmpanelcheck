import React from "react";
import { Link, useLocation } from "wouter";
import { Activity, LayoutDashboard, ListOrdered, Settings, X, ShieldCheck, LogOut } from "lucide-react";
import { useClerk, useUser } from "@clerk/react";
import { cn } from "@/lib/utils";

const ADMIN_EMAIL = "ngockhanhsocial@gmail.com";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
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
  const { signOut } = useClerk();
  const { user } = useUser();

  const primaryEmail = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = primaryEmail === ADMIN_EMAIL;
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    primaryEmail?.split("@")[0] ||
    "User";

  const handleSignOut = () => {
    signOut({ redirectUrl: basePath || "/" });
  };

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

        {isAdmin && (
          <Link href="/admin" onClick={onClose}>
            <div
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer transition-colors",
                location === "/admin" || location.startsWith("/admin")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-primary" />
              Admin
            </div>
          </Link>
        )}
      </div>

      {/* User info + logout */}
      <div className="p-3 border-t border-sidebar-border">
        <div className="flex items-center gap-2 mb-2 px-1">
          <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
            <span className="text-primary text-xs font-mono font-bold">
              {displayName[0]?.toUpperCase() ?? "U"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-mono font-semibold truncate">{displayName}</p>
            <p className="text-[10px] font-mono text-sidebar-foreground/40 truncate">{primaryEmail}</p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-mono text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 rounded-md transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Đăng xuất
        </button>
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
          <div
            className="fixed inset-0 z-40 bg-black/60 md:hidden"
            onClick={onClose}
          />
          <div className="fixed inset-y-0 left-0 z-50 md:hidden flex">
            {content}
          </div>
        </>
      )}
    </>
  );
}
