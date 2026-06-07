import React, { useState } from "react";
import { useListEvents } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { Button } from "@/components/ui/button";
import { Loader2, Activity } from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";

export default function Events() {
  const [page, setPage] = useState(1);
  const { data: eventData, isLoading } = useListEvents({
    page,
    per_page: 50
  }, { query: { queryKey: [], refetchInterval: 30000 } });

  return (
    <div className="flex flex-col gap-6 h-full animate-in fade-in duration-300">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-mono">NHẬT KÝ HỆ THỐNG</h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">Toàn bộ lịch sử thay đổi trạng thái đơn hàng</p>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden bg-card border-border">
        <div className="flex-1 overflow-auto p-0">
          <table className="w-full text-sm text-left font-mono">
            <thead className="text-xs text-muted-foreground bg-muted/50 sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3 font-medium">TIME</th>
                <th className="px-4 py-3 font-medium">ORDER ID</th>
                <th className="px-4 py-3 font-medium">SOURCE</th>
                <th className="px-4 py-3 font-medium">CHANGE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    Đang tải dữ liệu...
                  </td>
                </tr>
              ) : !(eventData?.events?.length) ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Không có dữ liệu kiện nào.</td>
                </tr>
              ) : (
                (eventData.events ?? []).map((event) => (
                  <tr key={event.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-4 py-3 text-muted-foreground">
                      {format(new Date(event.createdAt), "dd/MM/yyyy HH:mm:ss")}
                    </td>
                    <td className="px-4 py-3">
                      <Link href={`/orders/${event.orderId}`} className="text-primary hover:underline font-bold">
                        #{event.orderId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground capitalize flex items-center gap-1.5">
                      <Activity className="w-3 h-3" />
                      {event.source}
                    </td>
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
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {eventData && eventData.total > eventData.perPage && (
          <div className="p-4 border-t border-border flex items-center justify-between bg-card text-xs font-mono text-muted-foreground shrink-0">
            <div>
              Hiển thị {Math.min((page - 1) * eventData.perPage + 1, eventData.total)} - {Math.min(page * eventData.perPage, eventData.total)} trong số {eventData.total}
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
                disabled={page * eventData.perPage >= eventData.total}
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
