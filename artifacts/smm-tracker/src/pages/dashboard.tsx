import React from "react";
import {
  useGetDashboard,
  getGetDashboardQueryKey,
  useSyncOrders
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Activity, Clock, Server, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const STATUS_COLORS: Record<number, string> = {
  [-1]: "border-yellow-500/40 bg-yellow-500/5",
  0: "border-blue-500/40 bg-blue-500/5",
  1: "border-green-500/40 bg-green-500/5",
  2: "border-red-500/40 bg-red-500/5",
  3: "border-orange-500/40 bg-orange-500/5",
  4: "border-yellow-600/40 bg-yellow-600/5",
  10: "border-purple-500/40 bg-purple-500/5",
};

const STATUS_TEXT: Record<number, string> = {
  [-1]: "text-yellow-400", 0: "text-blue-400", 1: "text-green-400",
  2: "text-red-400", 3: "text-orange-400", 4: "text-yellow-500", 10: "text-purple-400",
};

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-40 bg-muted/40 rounded animate-pulse" />
          <div className="h-4 w-56 bg-muted/30 rounded animate-pulse" />
        </div>
        <div className="h-9 w-28 bg-muted/30 rounded animate-pulse" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-24 bg-card border border-border rounded-lg animate-pulse" />
        ))}
      </div>
      <div className="h-72 bg-card border border-border rounded-lg animate-pulse" />
    </div>
  );
}

export default function Dashboard() {
  const { data: dashboard, isLoading } = useGetDashboard({
    query: { queryKey: [], refetchInterval: 30000 }
  });

  const syncOrders = useSyncOrders();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSync = () => {
    syncOrders.mutate(undefined, {
      onSuccess: (res) => {
        toast({
          title: "Đồng bộ thành công",
          description: `Cập nhật ${res.updated} đơn, không đổi ${res.unchanged}`,
        });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi đồng bộ", description: "Không thể kết nối với API panel.", variant: "destructive" });
      }
    });
  };

  if (isLoading || !dashboard) return <DashboardSkeleton />;

  // Status counts map for quick lookup
  const statusMap = Object.fromEntries(dashboard.byStatus.map(s => [s.status, s]));

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-300">

      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono">TỔNG QUAN</h1>
          <p className="text-xs text-muted-foreground font-mono mt-1 flex items-center gap-1.5">
            <Clock className="w-3 h-3" />
            {dashboard.lastSyncedAt
              ? `Sync lúc ${format(new Date(dashboard.lastSyncedAt), "HH:mm — dd/MM/yyyy")}`
              : "Chưa sync lần nào"}
          </p>
        </div>
        <Button
          onClick={handleSync}
          disabled={syncOrders.isPending}
          variant="outline"
          size="sm"
          className="font-mono gap-2"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", syncOrders.isPending && "animate-spin")} />
          {syncOrders.isPending ? "Đang sync..." : "Sync ngay"}
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
        {/* Total */}
        <Card className="bg-card col-span-2 md:col-span-1">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Tổng đơn</p>
              <Server className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
            <div className="text-3xl font-bold font-mono">{dashboard.totalOrders.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground font-mono mt-1">{dashboard.byStatus.length} trạng thái</p>
          </CardContent>
        </Card>

        {/* Top 3 statuses */}
        {dashboard.byStatus.slice(0, 3).map((s) => (
          <Card key={s.status} className={cn("bg-card border", STATUS_COLORS[s.status] ?? "border-border")}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className={cn("text-xs font-mono font-semibold uppercase tracking-wider", STATUS_TEXT[s.status] ?? "text-muted-foreground")}>
                  {s.statusLabel}
                </p>
                <Activity className="w-3.5 h-3.5 text-muted-foreground/50" />
              </div>
              <div className="text-3xl font-bold font-mono">{Number(s.count).toLocaleString()}</div>
              <div className="flex items-center gap-1 mt-1">
                <div className="h-1 bg-border rounded-full flex-1 overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all", STATUS_TEXT[s.status]?.replace("text-", "bg-") ?? "bg-primary")}
                    style={{ width: `${Math.round((Number(s.count) / dashboard.totalOrders) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                  {dashboard.totalOrders > 0 ? Math.round((Number(s.count) / dashboard.totalOrders) * 100) : 0}%
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Status breakdown + recent events */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Status breakdown */}
        <Card className="bg-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground">Theo trạng thái</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {dashboard.byStatus.length === 0 ? (
              <p className="text-muted-foreground font-mono text-sm text-center py-4">Chưa có đơn nào</p>
            ) : (
              dashboard.byStatus.map((s) => (
                <div key={s.status} className="flex items-center gap-3">
                  <div className={cn("w-2 h-2 rounded-full shrink-0", STATUS_TEXT[s.status]?.replace("text-", "bg-") ?? "bg-muted")} />
                  <span className="font-mono text-xs flex-1 truncate">{s.statusLabel}</span>
                  <span className="font-mono text-sm font-bold tabular-nums">{Number(s.count).toLocaleString()}</span>
                  <span className="font-mono text-[10px] text-muted-foreground w-9 text-right tabular-nums">
                    {dashboard.totalOrders > 0 ? Math.round((Number(s.count) / dashboard.totalOrders) * 100) : 0}%
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent events */}
        <Card className="bg-card col-span-1 lg:col-span-2 flex flex-col">
          <CardHeader className="pb-3 shrink-0">
            <CardTitle className="text-sm font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              Hoạt động gần đây
              {dashboard.recentEvents.length > 0 && (
                <Badge variant="outline" className="font-mono text-[10px]">{dashboard.recentEvents.length}</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto p-0">
            {dashboard.recentEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
                <Activity className="w-8 h-8 opacity-20" />
                <p className="font-mono text-sm">Chưa có sự kiện nào</p>
                <p className="font-mono text-xs opacity-60">Thêm đơn và sync để bắt đầu</p>
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {dashboard.recentEvents.map((event) => (
                  <div key={event.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent/10 transition-colors">
                    <span className="text-xs font-mono text-muted-foreground/50 shrink-0 w-14 tabular-nums">
                      {format(new Date(event.createdAt), "HH:mm:ss")}
                    </span>
                    <span className="text-xs font-mono font-medium text-primary shrink-0">
                      #{event.orderId}
                    </span>
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      {event.oldStatus !== undefined && event.oldStatus !== null && (
                        <>
                          <OrderStatusBadge status={event.oldStatus} label={`${event.oldStatus}`} />
                          <span className="text-muted-foreground/40 text-xs">→</span>
                        </>
                      )}
                      <OrderStatusBadge status={event.newStatus} label={`${event.newStatus}`} />
                    </div>
                    <Badge variant="outline" className="font-mono text-[10px] shrink-0">{event.source}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
