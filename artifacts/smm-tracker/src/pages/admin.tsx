import { useState } from "react";
import { useUser } from "@clerk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Users, BarChart2, Activity, RefreshCw, Loader2, ShieldCheck,
  AlertTriangle, Timer, Copy, CheckCircle2, RotateCcw, ExternalLink,
  Zap, Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_EMAIL = "ngockhanhsocial@gmail.com";

const CRON_SERVICES = [
  { name: "cron-job.org", url: "https://cron-job.org", desc: "Miễn phí, interval từ 1 phút", badge: "Khuyên dùng" },
  { name: "EasyCron", url: "https://www.easycron.com", desc: "200 lần/tháng miễn phí" },
  { name: "UptimeRobot", url: "https://uptimerobot.com", desc: "Monitor + cron kết hợp, 50 monitors" },
];

interface AdminStats { totalUsers: number; totalOrders: number; totalEvents: number; }

interface AdminUser {
  userId: string; email: string; name: string;
  hasApiToken: boolean; apiType: string | null; apiBaseUrl: string | null;
  orderCount: number; createdAt: string; webhookToken?: string | null;
}

interface AdminEvent {
  id: number; userId: string; orderId: number;
  oldStatus: number | null; newStatus: number; source: string; createdAt: string;
}

const STATUS_LABELS: Record<number, string> = {
  [-1]: "Chờ xử lý", 0: "Đang chạy", 1: "Đã xong",
  2: "Đã hủy", 3: "Hoàn tiền", 4: "Chờ hủy", 10: "Cần Check",
};

const STATUS_COLORS: Record<number, string> = {
  [-1]: "text-yellow-400", 0: "text-blue-400", 1: "text-green-400",
  2: "text-red-400", 3: "text-orange-400", 4: "text-yellow-500", 10: "text-purple-400",
};

