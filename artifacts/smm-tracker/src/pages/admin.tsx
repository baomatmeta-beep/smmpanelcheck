import { useState } from "react";
import { useUser } from "@clerk/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Users, BarChart2, Activity, RefreshCw, Loader2, ShieldCheck,
  AlertTriangle, Timer, Copy, CheckCircle2, RotateCcw, ExternalLink,
  Zap, Clock, Trash2, Database, ChevronLeft, ChevronRight, AlertCircle,
  Pencil, X, Save, UserX, Radio, Globe,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ADMIN_EMAIL = "ngockhanhsocial@gmail.com";

const CRON_SERVICES = [
  { name: "cron-job.org", url: "https://cron-job.org", desc: "Miễn phí, interval từ 1 phút", badge: "Khuyên dùng" },
  { name: "EasyCron", url: "https://www.easycron.com", desc: "200 lần/tháng miễn phí" },
  { name: "UptimeRobot", url: "https://uptimerobot.com", desc: "Monitor + cron kết hợp, 50 monitors" },
];

interface AdminStats { totalUsers: number; totalOrders: number; totalEvents: number; }

interface DbStats {
  events: { count: number; oldest: string | null; newest: string | null };
  orders: { count: number; oldest: string | null };
  profiles: { count: number };
  estimatedSizeKb: number;
}

interface AdminUser {
  userId: string; email: string; name: string;
  hasApiToken: boolean; apiType: string | null; apiBaseUrl: string | null;
  orderCount: number; createdAt: string; webhookToken?: string | null;
}

interface AdminUsersResponse {
  users: AdminUser[];
  total: number;
  page: number;
  perPage: number;
}

interface AdminEvent {
  id: number; userId: string; orderId: number;
  oldStatus: number | null; newStatus: number; source: string; createdAt: string;
}

interface UserDetail {
  userId: string; email: string; name: string;
  smmApiToken: string | null; apiType: string; apiBaseUrl: string;
  webhookToken: string | null; hasApiToken: boolean;
  orderCount: number; eventCount: number;
  createdAt: string; updatedAt: string;
}

const STATUS_LABELS: Record<number, string> = {
  [-1]: "Chờ xử lý", 0: "Đang chạy", 1: "Đã xong",
  2: "Đã hủy", 3: "Hoàn tiền", 4: "Chờ hủy", 10: "Cần Check",
};

const STATUS_COLORS: Record<number, string> = {
  [-1]: "text-yellow-500", 0: "text-blue-500", 1: "text-green-500",
  2: "text-red-500", 3: "text-orange-500", 4: "text-yellow-600", 10: "text-purple-500",
};

