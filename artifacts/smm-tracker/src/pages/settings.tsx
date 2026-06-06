import React, { useState, useEffect } from "react";
import {
  useGetProfile,
  useUpdateProfile,
  useGetTelegramSettings,
  useUpdateTelegramSettings,
  useDeleteTelegramSettings,
  useRegenerateCronToken,
  getGetProfileQueryKey,
  getGetTelegramSettingsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import {
  Save, Loader2, KeyRound, MessageSquare, Timer, Copy,
  RefreshCw, CheckCircle2, XCircle, ExternalLink, ShieldCheck,
  RotateCcw
} from "lucide-react";

const CRON_SERVICES = [
  {
    name: "cron-job.org",
    url: "https://cron-job.org",
    description: "Miễn phí, dễ dùng, hỗ trợ interval từ 1 phút",
    recommended: true,
  },
  {
    name: "EasyCron",
    url: "https://www.easycron.com",
    description: "Miễn phí 200 lần chạy/tháng, giao diện đơn giản",
  },
  {
    name: "UptimeRobot",
    url: "https://uptimerobot.com",
    description: "Monitor + cron kết hợp, miễn phí 50 monitors",
  },
];

export default function Settings() {
  const { data: profile } = useGetProfile();
  const { data: tgSettings } = useGetTelegramSettings();
  const updateProfile = useUpdateProfile();
  const updateTg = useUpdateTelegramSettings();
  const deleteTg = useDeleteTelegramSettings();
  const regenToken = useRegenerateCronToken();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [smmToken, setSmmToken] = useState("");
  const [tgBotToken, setTgBotToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [tgEnabled, setTgEnabled] = useState(false);
  const [testResult, setTestResult] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (profile?.smmApiToken) setSmmToken(profile.smmApiToken);
  }, [profile]);

  useEffect(() => {
    if (tgSettings) {
      setTgChatId(tgSettings.chatId || "");
      setTgEnabled(tgSettings.enabled);
      setTgBotToken(tgSettings.hasToken ? "********" : "");
    }
  }, [tgSettings]);

  const cronUrl = profile?.webhookToken
    ? `${window.location.origin}/api/cron/sync?token=${profile.webhookToken}`
    : "";

  const handleCopy = async () => {
    if (!cronUrl) return;
    await navigator.clipboard.writeText(cronUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestCron = async () => {
    if (!cronUrl) return;
    setTestResult("loading");
    try {
      const res = await fetch(cronUrl);
      if (res.ok) {
        const data = await res.json();
        setTestResult("ok");
        toast({
          title: "Cron chạy thành công",
          description: `Đã cập nhật ${data.updated ?? 0} đơn, không đổi ${data.unchanged ?? 0} đơn`,
        });
      } else {
        setTestResult("error");
        toast({ title: "Lỗi", description: `Server trả về ${res.status}`, variant: "destructive" });
      }
    } catch {
      setTestResult("error");
      toast({ title: "Không kết nối được", description: "Kiểm tra lại server", variant: "destructive" });
    }
    setTimeout(() => setTestResult("idle"), 4000);
  };

  const handleRegenToken = () => {
    regenToken.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "Token mới đã tạo", description: "Cập nhật lại link cron job của bạn" });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể tạo token mới", variant: "destructive" });
      },
    });
  };

  const handleSaveApi = () => {
    if (!smmToken) return;
    updateProfile.mutate({ data: { smmApiToken: smmToken } }, {
      onSuccess: () => {
        toast({ title: "Thành công", description: "Đã cập nhật API Token" });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể cập nhật cấu hình", variant: "destructive" });
      },
    });
  };

  const handleSaveTg = () => {
    if (!tgChatId || !tgBotToken) return;
    updateTg.mutate({
      data: {
        botToken: tgBotToken === "********" ? "" : tgBotToken,
        chatId: tgChatId,
        enabled: tgEnabled,
      },
    }, {
      onSuccess: () => {
        toast({ title: "Thành công", description: "Đã cập nhật cấu hình Telegram" });
        queryClient.invalidateQueries({ queryKey: getGetTelegramSettingsQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể cập nhật cấu hình", variant: "destructive" });
      },
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="shrink-0">
        <h1 className="text-2xl font-bold tracking-tight font-mono">CÀI ĐẶT HỆ THỐNG</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">Cấu hình kết nối API và tự động hoá</p>
      </div>

      {/* ── CRON JOB ── */}
      <Card className="bg-card border-primary/30">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <Timer className="w-4 h-4 text-primary" />
            CRON JOB AUTOMATION
            <Badge variant="outline" className="font-mono text-xs border-primary/50 text-primary ml-1">MỚI</Badge>
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Gọi link bên dưới từ dịch vụ cron bên ngoài để tự động sync đơn hàng định kỳ.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          {/* URL box */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              CRON JOB URL (đã có sẵn token bảo mật)
            </Label>
            <div className="flex gap-2">
              <Input
                readOnly
                value={cronUrl || "Đang tải..."}
                className="font-mono text-xs bg-background/50 text-primary"
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
              <Button
                size="sm"
                variant="outline"
                onClick={handleCopy}
                disabled={!cronUrl}
                className="shrink-0 font-mono"
              >
                {copied ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              Chỉ cần dán URL này vào dịch vụ cron — không cần thêm header hay auth.
            </p>
          </div>

          {/* Test + Regen */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleTestCron}
              disabled={!cronUrl || testResult === "loading"}
              className="font-mono text-xs"
            >
              {testResult === "loading" && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              {testResult === "ok" && <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-green-500" />}
              {testResult === "error" && <XCircle className="w-3.5 h-3.5 mr-1.5 text-red-500" />}
              {testResult === "idle" && <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
              TEST CRON NOW
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRegenToken}
              disabled={regenToken.isPending}
              className="font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              {regenToken.isPending
                ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                : <RotateCcw className="w-3.5 h-3.5 mr-1.5" />}
              TẠO TOKEN MỚI
            </Button>
          </div>

          {/* Recommended services */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground">DỊCH VỤ CRON MIỄN PHÍ ĐỀ XUẤT</Label>
            <div className="grid gap-2">
              {CRON_SERVICES.map((svc) => (
                <a
                  key={svc.name}
                  href={svc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 p-3 rounded-md border border-border hover:border-primary/50 hover:bg-accent/30 transition-colors group"
                >
                  <ExternalLink className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{svc.name}</span>
                      {svc.recommended && (
                        <Badge className="font-mono text-[10px] px-1.5 py-0">Khuyên dùng</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{svc.description}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* How-to guide */}
          <div className="bg-background/60 rounded-md p-4 border border-border space-y-2">
            <p className="font-mono text-xs font-bold text-muted-foreground">HƯỚNG DẪN NHANH (cron-job.org)</p>
            <ol className="text-xs font-mono text-muted-foreground space-y-1.5 list-decimal list-inside">
              <li>Đăng ký miễn phí tại <span className="text-primary">cron-job.org</span></li>
              <li>Nhấn <span className="text-foreground">Create Cronjob</span> → dán URL bên trên vào ô URL</li>
              <li>Chọn lịch chạy: mỗi <span className="text-foreground">5 phút</span>, <span className="text-foreground">15 phút</span>, hoặc <span className="text-foreground">1 giờ</span></li>
              <li>Method: <span className="text-foreground">GET</span> — không cần thêm gì thêm</li>
              <li>Lưu lại và bật <span className="text-foreground">Enable</span> — xong!</li>
            </ol>
          </div>

        </CardContent>
      </Card>

      {/* ── SMM API ── */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <KeyRound className="w-4 h-4" />
            SMM PANEL API CONFIG
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Kết nối với hệ thống Hotrotuongtac.vn thông qua API Key.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="smm-token" className="font-mono text-xs font-bold text-muted-foreground">API TOKEN</Label>
            <Input
              id="smm-token"
              type="password"
              placeholder="Nhập API Token của bạn..."
              value={smmToken}
              onChange={(e) => setSmmToken(e.target.value)}
              className="font-mono"
            />
          </div>
          <Button onClick={handleSaveApi} disabled={updateProfile.isPending} className="font-mono">
            {updateProfile.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            LƯU CẤU HÌNH SMM
          </Button>
        </CardContent>
      </Card>

      {/* ── TELEGRAM ── */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <MessageSquare className="w-4 h-4" />
            TELEGRAM NOTIFICATIONS
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Nhận thông báo tự động khi trạng thái đơn hàng thay đổi.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tg-bot-token" className="font-mono text-xs font-bold text-muted-foreground">BOT TOKEN</Label>
              <Input
                id="tg-bot-token"
                type="password"
                placeholder="Nhập Bot Token từ BotFather..."
                value={tgBotToken}
                onChange={(e) => setTgBotToken(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tg-chat-id" className="font-mono text-xs font-bold text-muted-foreground">CHAT ID</Label>
              <Input
                id="tg-chat-id"
                placeholder="Nhập Chat ID..."
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="flex items-center space-x-2 border border-border p-4 rounded-md">
              <Switch
                id="tg-enabled"
                checked={tgEnabled}
                onCheckedChange={setTgEnabled}
              />
              <Label htmlFor="tg-enabled" className="font-mono text-sm cursor-pointer">Bật gửi thông báo</Label>
            </div>
          </div>
          <Button onClick={handleSaveTg} disabled={updateTg.isPending} className="font-mono">
            {updateTg.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            LƯU CẤU HÌNH TELEGRAM
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
