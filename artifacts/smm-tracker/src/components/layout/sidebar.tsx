import React, { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Activity, LayoutDashboard, ListOrdered, Settings, X, ShieldCheck, LogOut, Sun, Moon } from "lucide-react";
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

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("smm-theme");
    if (saved === "light" || saved === "dark") return saved;
    return "light";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("smm-theme", theme);
  }, [theme]);

  const toggle = () => setTheme(t => t === "dark" ? "light" : "dark");
  return { theme, toggle };
}

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const [location] = useLocation();
  const { signOut } = useClerk();
  const { user } = useUser();
  const { theme, toggle } = useTheme();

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
    <div className="w-64 border-r border-sidebar-border bg-sidebar text-sidebar-foreground flex flex-col h-full">
      {/* Logo */}
      <div className="h-14 flex items-center px-4 border-b border-sidebar-border gap-2.5">
        <div className="w-7 h-7 rounded-md bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
          <Activity className="w-4 h-4 text-primary" />
        </div>
        <span className="font-bold tracking-tight flex-1 truncate text-sm font-mono text-sidebar-foreground">
          SMM Terminal
        </span>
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

      {/* Nav */}
      <div className="flex-1 py-3 flex flex-col gap-0.5 px-2 overflow-y-auto">
        <p className="px-3 py-1.5 text-[10px] font-mono text-sidebar-foreground/30 uppercase tracking-widest font-semibold">
          Điều hướng
        </p>
        {navItems.map((item) => {
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          return (
            <Link key={item.href} href={item.href} onClick={onClose}>
              <div className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer transition-all",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}>
                <item.icon className={cn("w-4 h-4 shrink-0", isActive ? "text-primary" : "")} />
                {item.label}
                {isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />}
              </div>
            </Link>
          );
        })}

        {isAdmin && (
          <>
            <p className="px-3 py-1.5 mt-2 text-[10px] font-mono text-sidebar-foreground/30 uppercase tracking-widest font-semibold">
              Hệ thống
            </p>
            <Link href="/admin" onClick={onClose}>
              <div className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md cursor-pointer transition-all",
                location === "/admin" || location.startsWith("/admin")
                  ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
              )}>
                <ShieldCheck className={cn(
                  "w-4 h-4 shrink-0",
                  location.startsWith("/admin") ? "text-primary" : "text-primary/60"
                )} />
                Quản trị Admin
                {(location === "/admin" || location.startsWith("/admin")) && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />
                )}
              </div>
            </Link>
          </>
        )}
      </div>

      {/* Theme toggle + user */}
      <div className="p-3 border-t border-sidebar-border space-y-2">
        {/* Theme toggle */}
        <button
          onClick={toggle}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-mono text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 rounded-md transition-colors"
        >
          {theme === "dark" ? (
            <><Sun className="w-3.5 h-3.5" /> Chế độ sáng</>
          ) : (
            <><Moon className="w-3.5 h-3.5" /> Chế độ tối</>
          )}
        </button>

        {/* User info */}
        <div className="flex items-center gap-2 px-1">
          <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
            <span className="text-primary text-xs font-mono font-bold">
              {displayName[0]?.toUpperCase() ?? "U"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-mono font-semibold truncate text-sidebar-foreground/90">{displayName}</p>
            <p className="text-[10px] font-mono text-sidebar-foreground/40 truncate">{primaryEmail}</p>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-mono text-sidebar-foreground/50 hover:text-red-400 hover:bg-red-500/10 rounded-md transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden md:flex w-64 shrink-0 h-[100dvh] sticky top-0">
        {content}
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden" onClick={onClose} />
          <div className="fixed inset-y-0 left-0 z-50 md:hidden flex animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </>
      )}
    </>
  );
}