function formatBytes(kb: number) {
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function formatDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/* ── Inline edit panel for a single user ── */
function UserEditPanel({
  userId,
  onClose,
  onSaved,
}: {
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const { data: detail, isLoading } = useQuery<UserDetail>({
    queryKey: ["admin-user-detail", userId],
    queryFn: () =>
      fetch(`/api/admin/users/${userId}`, { credentials: "include" }).then((r) => r.json()),
  });

  const [apiToken, setApiToken] = useState("");
  const [apiType, setApiType] = useState("traditional");
  const [apiBaseUrl, setApiBaseUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // Initialize form once data is loaded
  if (detail && !initialized) {
    setApiToken(detail.smmApiToken ?? "");
    setApiType(detail.apiType ?? "traditional");
    setApiBaseUrl(detail.apiBaseUrl ?? "");
    setInitialized(true);
  }

  const handleSave = async () => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = { apiType, apiBaseUrl };
      // Only send token if user typed something new (not masked placeholder)
      if (apiToken !== "••••••••") {
        body.smmApiToken = apiToken || null;
      }
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.ok) {
        toast({ title: "Đã lưu", description: "Thông tin user đã được cập nhật" });
        onSaved();
        onClose();
      } else {
        toast({ title: "Lỗi", description: data.error ?? "Không thể lưu", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể gọi server", variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-4 animate-in slide-in-from-top-2 duration-200">
      {isLoading ? (
        <div className="flex items-center gap-2 text-sm font-mono text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Đang tải thông tin...
        </div>
      ) : detail ? (
        <>
          {/* User meta info */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono font-bold text-sm">{detail.email || detail.name || detail.userId.slice(0, 20)}</p>
              <div className="flex flex-wrap gap-2 text-xs font-mono text-muted-foreground">
                <span>{detail.orderCount} đơn hàng</span>
                <span className="text-muted-foreground/30">·</span>
                <span>{detail.eventCount} sự kiện</span>
                <span className="text-muted-foreground/30">·</span>
                <span>Tạo {formatDate(detail.createdAt)}</span>
                <span className="text-muted-foreground/30">·</span>
                <span>Cập nhật {formatDate(detail.updatedAt)}</span>
              </div>
              <p className="text-[10px] font-mono text-muted-foreground/40 break-all">{detail.userId}</p>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>

          <hr className="border-border" />

          {/* API Type */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">Loại API</Label>
            <div className="flex gap-2">
              {[
                { value: "traditional", icon: Radio, label: "Truyền Thống" },
                { value: "v2", icon: Globe, label: "API V2" },
              ].map(({ value, icon: Icon, label }) => (
                <button
                  key={value}
                  onClick={() => setApiType(value)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-2 rounded-md border font-mono text-xs transition-all flex-1 justify-center",
                    apiType === value
                      ? "border-primary bg-primary/10 text-primary font-bold"
                      : "border-border hover:border-primary/40 text-muted-foreground"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                  {apiType === value && <CheckCircle2 className="w-3 h-3 ml-auto" />}
                </button>
              ))}
            </div>
          </div>

          {/* API Base URL */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">Base URL</Label>
            <Input
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              placeholder="https://yourpanel.com/api"
              className="font-mono text-sm h-9"
            />
          </div>

          {/* API Token */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">
              API Token / Key
              {detail.hasApiToken && (
                <span className="ml-2 text-green-500 normal-case font-normal">(đang có token)</span>
              )}
            </Label>
            <div className="flex gap-2">
              <Input
                type="password"
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder={detail.hasApiToken ? "Để trống = giữ nguyên token cũ" : "Nhập API Token mới..."}
                className="font-mono text-sm h-9 flex-1"
              />
              {detail.hasApiToken && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 font-mono text-xs text-red-500 hover:text-red-600 hover:bg-red-500/10 shrink-0"
                  onClick={() => setApiToken("")}
                  title="Xóa token (sẽ xóa kết nối API)"
                >
                  Xóa token
                </Button>
              )}
            </div>
            <p className="text-[10px] font-mono text-muted-foreground/50">
              Để trống để giữ nguyên token hiện tại. Nhập "xóa" để gỡ bỏ kết nối API.
            </p>
          </div>

          {/* Save / Cancel */}
          <div className="flex gap-2 pt-1">
            <Button onClick={handleSave} disabled={saving} className="font-mono gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Lưu thay đổi
            </Button>
            <Button variant="outline" onClick={onClose} className="font-mono">
              Hủy
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm font-mono text-muted-foreground">Không tìm thấy user</p>
      )}
    </div>
  );
}

/* ── Cron URL row ── */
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
        toast({ title: "Token mới đã tạo", description: u.email || u.userId.slice(0, 12) });
        onRegenDone();
      } else {
        toast({ title: "Lỗi", description: "Không thể tạo token mới", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể gọi server", variant: "destructive" });
    } finally { setRegenerating(false); }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 font-mono text-xs">
        <span className="text-muted-foreground shrink-0 w-40 truncate">{u.email || u.userId.slice(0, 16) + "..."}</span>
        <Badge variant="outline" className={cn("font-mono text-[10px] shrink-0",
          u.hasApiToken ? "border-green-500/40 text-green-500" : "border-red-500/40 text-red-500")}>
          {u.hasApiToken ? `✓ ${u.apiType ?? "API"}` : "No token"}
        </Badge>
      </div>
      <div className="flex gap-2">
        <Input readOnly value={cronUrl || "Chưa có profile"} className="font-mono text-xs bg-muted/30 text-primary h-8"
          onClick={(e) => (e.target as HTMLInputElement).select()} />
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

/* ── Main Admin Page ── */
export default function AdminPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [syncingUser, setSyncingUser] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [confirmDeleteData, setConfirmDeleteData] = useState<string | null>(null);
  const [deletingData, setDeletingData] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState<string | null>(null);
  const [usersPage, setUsersPage] = useState(1);

  // DB Cleanup
  const [daysToKeep, setDaysToKeep] = useState(30);
  const [cleaning, setCleaning] = useState(false);
  const [cleanResult, setCleanResult] = useState<{ deletedEvents: number; cutoffDate: string } | null>(null);

  const primaryEmail = user?.primaryEmailAddress?.emailAddress;
  const isAdmin = primaryEmail === ADMIN_EMAIL;

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["admin-stats"],
    queryFn: () => fetch("/api/admin/stats", { credentials: "include" }).then(r => r.json()),
    enabled: isAdmin, refetchInterval: 30000,
  });

  const { data: dbStats, isLoading: dbStatsLoading, refetch: refetchDbStats } = useQuery<DbStats>({
    queryKey: ["admin-db-stats"],
    queryFn: () => fetch("/api/admin/db/stats", { credentials: "include" }).then(r => r.json()),
    enabled: isAdmin,
  });

  const { data: usersData, isLoading: usersLoading, refetch: refetchUsers } = useQuery<AdminUsersResponse>({
    queryKey: ["admin-users", usersPage],
    queryFn: () => fetch(`/api/admin/users?page=${usersPage}&per_page=10`, { credentials: "include" }).then(r => r.json()),
    enabled: isAdmin, refetchInterval: 60000,
  });

  const { data: eventsData } = useQuery<{ events: AdminEvent[] }>({
    queryKey: ["admin-events"],
    queryFn: () => fetch("/api/admin/events", { credentials: "include" }).then(r => r.json()),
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

  // Delete only orders+events (keep profile)
  const deleteUserData = async (userId: string) => {
    setDeletingData(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}/data`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (data.ok) {
        toast({ title: "Đã xóa dữ liệu", description: `${data.deletedOrders} đơn + ${data.deletedEvents} sự kiện` });
        refetchUsers();
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
        queryClient.invalidateQueries({ queryKey: ["admin-db-stats"] });
      } else {
        toast({ title: "Lỗi", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể gọi server", variant: "destructive" });
    } finally { setDeletingData(null); setConfirmDeleteData(null); }
  };

  // Fully delete user (profile + all data)
  const deleteUserCompletely = async (userId: string) => {
    setDeletingUser(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE", credentials: "include" });
      const data = await res.json();
      if (data.ok) {
        toast({ title: "Đã xóa user", description: `${data.deletedOrders} đơn + ${data.deletedEvents} sự kiện + profile` });
        refetchUsers();
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
        queryClient.invalidateQueries({ queryKey: ["admin-db-stats"] });
      } else {
        toast({ title: "Lỗi", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể gọi server", variant: "destructive" });
    } finally { setDeletingUser(null); setConfirmDeleteUser(null); }
  };

  const runCleanup = async () => {
    setCleaning(true); setCleanResult(null);
    try {
      const res = await fetch("/api/admin/db/cleanup", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daysToKeep }),
      });
      const data = await res.json();
      if (data.ok) {
        setCleanResult({ deletedEvents: data.deletedEvents, cutoffDate: data.cutoffDate });
        toast({ title: "Dọn dẹp hoàn tất", description: `Đã xóa ${data.deletedEvents} sự kiện cũ hơn ${daysToKeep} ngày` });
        refetchDbStats();
        queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      } else {
        toast({ title: "Lỗi", description: data.error ?? "Dọn dẹp thất bại", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", description: "Không thể gọi server", variant: "destructive" });
    } finally { setCleaning(false); }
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

  const totalUserPages = usersData ? Math.ceil(usersData.total / usersData.perPage) : 1;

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
        <Button variant="ghost" size="sm" className="ml-auto font-mono text-xs gap-1.5"
          onClick={() => queryClient.invalidateQueries()}>
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { icon: Users, label: "Tổng Users", value: stats?.totalUsers, color: "text-blue-500" },
          { icon: BarChart2, label: "Tổng Đơn Hàng", value: stats?.totalOrders, color: "text-indigo-500" },
          { icon: Activity, label: "Tổng Events", value: stats?.totalEvents, color: "text-emerald-500" },
        ].map(({ icon: Icon, label, value, color }) => (
          <Card key={label} className="bg-card shadow-sm">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2.5 bg-muted rounded-lg">
                <Icon className={cn("w-5 h-5 shrink-0", color)} />
              </div>
              <div>
                <p className="text-xs font-mono text-muted-foreground">{label}</p>
                <p className="text-2xl font-mono font-bold">
                  {statsLoading
                    ? <span className="inline-block w-10 h-7 bg-muted rounded animate-pulse" />
                    : (value ?? 0).toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── USERS + EDIT + DELETE ── */}
      <Card className="bg-card shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <CardTitle className="font-mono flex items-center gap-2 text-base">
                <Users className="w-4 h-4 text-primary" />
                QUẢN LÝ NGƯỜI DÙNG
              </CardTitle>
              <CardDescription className="font-mono text-xs mt-0.5">
                {usersData ? `${usersData.total} users — trang ${usersPage}/${totalUserPages}` : "Đang tải..."}
              </CardDescription>
            </div>
            {usersData && totalUserPages > 1 && (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="w-8 h-8 p-0"
                  disabled={usersPage === 1} onClick={() => setUsersPage(p => p - 1)}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="font-mono text-xs text-muted-foreground px-2">{usersPage}/{totalUserPages}</span>
                <Button variant="ghost" size="sm" className="w-8 h-8 p-0"
                  disabled={usersPage >= totalUserPages} onClick={() => setUsersPage(p => p + 1)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {usersLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-muted/20 rounded-lg animate-pulse" />)}
            </div>
          ) : (
            <div className="space-y-2">
              {(usersData?.users ?? []).map((u) => (
                <div key={u.userId}>
                  {/* User row */}
                  <div className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border transition-colors",
                    editingUser === u.userId
                      ? "border-primary/40 bg-primary/5"
                      : "border-border hover:bg-muted/20"
                  )}>
                    {/* Avatar */}
                    <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                      <span className="text-primary text-xs font-mono font-bold">
                        {(u.email?.[0] ?? u.name?.[0] ?? "?").toUpperCase()}
                      </span>
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-semibold truncate max-w-48">
                          {u.email || u.name || u.userId.slice(0, 16) + "..."}
                        </span>
                        {u.email === ADMIN_EMAIL && <Badge className="font-mono text-[10px]">Admin</Badge>}
                        <Badge variant="outline" className={cn("font-mono text-[10px]",
                          u.hasApiToken ? "border-green-500/40 text-green-500" : "border-red-500/40 text-red-500")}>
                          {u.hasApiToken ? `✓ ${u.apiType ?? "API"}` : "Chưa có token"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        <span className="font-mono text-xs text-muted-foreground">{u.orderCount} đơn</span>
                        {u.apiBaseUrl && (
                          <span className="font-mono text-xs text-muted-foreground/40 truncate max-w-40">{u.apiBaseUrl}</span>
                        )}
                        <span className="font-mono text-[10px] text-muted-foreground/30 ml-auto">
                          {new Date(u.createdAt).toLocaleDateString("vi-VN")}
                        </span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      {/* Edit */}
                      <Button
                        variant={editingUser === u.userId ? "secondary" : "ghost"}
                        size="sm" className="h-8 w-8 p-0"
                        onClick={() => setEditingUser(editingUser === u.userId ? null : u.userId)}
                        title="Chỉnh sửa thông tin"
                      >
                        {editingUser === u.userId ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                      </Button>

                      {/* Sync */}
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0"
                        disabled={syncingUser === u.userId || !u.hasApiToken}
                        onClick={() => syncUser(u.userId)} title="Force sync ngay">
                        {syncingUser === u.userId
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <RefreshCw className="w-3.5 h-3.5" />}
                      </Button>

                      {/* Delete data only (keep profile) */}
                      {confirmDeleteData === u.userId ? (
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="sm"
                            className="h-8 font-mono text-[10px] px-2 border-orange-400 text-orange-500 hover:bg-orange-500/10"
                            disabled={deletingData === u.userId}
                            onClick={() => deleteUserData(u.userId)}>
                            {deletingData === u.userId ? <Loader2 className="w-3 h-3 animate-spin" /> : "Xóa data?"}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0"
                            onClick={() => setConfirmDeleteData(null)}>
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <Button variant="ghost" size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-orange-500 hover:bg-orange-500/10"
                          onClick={() => setConfirmDeleteData(u.userId)}
                          disabled={u.orderCount === 0}
                          title="Xóa đơn hàng & sự kiện (giữ profile)">
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}

                      {/* Delete user completely */}
                      {confirmDeleteUser === u.userId ? (
                        <div className="flex items-center gap-1">
                          <Button variant="destructive" size="sm"
                            className="h-8 font-mono text-[10px] px-2"
                            disabled={deletingUser === u.userId}
                            onClick={() => deleteUserCompletely(u.userId)}>
                            {deletingUser === u.userId ? <Loader2 className="w-3 h-3 animate-spin" /> : "Xóa hẳn?"}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0"
                            onClick={() => setConfirmDeleteUser(null)}>
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <Button variant="ghost" size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-red-500 hover:bg-red-500/10"
                          onClick={() => setConfirmDeleteUser(u.userId)}
                          title="Xóa hoàn toàn user khỏi database (profile + mọi dữ liệu)">
                          <UserX className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Inline edit panel */}
                  {editingUser === u.userId && (
                    <UserEditPanel
                      userId={u.userId}
                      onClose={() => setEditingUser(null)}
                      onSaved={() => {
                        refetchUsers();
                        queryClient.invalidateQueries({ queryKey: ["admin-user-detail", u.userId] });
                      }}
                    />
                  )}
                </div>
              ))}
              {(usersData?.users ?? []).length === 0 && (
                <p className="text-center text-muted-foreground font-mono text-sm py-8">Chưa có user nào</p>
              )}
            </div>
          )}

          {/* Action legend */}
          {(usersData?.users ?? []).length > 0 && (
            <div className="mt-4 pt-3 border-t border-border flex flex-wrap gap-4 text-[10px] font-mono text-muted-foreground/50">
              <span className="flex items-center gap-1"><Pencil className="w-3 h-3" /> Sửa thông tin</span>
              <span className="flex items-center gap-1"><RefreshCw className="w-3 h-3" /> Force sync</span>
              <span className="flex items-center gap-1 text-orange-400/60"><Trash2 className="w-3 h-3" /> Xóa đơn hàng (giữ profile)</span>
              <span className="flex items-center gap-1 text-red-400/60"><UserX className="w-3 h-3" /> Xóa hoàn toàn khỏi DB</span>
            </div>
          )}

          {/* Bottom pagination */}
          {usersData && totalUserPages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
              <span className="text-xs font-mono text-muted-foreground">
                {(usersPage - 1) * usersData.perPage + 1}–{Math.min(usersPage * usersData.perPage, usersData.total)} / {usersData.total}
              </span>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="sm" className="font-mono text-xs h-8"
                  disabled={usersPage === 1} onClick={() => setUsersPage(p => p - 1)}>
                  <ChevronLeft className="w-3.5 h-3.5 mr-1" /> Trước
                </Button>
                <Button variant="outline" size="sm" className="font-mono text-xs h-8"
                  disabled={usersPage >= totalUserPages} onClick={() => setUsersPage(p => p + 1)}>
                  Sau <ChevronRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── DB CLEANUP ── */}
      <Card className="bg-card shadow-sm border-orange-500/20">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Database className="w-4 h-4 text-orange-500" />
            DỌN DẸP CƠ SỞ DỮ LIỆU
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Xóa logs sự kiện cũ để tránh đầy bộ nhớ. Đơn hàng và profile không bị ảnh hưởng.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {dbStatsLoading ? (
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map(i => <div key={i} className="h-16 bg-muted/40 rounded-lg animate-pulse" />)}
            </div>
          ) : dbStats && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-1">
                <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Sự kiện</p>
                <p className="text-xl font-mono font-bold">{dbStats.events.count.toLocaleString()}</p>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {formatDate(dbStats.events.oldest)} → {formatDate(dbStats.events.newest)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-muted/40 border border-border space-y-1">
                <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Đơn hàng</p>
                <p className="text-xl font-mono font-bold">{dbStats.orders.count.toLocaleString()}</p>
                <p className="text-[10px] font-mono text-muted-foreground">Từ {formatDate(dbStats.orders.oldest)}</p>
              </div>
              <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/20 space-y-1">
                <p className="text-[10px] font-mono text-orange-600/70 uppercase tracking-wider">Ước tính</p>
                <p className="text-xl font-mono font-bold text-orange-600">{formatBytes(dbStats.estimatedSizeKb)}</p>
                <p className="text-[10px] font-mono text-muted-foreground">{dbStats.profiles.count} profiles</p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 p-4 rounded-lg bg-muted/30 border border-border">
            <div className="space-y-1.5 flex-1">
              <Label className="font-mono text-xs text-muted-foreground uppercase tracking-wider font-bold">
                Giữ lại sự kiện trong vòng
              </Label>
              <div className="flex items-center gap-2 flex-wrap">
                <Input type="number" min={1} max={365} value={daysToKeep}
                  onChange={(e) => setDaysToKeep(Math.max(1, Math.min(365, parseInt(e.target.value) || 30)))}
                  className="w-24 font-mono h-9" />
                <span className="font-mono text-sm text-muted-foreground">ngày</span>
                <span className="text-xs font-mono text-muted-foreground/50">
                  (trước {new Date(Date.now() - daysToKeep * 86400000).toLocaleDateString("vi-VN")} sẽ bị xóa)
                </span>
              </div>
            </div>
            <Button onClick={runCleanup} disabled={cleaning} variant="outline"
              className="font-mono gap-2 border-orange-500/30 text-orange-600 hover:bg-orange-500/10 hover:text-orange-500">
              {cleaning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              {cleaning ? "Đang dọn..." : "Chạy dọn dẹp"}
            </Button>
          </div>

          {cleanResult && (
            <div className="flex items-center gap-2 p-3 rounded-lg border border-green-500/30 bg-green-500/10 text-sm font-mono text-green-600">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Đã xóa <strong className="mx-1">{cleanResult.deletedEvents.toLocaleString()}</strong> sự kiện cũ
              (trước {new Date(cleanResult.cutoffDate).toLocaleDateString("vi-VN")})
            </div>
          )}

          <div className="flex items-start gap-2 p-3 rounded-lg border border-yellow-500/20 bg-yellow-500/5 text-xs font-mono text-yellow-600/80">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            Thao tác không thể hoàn tác. Chỉ xóa nhật ký — không xóa đơn hàng và profile người dùng.
          </div>
        </CardContent>
      </Card>

      {/* Auto-sync scheduler */}
      <Card className="bg-card shadow-sm border-emerald-500/20">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Zap className="w-4 h-4 text-emerald-500" />
            AUTO-SYNC SCHEDULER
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Server tự sync mỗi 15 phút — không cần cron ngoài.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
            <div className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </div>
            <div className="font-mono text-xs flex-1">
              <span className="text-emerald-600 font-semibold">Đang chạy</span>
              <span className="text-muted-foreground ml-2">— sync tất cả user có API token mỗi 15 phút</span>
            </div>
            <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          </div>
        </CardContent>
      </Card>

      {/* Cron job URLs */}
      <Card className="bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Timer className="w-4 h-4 text-primary" />
            CRON JOB URLS
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Link webhook cron riêng cho từng user.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {usersLoading ? (
            <div className="space-y-4">{[1, 2].map(i => <div key={i} className="h-16 bg-muted/20 rounded animate-pulse" />)}</div>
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
          <div className="pt-2 space-y-2 border-t border-border">
            <p className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">Dịch vụ cron miễn phí</p>
            <div className="grid gap-2">
              {CRON_SERVICES.map((svc) => (
                <a key={svc.name} href={svc.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-3 p-2.5 rounded-md border border-border hover:border-primary/40 hover:bg-muted/30 transition-colors group">
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <span className="font-mono text-sm font-semibold">{svc.name}</span>
                  {svc.badge && <Badge className="font-mono text-[10px] px-1.5 py-0">{svc.badge}</Badge>}
                  <span className="text-xs text-muted-foreground font-mono truncate ml-auto">{svc.desc}</span>
                </a>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent events */}
      <Card className="bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Activity className="w-4 h-4 text-primary" />
            NHẬT KÝ HỆ THỐNG
            <Badge variant="outline" className="font-mono text-[10px] ml-auto">50 gần nhất</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border/50">
            {(eventsData?.events ?? []).map((e) => (
              <div key={e.id} className="flex items-center gap-2 px-4 py-2.5 hover:bg-muted/20 transition-colors text-xs font-mono">
                <span className="text-muted-foreground/40 shrink-0 w-24 truncate hidden sm:block">{e.userId.slice(0, 10)}…</span>
                <span className="text-primary shrink-0 font-medium">#{e.orderId}</span>
                <span className="shrink-0 flex items-center gap-1">
                  {e.oldStatus !== null && (
                    <span className={cn("mr-0.5", STATUS_COLORS[e.oldStatus] ?? "text-muted-foreground")}>
                      {STATUS_LABELS[e.oldStatus] ?? e.oldStatus}
                    </span>
                  )}
                  {e.oldStatus !== null && <span className="text-muted-foreground/30 mx-0.5">→</span>}
                  <span className={STATUS_COLORS[e.newStatus] ?? "text-muted-foreground"}>
                    {STATUS_LABELS[e.newStatus] ?? e.newStatus}
                  </span>
                </span>
                <Badge variant="outline" className="font-mono text-[10px] shrink-0">{e.source}</Badge>
                <span className="text-muted-foreground/30 ml-auto shrink-0">
                  {new Date(e.createdAt).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                </span>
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
