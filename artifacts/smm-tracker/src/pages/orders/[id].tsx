import React from "react";
import { useParams, Link, useLocation } from "wouter";
import { 
  useGetOrder,
  getGetOrderQueryKey,
  getListOrdersQueryKey,
  useRefreshOrder,
  useRemoveOrder,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { ArrowLeft, RefreshCw, Trash2, ExternalLink, Loader2, Activity } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function OrderDetail() {
  const { id } = useParams();
  const orderId = id ? parseInt(id) : 0;
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: detail, isLoading } = useGetOrder(orderId, {
    query: {
      enabled: !!orderId,
      queryKey: getGetOrderQueryKey(orderId)
    }
  });

  const refreshMutation = useRefreshOrder({
    mutation: {
      onSuccess: () => {
        toast({ title: "Thành công", description: "Đã cập nhật trạng thái đơn hàng" });
        queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(orderId) });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể cập nhật đơn hàng", variant: "destructive" });
      },
    },
  });

  const removeMutation = useRemoveOrder({
    mutation: {
      onSuccess: () => {
        toast({ title: "Thành công", description: "Đã ngừng theo dõi đơn hàng" });
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
        setLocation("/orders");
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể xóa đơn hàng", variant: "destructive" });
      },
    },
  });

  const handleRefresh = () => {
    refreshMutation.mutate({ orderId });
  };

  const handleDelete = () => {
    if (!confirm("Bạn có chắc chắn muốn ngừng theo dõi đơn hàng này?")) return;
    removeMutation.mutate({ orderId });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center font-mono text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin mr-2" />
        LOADING ORDER DETAILS...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center">
        <h2 className="text-xl font-bold font-mono">ORDER NOT FOUND</h2>
        <Link href="/orders">
          <Button variant="link" className="mt-4 font-mono">QUAY LẠI DANH SÁCH</Button>
        </Link>
      </div>
    );
  }

  const { order, events } = detail;

  return (
    <div className="flex flex-col gap-6 h-full">
      <div className="flex items-center gap-4 shrink-0">
        <Link href="/orders">
          <Button variant="outline" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight font-mono flex items-center gap-3">
            ĐƠN HÀNG #{order.orderId}
            <OrderStatusBadge status={order.status} label={order.statusLabel} />
          </h1>
          {order.label && (
            <p className="text-sm text-muted-foreground font-mono mt-1">Ghi chú: {order.label}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleRefresh} variant="secondary" className="font-mono">
            <RefreshCw className="w-4 h-4 mr-2" />
            LÀM MỚI
          </Button>
          <Button onClick={handleDelete} variant="destructive" className="font-mono">
            <Trash2 className="w-4 h-4 mr-2" />
            XÓA
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 shrink-0">
        <Card className="bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-bold tracking-widest text-muted-foreground font-mono">THÔNG TIN CHUNG</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-y-4 gap-x-6">
            <div>
              <div className="text-xs text-muted-foreground font-mono mb-1">CHARGE</div>
              <div className="font-mono font-medium">{order.charge || '-'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-mono mb-1">LINK</div>
              <div className="font-mono font-medium truncate max-w-[200px]" title={order.link || ''}>
                {order.link ? (
                  <a href={order.link} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1">
                    {order.link} <ExternalLink className="w-3 h-3" />
                  </a>
                ) : '-'}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-mono mb-1">START COUNT</div>
              <div className="font-mono font-medium">{order.startCount ?? '-'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-mono mb-1">QUANTITY</div>
              <div className="font-mono font-medium">{order.quantity ?? '-'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-mono mb-1">REMAINS</div>
              <div className="font-mono font-medium">{order.remains ?? '-'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground font-mono mb-1">LAST CHECKED</div>
              <div className="font-mono font-medium">
                {order.lastCheckedAt ? format(new Date(order.lastCheckedAt), "dd/MM/yyyy HH:mm:ss") : '-'}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex-1 flex flex-col min-h-0 gap-4">
        <h2 className="text-sm font-bold tracking-widest text-muted-foreground font-mono flex items-center gap-2">
          <Activity className="w-4 h-4" /> NHẬT KÝ TRẠNG THÁI
        </h2>
        <Card className="flex-1 overflow-hidden bg-card flex flex-col">
          <div className="flex-1 overflow-auto p-0">
            <table className="w-full text-sm text-left font-mono">
              <thead className="text-xs text-muted-foreground bg-muted/50 sticky top-0">
                <tr>
                  <th className="px-4 py-3 font-medium">TIME</th>
                  <th className="px-4 py-3 font-medium">SOURCE</th>
                  <th className="px-4 py-3 font-medium">OLD STATUS</th>
                  <th className="px-4 py-3 font-medium">NEW STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {events.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Chưa có thay đổi nào.</td>
                  </tr>
                ) : (
                  events.map((event) => (
                    <tr key={event.id} className="hover:bg-muted/50 transition-colors">
                      <td className="px-4 py-3 text-muted-foreground">
                        {format(new Date(event.createdAt), "dd/MM/yyyy HH:mm:ss")}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground capitalize">{event.source}</td>
                      <td className="px-4 py-3">
                        {event.oldStatus !== null && event.oldStatus !== undefined ? (
                          <OrderStatusBadge status={event.oldStatus} label={`${event.oldStatus}`} />
                        ) : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <OrderStatusBadge status={event.newStatus} label={`${event.newStatus}`} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
