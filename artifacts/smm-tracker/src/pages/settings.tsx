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
  RotateCcw, Globe, Zap, Radio, Wifi,
} from "lucide-react";
import { cn } from "@/lib/utils";

const CRON_SERVICES = [
  { name: "cron-job.org", url: "https://cron-job.org", description: "Miễn phí, hỗ trợ interval từ 1 phút", recommended: true },
  { name: "EasyCron", url: "https://www.easycron.com", description: "Miễn phí 200 lần/tháng, giao diện đơn giản" },
  { name: "UptimeRobot", url: "https://uptimerobot.com", description: "Monitor + cron kết hợp, miễn phí 50 monitors" },
];

const API_PRESETS: Array<{ label: string; url: string; type: "traditional" | "v2"; note: string }> = [
  { label: "Hotrotuongtac.vn", url: "https://Hotrotuongtac.vn/api", type: "traditional", note: "Mặc định" },
  { label: "SMMKing", url: "https://smmking.net/api/v2", type: "v2", note: "API V2" },
  { label: "JustAnotherPanel", url: "https://justanotherpanel.com/api/v2", type: "v2", note: "API V2" },
  { label: "SMMFollow", url: "https://smmfollow.com/api/v2", type: "v2", note: "API V2" },
];

type ApiType = "traditional" | "v2";

