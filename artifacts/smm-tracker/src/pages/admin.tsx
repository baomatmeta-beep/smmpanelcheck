import { useState } from "react";
import { useUser } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Users, BarChart2, Activity, RefreshCw, Loader2, ShieldCheck, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_EMAIL = "ngockhanhsocial@gmail.com";

interface AdminStats {
  totalUsers: number;
  totalOrders: number;
  totalEvents: number;
}

interface AdminUser {
  userId: string;
  email: string;
  name: string;
  hasApiToken: boolean;
  apiType: string | null;
  apiBaseUrl: string | null;
  orderCount: number;
  createdAt: string;
}

interface AdminEvent {
  id: number;
  userId: string;
  orderId: number;
  oldStatus: number | null;
  newStatus: number;
  source: string;
  createdAt: string;
}

const STATUS_LABELS: Record<number, string> = {
  [-1]: "Chờ xử lý",
  0: "Đang chạy",
  1: "Đã xong",
  2: "Đã hủy",
  3: "Hoàn tiền",
  4: "Chờ hủy",
  10: "Cần Check",
};

export default function AdminPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const [syncingUser, setSyncingUser] = useState<string | null>(null);

  const primaryEmail = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = primaryEmail === ADMIN_EMAIL;

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["admin-stats"],
    queryFn: () => fetch("/api/admin/stats", { credentials: "include" }).then((r) => r.json() as Promise<AdminStats>),
    enabled: isAdmin,
    refetchInterval: 30000,
  });

  const { data: usersData, isLoading: usersLoading, refetch: refetchUsers } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["admin-users"],
    queryFn: () => fetch("/api/admin/users", { credentials: "include" }).then((r) => r.json() as Promise<{ users: AdminUser[] }>),
    enabled: isAdmin,
    refetchInterval: 60000,
  });

  const { data: eventsData } = useQuery<{ events: AdminEvent[] }>({
    queryKey: ["admin-events"],
    queryFn: () => fetch("/api/admin/events", { credentials: "include" }).then((r) => r.json() as Promise<{ events: AdminEvent[] }>),
    enabled: isAdmin,
    refetchInterval: 30000,
  });

  const syncUser = async (userId: string) => {
    setSyncingUser(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/sync`, { method: "POST", credentials: "include" });
      const data = await res.json();
      toast({ title: "Sync hoàn tất", description: `Đã cập nhật ${data.updated ?? 0} đơn, không đổi ${data.unchanged ?? 0}` });
      refetchUsers();
    } catch {
      toast({ title: "Lỗi", description: "Không thể sync user này", variant: "destructive" });
    } finally {
      setSyncingUser(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-center">
        <AlertTriangle className="w-12 h-12 text-yellow-500" />
        <h2 className="font-mono font-bold text-xl">TRUY CẬP BỊ TỪ CHỐI</h2>
        <p className="text-muted-foreground font-mono text-sm">
          Trang này chỉ dành cho quản trị viên.
        </p>
        <p className="text-muted-foreground font-mono text-xs opacity-60">
          Email đang đăng nhập: {primaryEmail}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <ShieldCheck className="w-6 h-6 text-primary" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono">ADMIN PANEL</h1>
          <p className="text-xs text-muted-foreground font-mono">Quản trị hệ thống — {ADMIN_EMAIL}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: Users, label: "Tổng Users", value: stats?.totalUsers },
          { icon: BarChart2, label: "Tổng Đơn", value: stats?.totalOrders },
          { icon: Activity, label: "Tổng Events", value: stats?.totalEvents },
        ].map(({ icon: Icon, label, value }) => (
          <Card key={label} className="bg-card border-border">
            <CardContent className="p-4 flex items-center gap-3">
              <Icon className="w-5 h-5 text-primary shrink-0" />
              <div>
                <p className="text-xs font-mono text-muted-foreground">{label}</p>
                <p className="text-2xl font-mono font-bold">
                  {statsLoading ? <Loader2 className="w-5 h-5 animate-spin inline" /> : (value ?? 0).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Users list */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            DANH SÁCH NGƯỜI DÙNG
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Tất cả user đã đăng ký — kèm số đơn và trạng thái API
          </CardDescription>
        </CardHeader>
        <CardContent>
          {usersLoading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <div className="space-y-2">
              {(usersData?.users ?? []).map((u) => (
                <div key={u.userId} className="flex items-center gap-3 p-3 rounded-md border border-border hover:bg-accent/20 transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold">{u.email || u.name || u.userId.slice(0, 16) + "..."}</span>
                      {u.email === ADMIN_EMAIL && <Badge className="font-mono text-[10px]">Admin</Badge>}
                      <Badge variant="outline" className={cn("font-mono text-[10px]", u.hasApiToken ? "border-green-500/50 text-green-400" : "border-red-500/50 text-red-400")}>
                        {u.hasApiToken ? `✓ ${u.apiType ?? "API"}` : "Chưa có token"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="font-mono text-xs text-muted-foreground">{u.orderCount} đơn</span>
                      {u.apiBaseUrl && <span className="font-mono text-xs text-muted-foreground truncate opacity-60">{u.apiBaseUrl}</span>}
                      <span className="font-mono text-xs text-muted-foreground opacity-50">{new Date(u.createdAt).toLocaleDateString("vi-VN")}</span>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="font-mono text-xs shrink-0"
                    disabled={syncingUser === u.userId || !u.hasApiToken}
                    onClick={() => syncUser(u.userId)}
                  >
                    {syncingUser === u.userId ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  </Button>
                </div>
              ))}
              {(usersData?.users ?? []).length === 0 && (
                <p className="text-center text-muted-foreground font-mono text-sm py-8">Chưa có user nào</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent events */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            NHẬT KÝ GẦN ĐÂY (TẤT CẢ USER)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-1">
            {(eventsData?.events ?? []).map((e) => (
              <div key={e.id} className="flex items-center gap-3 text-xs font-mono py-1.5 border-b border-border/30 last:border-0">
                <span className="text-muted-foreground shrink-0 w-32 truncate">{e.userId.slice(0, 12)}...</span>
                <span className="text-primary shrink-0">#{e.orderId}</span>
                <span className="text-muted-foreground shrink-0">
                  {e.oldStatus !== null ? `${STATUS_LABELS[e.oldStatus] ?? e.oldStatus} → ` : ""}
                  {STATUS_LABELS[e.newStatus] ?? e.newStatus}
                </span>
                <Badge variant="outline" className="font-mono text-[10px] shrink-0">{e.source}</Badge>
                <span className="text-muted-foreground opacity-50 ml-auto">{new Date(e.createdAt).toLocaleString("vi-VN")}</span>
              </div>
            ))}
            {(eventsData?.events ?? []).length === 0 && (
              <p className="text-center text-muted-foreground font-mono text-sm py-8">Chưa có sự kiện nào</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
