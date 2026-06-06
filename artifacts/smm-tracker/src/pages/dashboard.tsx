import React from "react";
import { 
  useGetDashboard, 
  getGetDashboardQueryKey,
  useSyncOrders
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RefreshCw, Activity, Clock, Server } from "lucide-react";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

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
          description: `Đã cập nhật ${res.updated} đơn hàng. Lỗi: ${res.errors}`,
        });
        queryClient.invalidateQueries({ queryKey: getGetDashboardQueryKey() });
      },
      onError: () => {
        toast({
          title: "Lỗi đồng bộ",
          description: "Không thể kết nối với API panel.",
          variant: "destructive",
        });
      }
    });
  };

  if (isLoading || !dashboard) {
    return (
      <div className="flex-1 flex items-center justify-center font-mono text-sm text-muted-foreground">
        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
        LOADING DASHBOARD...
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono">TỔNG QUAN</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1 flex items-center gap-2">
            <Clock className="w-3 h-3" />
            Cập nhật lần cuối: {dashboard.lastSyncedAt ? format(new Date(dashboard.lastSyncedAt), "HH:mm:ss dd/MM/yyyy") : 'Chưa từng'}
          </p>
        </div>
        <Button 
          onClick={handleSync} 
          disabled={syncOrders.isPending}
          variant="secondary"
          className="font-mono"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${syncOrders.isPending ? 'animate-spin' : ''}`} />
          {syncOrders.isPending ? 'SYNCING...' : 'SYNC NOW'}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 shrink-0">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium font-mono text-muted-foreground">Tổng Đơn Hàng</CardTitle>
            <Server className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{dashboard.totalOrders}</div>
          </CardContent>
        </Card>
        
        {dashboard.byStatus.slice(0, 3).map((statusCount) => (
          <Card key={statusCount.status} className="bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium font-mono text-muted-foreground">{statusCount.statusLabel}</CardTitle>
              <Activity className="w-4 h-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono">{statusCount.count}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex flex-col gap-4">
        <h2 className="text-sm font-bold tracking-widest text-muted-foreground font-mono">RECENT EVENTS</h2>
        <Card className="flex-1 overflow-hidden flex flex-col bg-card">
          <div className="flex-1 overflow-auto p-0">
            <table className="w-full text-sm text-left font-mono">
              <thead className="text-xs text-muted-foreground bg-muted/50 sticky top-0">
                <tr>
                  <th className="px-4 py-3 font-medium">TIME</th>
                  <th className="px-4 py-3 font-medium">ORDER ID</th>
                  <th className="px-4 py-3 font-medium">SOURCE</th>
                  <th className="px-4 py-3 font-medium">CHANGE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {dashboard.recentEvents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No recent events</td>
                  </tr>
                ) : dashboard.recentEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3 text-muted-foreground">
                      {format(new Date(event.createdAt), "HH:mm:ss")}
                    </td>
                    <td className="px-4 py-3 font-medium">{event.orderId}</td>
                    <td className="px-4 py-3 text-muted-foreground">{event.source}</td>
                    <td className="px-4 py-3 flex items-center gap-2">
                      {event.oldStatus !== undefined && event.oldStatus !== null && (
                         <>
                           <OrderStatusBadge status={event.oldStatus} label={`${event.oldStatus}`} />
                           <span className="text-muted-foreground">→</span>
                         </>
                      )}
                      <OrderStatusBadge status={event.newStatus} label={`${event.newStatus}`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