export default function Settings() {
  const { data: profile } = useGetProfile();
  const { data: tgSettings } = useGetTelegramSettings();
  const updateProfile = useUpdateProfile();
  const updateTg = useUpdateTelegramSettings();
  const deleteTg = useDeleteTelegramSettings();
  const regenToken = useRegenerateCronToken();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // API config state
  const [apiType, setApiType] = useState<ApiType>("traditional");
  const [apiBaseUrl, setApiBaseUrl] = useState("https://Hotrotuongtac.vn/api");
  const [smmToken, setSmmToken] = useState("");

  // Telegram state
  const [tgBotToken, setTgBotToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [tgEnabled, setTgEnabled] = useState(false);

  // Cron test state
  const [testResult, setTestResult] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [copied, setCopied] = useState(false);
  const [apiSaving, setApiSaving] = useState(false);

  // Connection test state
  const [connTest, setConnTest] = useState<{
    state: "idle" | "loading" | "ok" | "error";
    responseMs?: number;
    error?: string;
  }>({ state: "idle" });

  useEffect(() => {
    if (profile) {
      if (profile.smmApiToken) setSmmToken(profile.smmApiToken);
      setApiType((profile.apiType as ApiType) ?? "traditional");
      setApiBaseUrl(profile.apiBaseUrl ?? "https://Hotrotuongtac.vn/api");
    }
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
        toast({ title: "Cron chạy thành công", description: `Cập nhật ${data.updated ?? 0} đơn, không đổi ${data.unchanged ?? 0} đơn` });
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
      onError: () => toast({ title: "Lỗi", description: "Không thể tạo token mới", variant: "destructive" }),
    });
  };

  const handleSaveApiConfig = () => {
    if (!smmToken || !apiBaseUrl) return;
    setApiSaving(true);
    updateProfile.mutate(
      { data: { smmApiToken: smmToken, apiType, apiBaseUrl } },
      {
        onSuccess: () => {
          toast({ title: "Đã lưu cấu hình API", description: `Đang dùng ${apiType === "v2" ? "API V2" : "API Truyền Thống"}` });
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        },
        onError: () => toast({ title: "Lỗi", description: "Không thể cập nhật cấu hình", variant: "destructive" }),
        onSettled: () => setApiSaving(false),
      }
    );
  };

  const handleSaveTg = () => {
    if (!tgChatId || !tgBotToken) return;
    updateTg.mutate(
      { data: { botToken: tgBotToken === "********" ? "" : tgBotToken, chatId: tgChatId, enabled: tgEnabled } },
      {
        onSuccess: () => {
          toast({ title: "Thành công", description: "Đã cập nhật cấu hình Telegram" });
          queryClient.invalidateQueries({ queryKey: getGetTelegramSettingsQueryKey() });
        },
        onError: () => toast({ title: "Lỗi", description: "Không thể cập nhật cấu hình", variant: "destructive" }),
      }
    );
  };

  const applyPreset = (preset: typeof API_PRESETS[0]) => {
    setApiBaseUrl(preset.url);
    setApiType(preset.type);
  };

  const handleTestConnection = async () => {
    setConnTest({ state: "loading" });
    try {
      const res = await fetch("/api/profile/test-connection", { method: "POST" });
      const data = await res.json();
      if (data.ok) {
        setConnTest({ state: "ok", responseMs: data.responseMs });
        toast({ title: "Kết nối thành công!", description: `API phản hồi trong ${data.responseMs}ms — ${data.apiType === "v2" ? "API V2" : "API Truyền Thống"}` });
      } else {
        setConnTest({ state: "error", responseMs: data.responseMs, error: data.error ?? "Kết nối thất bại" });
        toast({ title: "Kết nối thất bại", description: data.error ?? "Kiểm tra lại API Token và URL", variant: "destructive" });
      }
    } catch {
      setConnTest({ state: "error", error: "Không thể gọi server" });
      toast({ title: "Lỗi", description: "Không thể kết nối server", variant: "destructive" });
    }
    setTimeout(() => setConnTest({ state: "idle" }), 6000);
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="shrink-0">
        <h1 className="text-2xl font-bold tracking-tight font-mono">CÀI ĐẶT HỆ THỐNG</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">Cấu hình kết nối API và tự động hoá</p>
      </div>

      {/* ── API PANEL CONFIG ── */}
      <Card className="bg-card border-primary/30">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" />
            CẤU HÌNH PANEL API
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Chọn loại API phù hợp với panel của bạn — hệ thống tự động xử lý đúng format dữ liệu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          {/* API Type selector */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground">LOẠI API</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setApiType("traditional")}
                className={cn(
                  "flex flex-col gap-1.5 p-4 rounded-md border text-left transition-all",
                  apiType === "traditional"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground"
                )}
              >
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 shrink-0" />
                  <span className="font-mono font-bold text-sm">API Truyền Thống</span>
                  {apiType === "traditional" && <CheckCircle2 className="w-3.5 h-3.5 text-primary ml-auto" />}
                </div>
                <p className="font-mono text-xs leading-relaxed">
                  Dùng cho Hotrotuongtac.vn và các panel cũ.<br />
                  Endpoint: <code className="text-primary">/facebook/get_orders</code><br />
                  Xác thực: <code className="text-primary">token=...</code>
                </p>
              </button>

              <button
                onClick={() => setApiType("v2")}
                className={cn(
                  "flex flex-col gap-1.5 p-4 rounded-md border text-left transition-all",
                  apiType === "v2"
                    ? "border-primary bg-primary/10 text-foreground"
                    : "border-border hover:border-primary/40 text-muted-foreground hover:text-foreground"
                )}
              >
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 shrink-0" />
                  <span className="font-mono font-bold text-sm">API V2</span>
                  <Badge variant="outline" className="font-mono text-[10px] px-1 py-0 border-primary/50 text-primary">Hiện đại</Badge>
                  {apiType === "v2" && <CheckCircle2 className="w-3.5 h-3.5 text-primary ml-auto" />}
                </div>
                <p className="font-mono text-xs leading-relaxed">
                  Hầu hết SMMpanel hiện nay.<br />
                  Endpoint: <code className="text-primary">/api/v2</code> hoặc <code className="text-primary">/api</code><br />
                  Xác thực: <code className="text-primary">key=...</code>
                </p>
              </button>
            </div>
          </div>

          {/* Quick presets */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground">PANEL PHỔ BIẾN (chọn nhanh)</Label>
            <div className="flex flex-wrap gap-2">
              {API_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => applyPreset(p)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-mono text-xs transition-colors",
                    apiBaseUrl === p.url && apiType === p.type
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {p.label}
                  <span className="text-[10px] opacity-60">{p.note}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Base URL */}
          <div className="space-y-2">
            <Label htmlFor="api-base-url" className="font-mono text-xs font-bold text-muted-foreground">
              BASE URL CỦA PANEL
            </Label>
            <Input
              id="api-base-url"
              placeholder={apiType === "v2" ? "https://yourpanel.com/api/v2" : "https://yourpanel.com/api"}
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground font-mono">
              {apiType === "traditional"
                ? "Hệ thống sẽ gọi POST {URL}/facebook/get_orders với tham số token + order_ids[]"
                : "Hệ thống sẽ gọi POST {URL} với tham số key + action=status + orders=ID1,ID2,..."}
            </p>
          </div>

          {/* Token */}
          <div className="space-y-2">
            <Label htmlFor="smm-token" className="font-mono text-xs font-bold text-muted-foreground">
              {apiType === "v2" ? "API KEY (key=...)" : "API TOKEN (token=...)"}
            </Label>
            <Input
              id="smm-token"
              type="password"
              placeholder={apiType === "v2" ? "Nhập API Key từ panel..." : "Nhập API Token từ panel..."}
              value={smmToken}
              onChange={(e) => setSmmToken(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={handleSaveApiConfig} disabled={apiSaving || !smmToken || !apiBaseUrl} className="font-mono">
              {apiSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              LƯU CẤU HÌNH API
            </Button>
            <Button
              variant="outline"
              onClick={handleTestConnection}
              disabled={!profile?.smmApiToken || connTest.state === "loading"}
              className="font-mono"
            >
              {connTest.state === "loading" && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {connTest.state === "ok" && <CheckCircle2 className="w-4 h-4 mr-2 text-green-500" />}
              {connTest.state === "error" && <XCircle className="w-4 h-4 mr-2 text-red-500" />}
              {connTest.state === "idle" && <Wifi className="w-4 h-4 mr-2" />}
              TEST KẾT NỐI
            </Button>
          </div>

          {/* Connection test result banner */}
          {connTest.state !== "idle" && (
            <div className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-mono",
              connTest.state === "ok" ? "border-green-500/40 bg-green-500/10 text-green-400" :
              connTest.state === "error" ? "border-red-500/40 bg-red-500/10 text-red-400" :
              "border-border bg-accent/20 text-muted-foreground"
            )}>
              {connTest.state === "loading" && <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang kiểm tra kết nối...</>}
              {connTest.state === "ok" && <><CheckCircle2 className="w-3.5 h-3.5" /> Kết nối thành công — phản hồi {connTest.responseMs}ms</>}
              {connTest.state === "error" && <><XCircle className="w-3.5 h-3.5" /> {connTest.error}</>}
            </div>
          )}

          {/* Current config indicator */}
          {profile && (
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground pt-1 border-t border-border">
              <span>Đang dùng:</span>
              <Badge variant="outline" className={cn("font-mono text-[10px]", profile.apiType === "v2" ? "border-blue-500/50 text-blue-400" : "border-green-500/50 text-green-400")}>
                {profile.apiType === "v2" ? "⚡ API V2" : "📡 Truyền Thống"}
              </Badge>
              <span className="truncate opacity-60">{profile.apiBaseUrl}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── CRON JOB ── */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2">
            <Timer className="w-4 h-4" />
            CRON JOB AUTOMATION
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Gọi link bên dưới từ dịch vụ cron bên ngoài để tự động sync đơn hàng định kỳ.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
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
              <Button size="sm" variant="outline" onClick={handleCopy} disabled={!cronUrl} className="shrink-0 font-mono">
                {copied ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-mono">Chỉ cần dán URL này vào dịch vụ cron — không cần thêm header hay auth.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleTestCron} disabled={!cronUrl || testResult === "loading"} className="font-mono text-xs">
              {testResult === "loading" && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              {testResult === "ok" && <CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-green-500" />}
              {testResult === "error" && <XCircle className="w-3.5 h-3.5 mr-1.5 text-red-500" />}
              {testResult === "idle" && <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
              TEST CRON NOW
            </Button>
            <Button variant="ghost" size="sm" onClick={handleRegenToken} disabled={regenToken.isPending} className="font-mono text-xs text-muted-foreground hover:text-foreground">
              {regenToken.isPending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5 mr-1.5" />}
              TẠO TOKEN MỚI
            </Button>
          </div>

          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground">DỊCH VỤ CRON MIỄN PHÍ ĐỀ XUẤT</Label>
            <div className="grid gap-2">
              {CRON_SERVICES.map((svc) => (
                <a key={svc.name} href={svc.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-start gap-3 p-3 rounded-md border border-border hover:border-primary/50 hover:bg-accent/30 transition-colors group">
                  <ExternalLink className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{svc.name}</span>
                      {svc.recommended && <Badge className="font-mono text-[10px] px-1.5 py-0">Khuyên dùng</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">{svc.description}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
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
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tg-bot-token" className="font-mono text-xs font-bold text-muted-foreground">BOT TOKEN</Label>
            <Input id="tg-bot-token" type="password" placeholder="Nhập Bot Token từ BotFather..."
              value={tgBotToken} onChange={(e) => setTgBotToken(e.target.value)} className="font-mono" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tg-chat-id" className="font-mono text-xs font-bold text-muted-foreground">CHAT ID</Label>
            <Input id="tg-chat-id" placeholder="Nhập Chat ID..."
              value={tgChatId} onChange={(e) => setTgChatId(e.target.value)} className="font-mono" />
          </div>
          <div className="flex items-center space-x-2 border border-border p-4 rounded-md">
            <Switch id="tg-enabled" checked={tgEnabled} onCheckedChange={setTgEnabled} />
            <Label htmlFor="tg-enabled" className="font-mono text-sm cursor-pointer">Bật gửi thông báo</Label>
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