function CronUrlRow({ u, onRegenDone }: { u: AdminUser; onRegenDone: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const cronUrl = u.webhookToken
    ? `${window.location.origin}/api/cron/sync?token=${u.webhookToken}`
    : "";

  const handleCopy = async () => {
    if (!cronUrl) return;
    await navigator.clipboard.writeText(cronUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegen = async () => {
    setRegenerating(true);
    try {
      const res = await fetch(`/api/admin/users/${u.userId}/regen-token`, { method: "POST", credentials: "include" });
      if (res.ok) {
        toast({ title: "Token mới đã tạo", description: `${u.email || u.userId.slice(0, 12)}` });
        onRegenDone();
      } else {
        toast({ title: "Lỗi", description: "Không thể tạo token mới", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể gọi server", variant: "destructive" });
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 font-mono text-xs">
        <span className="text-muted-foreground shrink-0 w-40 truncate">
          {u.email || u.userId.slice(0, 16) + "..."}
        </span>
        <Badge variant="outline" className={cn("font-mono text-[10px] shrink-0", u.hasApiToken ? "border-green-500/40 text-green-400" : "border-red-500/40 text-red-400")}>
          {u.hasApiToken ? `✓ ${u.apiType ?? "API"}` : "No token"}
        </Badge>
        <span className="text-muted-foreground opacity-40 shrink-0">{u.orderCount} đơn</span>
      </div>
      <div className="flex gap-2">
        <Input
          readOnly
          value={cronUrl || "Chưa có profile"}
          className="font-mono text-xs bg-background/50 text-primary h-8"
          onClick={(e) => (e.target as HTMLInputElement).select()}
        />
        <Button size="sm" variant="outline" onClick={handleCopy} disabled={!cronUrl} className="shrink-0 h-8 w-8 p-0">
          {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
        </Button>
        <Button size="sm" variant="ghost" onClick={handleRegen} disabled={regenerating} className="shrink-0 h-8 w-8 p-0 text-muted-foreground hover:text-foreground">
          {regenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
        </Button>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [syncingUser, setSyncingUser] = useState<string | null>(null);

  const primaryEmail = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = primaryEmail === ADMIN_EMAIL;

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["admin-stats"],
    queryFn: () => fetch("/api/admin/stats", { credentials: "include" }).then((r) => r.json() as Promise<AdminStats>),
    enabled: isAdmin, refetchInterval: 30000,
  });

  const { data: usersData, isLoading: usersLoading, refetch: refetchUsers } = useQuery<{ users: AdminUser[] }>({
    queryKey: ["admin-users"],
    queryFn: () => fetch("/api/admin/users", { credentials: "include" }).then((r) => r.json() as Promise<{ users: AdminUser[] }>),
    enabled: isAdmin, refetchInterval: 60000,
  });

  const { data: eventsData } = useQuery<{ events: AdminEvent[] }>({
    queryKey: ["admin-events"],
    queryFn: () => fetch("/api/admin/events", { credentials: "include" }).then((r) => r.json() as Promise<{ events: AdminEvent[] }>),
    enabled: isAdmin, refetchInterval: 30000,
  });

  const syncUser = async (userId: string) => {
    setSyncingUser(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/sync`, { method: "POST", credentials: "include" });
      const data = await res.json();
      toast({ title: "Sync hoàn tất", description: `Cập nhật ${data.updated ?? 0} đơn, giữ nguyên ${data.unchanged ?? 0}` });
      refetchUsers();
    } catch {
      toast({ title: "Lỗi", description: "Không thể sync user này", variant: "destructive" });
    } finally { setSyncingUser(null); }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-center animate-in fade-in duration-300">
        <AlertTriangle className="w-12 h-12 text-yellow-500" />
        <h2 className="font-mono font-bold text-xl">TRUY CẬP BỊ TỪ CHỐI</h2>
        <p className="text-muted-foreground font-mono text-sm">Trang này chỉ dành cho quản trị viên.</p>
        <p className="text-[10px] font-mono text-muted-foreground/40">{primaryEmail}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 bg-primary/10 border border-primary/20 rounded-lg">
          <ShieldCheck className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono">QUẢN TRỊ HỆ THỐNG</h1>
          <p className="text-xs text-muted-foreground font-mono">{ADMIN_EMAIL}</p>
        </div>
        <Button variant="ghost" size="sm" className="ml-auto font-mono text-xs" onClick={() => queryClient.invalidateQueries()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { icon: Users, label: "Tổng Users", value: stats?.totalUsers, color: "text-blue-400" },
          { icon: BarChart2, label: "Tổng Đơn Hàng", value: stats?.totalOrders, color: "text-cyan-400" },
          { icon: Activity, label: "Tổng Events", value: stats?.totalEvents, color: "text-green-400" },
        ].map(({ icon: Icon, label, value, color }) => (
          <Card key={label} className="bg-card border-border">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 bg-primary/5 rounded-md">
                <Icon className={cn("w-5 h-5 shrink-0", color)} />
              </div>
              <div>
                <p className="text-xs font-mono text-muted-foreground">{label}</p>
                <p className="text-2xl font-mono font-bold">
                  {statsLoading
                    ? <span className="inline-block w-8 h-7 bg-muted/40 rounded animate-pulse" />
                    : (value ?? 0).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Users + Sync */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Users className="w-4 h-4 text-primary" />
            NGƯỜI DÙNG
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Danh sách user — force sync từng người
          </CardDescription>
        </CardHeader>
        <CardContent>
          {usersLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-14 bg-muted/20 rounded-lg animate-pulse" />)}
            </div>
          ) : (
            <div className="space-y-2">
              {(usersData?.users ?? []).map((u) => (
                <div key={u.userId} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-accent/20 transition-colors">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold truncate">
                        {u.email || u.name || u.userId.slice(0, 16) + "..."}
                      </span>
                      {u.email === ADMIN_EMAIL && <Badge className="font-mono text-[10px]">Admin</Badge>}
                      <Badge variant="outline" className={cn("font-mono text-[10px]",
                        u.hasApiToken ? "border-green-500/40 text-green-400" : "border-red-500/40 text-red-400")}>
                        {u.hasApiToken ? `✓ ${u.apiType ?? "API"}` : "Chưa có token"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="font-mono text-xs text-muted-foreground">{u.orderCount} đơn</span>
                      {u.apiBaseUrl && <span className="font-mono text-xs text-muted-foreground truncate opacity-40 max-w-48">{u.apiBaseUrl}</span>}
                      <span className="font-mono text-[10px] text-muted-foreground opacity-40 ml-auto shrink-0">
                        {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="outline" size="sm"
                    className="font-mono text-xs shrink-0 gap-1.5"
                    disabled={syncingUser === u.userId || !u.hasApiToken}
                    onClick={() => syncUser(u.userId)}
                    title={u.hasApiToken ? "Force sync ngay" : "User chưa có API token"}
                  >
                    {syncingUser === u.userId
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <RefreshCw className="w-3.5 h-3.5" />}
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

      {/* Auto-sync scheduler info */}
      <Card className="bg-card border-primary/20">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Zap className="w-4 h-4 text-primary" />
            AUTO-SYNC SCHEDULER
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Server tự động sync mỗi 15 phút — không cần cron ngoài. Chạy ngay sau khi server khởi động 1 phút.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-green-500/5 border border-green-500/20">
            <div className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500" />
            </div>
            <div className="font-mono text-xs">
              <span className="text-green-400 font-semibold">Đang chạy</span>
              <span className="text-muted-foreground ml-2">— sync tất cả user có API token mỗi 15 phút</span>
            </div>
            <Clock className="w-3.5 h-3.5 text-muted-foreground ml-auto shrink-0" />
          </div>
        </CardContent>
      </Card>

      {/* Cron job URLs — per user */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Timer className="w-4 h-4 text-primary" />
            CRON JOB URLS
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Link cron riêng cho từng user — dán vào dịch vụ cron bên ngoài nếu muốn trigger thủ công thêm.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {usersLoading ? (
            <div className="space-y-4">
              {[1, 2].map(i => <div key={i} className="h-16 bg-muted/20 rounded animate-pulse" />)}
            </div>
          ) : (usersData?.users ?? []).length === 0 ? (
            <p className="text-muted-foreground font-mono text-sm text-center py-4">Chưa có user nào</p>
          ) : (
            <div className="space-y-4 divide-y divide-border">
              {(usersData?.users ?? []).map((u) => (
                <div key={u.userId} className="pt-4 first:pt-0">
                  <CronUrlRow u={u} onRegenDone={() => refetchUsers()} />
                </div>
              ))}
            </div>
          )}

          {/* Cron services */}
          <div className="pt-2 space-y-2 border-t border-border">
            <p className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">Dịch vụ cron miễn phí</p>
            <div className="grid gap-2">
              {CRON_SERVICES.map((svc) => (
                <a key={svc.name} href={svc.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 p-2.5 rounded-md border border-border hover:border-primary/40 hover:bg-accent/20 transition-colors group">
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className="font-mono text-sm font-semibold">{svc.name}</span>
                    {svc.badge && <Badge className="font-mono text-[10px] px-1.5 py-0">{svc.badge}</Badge>}
                    <span className="text-xs text-muted-foreground font-mono truncate ml-auto">{svc.desc}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent events — all users */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Activity className="w-4 h-4 text-primary" />
            NHẬT KÝ HỆ THỐNG
            <Badge variant="outline" className="font-mono text-[10px] ml-auto">50 sự kiện gần nhất</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border/50">
            {(eventsData?.events ?? []).map((e) => (
              <div key={e.id} className="flex items-center gap-2 px-4 py-2.5 hover:bg-accent/10 transition-colors text-xs font-mono">
                <span className="text-muted-foreground/50 shrink-0 w-28 truncate hidden sm:block">{e.userId.slice(0, 10)}…</span>
                <span className="text-primary shrink-0 font-medium">#{e.orderId}</span>
                <span className="shrink-0">
                  {e.oldStatus !== null && (
                    <span className={cn("mr-1", STATUS_COLORS[e.oldStatus] ?? "text-muted-foreground")}>
                      {STATUS_LABELS[e.oldStatus] ?? e.oldStatus}
                    </span>
                  )}
                  {e.oldStatus !== null && <span className="text-muted-foreground/40 mr-1">→</span>}
                  <span className={STATUS_COLORS[e.newStatus] ?? "text-muted-foreground"}>
                    {STATUS_LABELS[e.newStatus] ?? e.newStatus}
                  </span>
                </span>
                <Badge variant="outline" className="font-mono text-[10px] shrink-0 ml-1">{e.source}</Badge>
                <span className="text-muted-foreground/40 ml-auto shrink-0">{new Date(e.createdAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}</span>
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
