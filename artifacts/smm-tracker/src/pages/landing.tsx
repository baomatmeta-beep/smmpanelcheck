import { Link } from "wouter";
import { Activity, BarChart2, Bell, RefreshCw, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const features = [
  { icon: RefreshCw, title: "Auto-sync mỗi 15 phút", desc: "Hệ thống tự động cập nhật trạng thái tất cả đơn hàng — không cần cron ngoài." },
  { icon: BarChart2, title: "Dashboard realtime", desc: "Thống kê chi tiết theo trạng thái, lịch sử thay đổi, tìm kiếm nhanh." },
  { icon: Bell, title: "Thông báo Telegram", desc: "Nhận thông báo ngay khi đơn đổi trạng thái — Đang chạy, Xong, Hủy..." },
  { icon: Shield, title: "Dữ liệu cách ly hoàn toàn", desc: "Mỗi người dùng có data riêng, bảo mật tuyệt đối, không ai xem được data của nhau." },
  { icon: Zap, title: "API Truyền Thống & V2", desc: "Hỗ trợ cả 2 format API — Hotrotuongtac.vn kiểu cũ và chuẩn SMMpanel V2 hiện đại." },
  { icon: Activity, title: "Nhật ký đầy đủ", desc: "Ghi lại mọi thay đổi trạng thái theo thời gian thực — traceable và audit-ready." },
];

export default function Landing() {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="border-b border-border px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2 font-mono font-bold">
          <Activity className="w-5 h-5 text-primary" />
          SMM_TERMINAL
        </div>
        <div className="flex items-center gap-2">
          <Link href="/sign-in">
            <Button variant="outline" size="sm" className="font-mono text-xs">Đăng nhập</Button>
          </Link>
          <Link href="/sign-up">
            <Button size="sm" className="font-mono text-xs">Đăng ký miễn phí</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center gap-8">
        <div className="space-y-4 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-primary border border-primary/30 bg-primary/10 px-3 py-1 rounded-full">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
            Hệ thống đang hoạt động
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-mono tracking-tight">
            THEO DÕI ĐƠN HÀNG<br />
            <span className="text-primary">SMM TỰ ĐỘNG</span>
          </h1>
          <p className="text-muted-foreground font-mono text-sm md:text-base leading-relaxed">
            Kết nối API panel của bạn — hệ thống tự động sync mỗi 15 phút,<br className="hidden md:block" />
            gửi thông báo Telegram khi có thay đổi. Không cần cài cron ngoài.
          </p>
          <div className="flex flex-wrap gap-3 justify-center pt-2">
            <Link href="/sign-up">
              <Button size="lg" className="font-mono">Bắt đầu ngay — Miễn phí</Button>
            </Link>
            <Link href="/sign-in">
              <Button variant="outline" size="lg" className="font-mono">Đã có tài khoản</Button>
            </Link>
          </div>
        </div>

        {/* Features grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl w-full mt-8">
          {features.map((f) => (
            <div key={f.title} className="bg-card border border-border rounded-lg p-4 text-left space-y-2">
              <div className="flex items-center gap-2">
                <f.icon className="w-4 h-4 text-primary shrink-0" />
                <span className="font-mono text-sm font-semibold">{f.title}</span>
              </div>
              <p className="text-xs text-muted-foreground font-mono leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-border p-4 text-center text-xs text-muted-foreground font-mono">
        SMM_TERMINAL v1.0.0 — Quản lý đơn hàng chuyên nghiệp
      </footer>
    </div>
  );
}
