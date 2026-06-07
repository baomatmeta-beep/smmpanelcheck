import React, { useState } from "react";
import { 
  useListOrders,
  getListOrdersQueryKey,
  useAddOrder
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search, Plus, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";

export default function Orders() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [newOrderIds, setNewOrderIds] = useState("");
  const [newOrderLabel, setNewOrderLabel] = useState("");

  const { data: orderData, isLoading } = useListOrders({
    search: search || undefined,
    status: status !== "all" ? parseInt(status) : undefined,
    page,
    per_page: 20
  }, { query: { queryKey: [], refetchInterval: 30000 } });

  const addOrder = useAddOrder();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleAddOrders = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderIds.trim()) return;

    const ids = newOrderIds.split(",").map(id => parseInt(id.trim())).filter(id => !isNaN(id));
    
    if (ids.length === 0) {
      toast({ title: "Lỗi", description: "Vui lòng nhập ID đơn hàng hợp lệ", variant: "destructive" });
      return;
    }

    addOrder.mutate({ 
      data: { 
        orderIds: ids,
        label: newOrderLabel || undefined 
      } 
    }, {
      onSuccess: () => {
        toast({ title: "Thành công", description: `Đã thêm ${ids.length} đơn hàng` });
        setNewOrderIds("");
        setNewOrderLabel("");
        queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể thêm đơn hàng", variant: "destructive" });
      }
    });
  };

  return (
    <div className="flex flex-col gap-6 h-full animate-in fade-in duration-300">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono">ĐƠN HÀNG</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">Quản lý và theo dõi các đơn hàng SMM</p>
        </div>
      </div>

      <Card className="shrink-0 bg-card">
        <CardContent className="p-4 flex flex-col md:flex-row gap-4 items-end">
          <form onSubmit={handleAddOrders} className="flex-1 flex gap-2 w-full">
            <Input 
              placeholder="12345, 67890 (Comma separated IDs)" 
              value={newOrderIds}
              onChange={(e) => setNewOrderIds(e.target.value)}
              className="font-mono flex-1"
            />
            <Input 
              placeholder="Ghi chú (Tùy chọn)" 
              value={newOrderLabel}
              onChange={(e) => setNewOrderLabel(e.target.value)}
              className="font-mono w-48 hidden md:flex"
            />
            <Button type="submit" disabled={addOrder.isPending} className="font-mono shrink-0">
              {addOrder.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
              THÊM ĐƠN
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex gap-4 items-center shrink-0">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search by ID or Label..." 
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9 font-mono"
          />
        </div>
        <Select value={status} onValueChange={(val) => { setStatus(val); setPage(1); }}>
          <SelectTrigger className="w-[180px] font-mono">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả</SelectItem>
            <SelectItem value="-1">Chờ xử lý (-1)</SelectItem>
            <SelectItem value="0">Đang chạy (0)</SelectItem>
            <SelectItem value="1">Đã xong (1)</SelectItem>
            <SelectItem value="2">Đã hủy bởi admin (2)</SelectItem>
            <SelectItem value="3">Đã hoàn tiền (3)</SelectItem>
            <SelectItem value="4">Chờ hủy đơn (4)</SelectItem>
            <SelectItem value="10">Cần Check (10)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden bg-card border-border">
        <div className="flex-1 overflow-auto p-0">
          <table className="w-full text-sm text-left font-mono">
            <thead className="text-xs text-muted-foreground bg-muted/50 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 font-medium">ORDER ID</th>
                <th className="px-4 py-3 font-medium">LABEL</th>
                <th className="px-4 py-3 font-medium">STATUS</th>
                <th className="px-4 py-3 font-medium">START</th>
                <th className="px-4 py-3 font-medium">QTY</th>
                <th className="px-4 py-3 font-medium">REMAINS</th>
                <th className="px-4 py-3 font-medium">UPDATED</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : !orderData?.orders.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">Không tìm thấy đơn hàng nào.</td>
                </tr>
              ) : (
                orderData.orders.map((order) => (
                  <tr key={order.id} className="hover:bg-muted/50 transition-colors group">
                    <td className="px-4 py-3">
                      <Link href={`/orders/${order.orderId}`} className="text-primary hover:underline font-bold">
                        #{order.orderId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{order.label || '-'}</td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} label={order.statusLabel} />
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{order.startCount ?? '-'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{order.quantity ?? '-'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{order.remains ?? '-'}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {order.lastCheckedAt ? format(new Date(order.lastCheckedAt), "HH:mm dd/MM") : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {orderData && orderData.total > orderData.perPage && (
          <div className="p-4 border-t border-border flex items-center justify-between bg-card text-xs font-mono text-muted-foreground">
            <div>
              Hiển thị {Math.min((page - 1) * orderData.perPage + 1, orderData.total)} - {Math.min(page * orderData.perPage, orderData.total)} trong số {orderData.total}
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                disabled={page === 1}
                onClick={() => setPage(p => p - 1)}
              >
                TRƯỚC
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={page * orderData.perPage >= orderData.total}
                onClick={() => setPage(p => p + 1)}
              >
                SAU
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
