import React, { useState, useEffect } from "react";
import {
  useGetProfile,
  useUpdateProfile,
  useGetTelegramSettings,
  useUpdateTelegramSettings,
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
  Save, Loader2, MessageSquare, CheckCircle2, XCircle,
  Globe, Zap, Radio, Wifi, Send,
} from "lucide-react";
import { cn } from "@/lib/utils";

const API_PRESETS: Array<{ label: string; url: string; type: "traditional" | "v2"; note: string }> = [
  { label: "Hotrotuongtac.vn", url: "https://Hotrotuongtac.vn/api", type: "traditional", note: "Mặc định" },
  { label: "SMMKing", url: "https://smmking.net/api/v2", type: "v2", note: "V2" },
  { label: "JustAnotherPanel", url: "https://justanotherpanel.com/api/v2", type: "v2", note: "V2" },
  { label: "SMMFollow", url: "https://smmfollow.com/api/v2", type: "v2", note: "V2" },
];

type ApiType = "traditional" | "v2";

export default function Settings() {
  const { data: profile, isLoading: profileLoading } = useGetProfile();
  const { data: tgSettings, isLoading: tgLoading } = useGetTelegramSettings();
  const updateProfile = useUpdateProfile();
  const updateTg = useUpdateTelegramSettings();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [apiType, setApiType] = useState<ApiType>("traditional");
  const [apiBaseUrl, setApiBaseUrl] = useState("https://Hotrotuongtac.vn/api");
  const [smmToken, setSmmToken] = useState("");
  const [tgBotToken, setTgBotToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [tgEnabled, setTgEnabled] = useState(false);
  const [apiSaving, setApiSaving] = useState(false);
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
      setTgBotToken(tgSettings.hasToken ? "••••••••" : "");
    }
  }, [tgSettings]);

  const applyPreset = (preset: typeof API_PRESETS[0]) => {
    setApiBaseUrl(preset.url);
    setApiType(preset.type);
  };

  const handleTestConnection = async () => {
    setConnTest({ state: "loading" });
    try {
      const res = await fetch("/api/profile/test-connection", { method: "POST", credentials: "include" });
      const data = await res.json();
      if (data.ok) {
        setConnTest({ state: "ok", responseMs: data.responseMs });
        toast({ title: "✓ Kết nối thành công!", description: `Phản hồi ${data.responseMs}ms — ${data.apiType === "v2" ? "API V2" : "API Truyền Thống"}` });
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

  const handleSaveApiConfig = () => {
    if (!smmToken || !apiBaseUrl) return;
    setApiSaving(true);
    updateProfile.mutate(
      { data: { smmApiToken: smmToken, apiType, apiBaseUrl } },
      {
        onSuccess: () => {
          toast({ title: "Đã lưu", description: `Cấu hình API ${apiType === "v2" ? "V2" : "Truyền Thống"} đã cập nhật` });
          queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
        },
        onError: () => toast({ title: "Lỗi", description: "Không thể lưu cấu hình", variant: "destructive" }),
        onSettled: () => setApiSaving(false),
      }
    );
  };

  const handleSaveTg = () => {
    if (!tgChatId || !tgBotToken) return;
    updateTg.mutate(
      { data: { botToken: tgBotToken === "••••••••" ? "" : tgBotToken, chatId: tgChatId, enabled: tgEnabled } },
      {
        onSuccess: () => {
          toast({ title: "Đã lưu", description: "Cấu hình Telegram đã cập nhật" });
          queryClient.invalidateQueries({ queryKey: getGetTelegramSettingsQueryKey() });
        },
        onError: () => toast({ title: "Lỗi", description: "Không thể lưu cấu hình", variant: "destructive" }),
      }
    );
  };

  if (profileLoading) {
    return (
      <div className="flex flex-col gap-6 max-w-3xl">
        <div className="space-y-2">
          <div className="h-7 w-56 bg-muted/40 rounded animate-pulse" />
          <div className="h-4 w-72 bg-muted/30 rounded animate-pulse" />
        </div>
        {[1, 2].map(i => (
          <div key={i} className="h-64 bg-card border border-border rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl animate-in fade-in duration-300">
      <div className="shrink-0">
        <h1 className="text-2xl font-bold tracking-tight font-mono">CÀI ĐẶT</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">Kết nối API panel và thông báo Telegram</p>
      </div>

      {/* ── API CONFIG ── */}
      <Card className="bg-card border-primary/20">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Globe className="w-4 h-4 text-primary" />
            KẾT NỐI PANEL API
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Chọn loại API và nhập token của panel SMM của bạn.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">

          {/* API Type */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">Loại API</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  value: "traditional" as ApiType,
                  icon: Radio,
                  label: "API Truyền Thống",
                  desc: "Hotrotuongtac.vn và panel cũ",
                  sub: "Endpoint: /facebook/get_orders",
                },
                {
                  value: "v2" as ApiType,
                  icon: Zap,
                  label: "API V2",
                  desc: "Chuẩn SMMpanel hiện đại",
                  sub: "Endpoint: /api/v2",
                  badge: "Phổ biến",
                },
              ].map(({ value, icon: Icon, label, desc, sub, badge }) => (
                <button
                  key={value}
                  onClick={() => setApiType(value)}
                  className={cn(
                    "flex flex-col gap-1.5 p-4 rounded-lg border text-left transition-all",
                    apiType === value
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/40 hover:bg-accent/20"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Icon className={cn("w-4 h-4 shrink-0", apiType === value ? "text-primary" : "text-muted-foreground")} />
                    <span className="font-mono font-bold text-sm">{label}</span>
                    {badge && <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 border-primary/40 text-primary ml-auto">{badge}</Badge>}
                    {apiType === value && <CheckCircle2 className="w-3.5 h-3.5 text-primary ml-auto" />}
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">{desc}</p>
                  <code className="font-mono text-[10px] text-primary/70">{sub}</code>
                </button>
              ))}
            </div>
          </div>

          {/* Quick presets */}
          <div className="space-y-2">
            <Label className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">Panel phổ biến</Label>
            <div className="flex flex-wrap gap-2">
              {API_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => applyPreset(p)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-mono text-xs transition-colors",
                    apiBaseUrl === p.url && apiType === p.type
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-primary/50 text-muted-foreground hover:text-foreground"
                  )}
                >
                  {p.label}
                  <span className="opacity-50">{p.note}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Base URL */}
          <div className="space-y-2">
            <Label htmlFor="api-base-url" className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Base URL
            </Label>
            <Input
              id="api-base-url"
              placeholder={apiType === "v2" ? "https://yourpanel.com/api/v2" : "https://yourpanel.com/api"}
              value={apiBaseUrl}
              onChange={(e) => setApiBaseUrl(e.target.value)}
              className="font-mono text-sm"
            />
          </div>

          {/* Token */}
          <div className="space-y-2">
            <Label htmlFor="smm-token" className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {apiType === "v2" ? "API Key" : "API Token"}
            </Label>
            <Input
              id="smm-token"
              type="password"
              placeholder={apiType === "v2" ? "Nhập API Key từ trang API của panel..." : "Nhập API Token từ panel..."}
              value={smmToken}
              onChange={(e) => setSmmToken(e.target.value)}
              className="font-mono"
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              onClick={handleSaveApiConfig}
              disabled={apiSaving || !smmToken || !apiBaseUrl}
              className="font-mono"
            >
              {apiSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Lưu cấu hình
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
              Test kết nối
            </Button>
          </div>

          {/* Connection result */}
          {connTest.state !== "idle" && (
            <div className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-mono transition-all",
              connTest.state === "ok"
                ? "border-green-500/40 bg-green-500/10 text-green-400"
                : connTest.state === "error"
                ? "border-red-500/40 bg-red-500/10 text-red-400"
                : "border-border bg-muted/20 text-muted-foreground"
            )}>
              {connTest.state === "loading" && <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang kiểm tra kết nối...</>}
              {connTest.state === "ok" && <><CheckCircle2 className="w-3.5 h-3.5" /> Kết nối thành công — phản hồi {connTest.responseMs}ms</>}
              {connTest.state === "error" && <><XCircle className="w-3.5 h-3.5" /> {connTest.error}</>}
            </div>
          )}

          {/* Status bar */}
          {profile?.smmApiToken && (
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground pt-2 border-t border-border">
              <span className="shrink-0">Đang dùng:</span>
              <Badge variant="outline" className={cn(
                "font-mono text-[10px] shrink-0",
                profile.apiType === "v2" ? "border-blue-500/40 text-blue-400" : "border-cyan-500/40 text-cyan-400"
              )}>
                {profile.apiType === "v2" ? "⚡ V2" : "📡 Truyền Thống"}
              </Badge>
              <span className="truncate opacity-50">{profile.apiBaseUrl}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── TELEGRAM ── */}
      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="font-mono flex items-center gap-2 text-base">
            <Send className="w-4 h-4 text-primary" />
            THÔNG BÁO TELEGRAM
          </CardTitle>
          <CardDescription className="font-mono text-xs">
            Nhận thông báo tức thì khi trạng thái đơn hàng thay đổi.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {tgLoading ? (
            <div className="space-y-3">
              {[1, 2].map(i => <div key={i} className="h-10 bg-muted/30 rounded animate-pulse" />)}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="tg-bot-token" className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Bot Token
                </Label>
                <Input
                  id="tg-bot-token"
                  type="password"
                  placeholder="Lấy từ @BotFather trên Telegram..."
                  value={tgBotToken}
                  onChange={(e) => setTgBotToken(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tg-chat-id" className="font-mono text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Chat ID
                </Label>
                <Input
                  id="tg-chat-id"
                  placeholder="ID của chat, group hoặc channel..."
                  value={tgChatId}
                  onChange={(e) => setTgChatId(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="flex items-center gap-3 p-4 border border-border rounded-lg">
                <Switch id="tg-enabled" checked={tgEnabled} onCheckedChange={setTgEnabled} />
                <div>
                  <Label htmlFor="tg-enabled" className="font-mono text-sm cursor-pointer font-medium">
                    Bật gửi thông báo
                  </Label>
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">
                    Nhận tin nhắn mỗi khi đơn đổi trạng thái
                  </p>
                </div>
              </div>
              <Button onClick={handleSaveTg} disabled={updateTg.isPending || !tgBotToken || !tgChatId} className="font-mono">
                {updateTg.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Lưu cấu hình Telegram
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
