import React from "react";
import { Badge } from "@/components/ui/badge";

export function OrderStatusBadge({ status, label }: { status: number; label: string }) {
  let colorClass = "bg-gray-500/10 text-gray-500 border-gray-500/20";
  
  switch (status) {
    case -1: // Chờ xử lý
      colorClass = "bg-amber-500/10 text-amber-500 border-amber-500/20";
      break;
    case 0: // Đang chạy
      colorClass = "bg-blue-500/10 text-blue-500 border-blue-500/20";
      break;
    case 1: // Đã xong
      colorClass = "bg-green-500/10 text-green-500 border-green-500/20";
      break;
    case 2: // Đã hủy bởi admin
      colorClass = "bg-red-500/10 text-red-500 border-red-500/20";
      break;
    case 3: // Đã hoàn tiền
      colorClass = "bg-purple-500/10 text-purple-500 border-purple-500/20";
      break;
    case 4: // Chờ hủy đơn
      colorClass = "bg-orange-500/10 text-orange-500 border-orange-500/20";
      break;
    case 10: // Cần check
    default:
      colorClass = "bg-gray-500/10 text-gray-400 border-gray-500/20";
      break;
  }

  return (
    <Badge variant="outline" className={`font-mono text-xs ${colorClass}`}>
      {label}
    </Badge>
  );
}
