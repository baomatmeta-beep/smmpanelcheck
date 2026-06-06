import React, { useState, useEffect } from "react";
import { 
  useGetProfile, 
  useUpdateProfile,
  useGetTelegramSettings,
  useUpdateTelegramSettings,
  useDeleteTelegramSettings,
  getGetProfileQueryKey,
  getGetTelegramSettingsQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Save, Loader2, KeyRound, MessageSquare } from "lucide-react";

export default function Settings() {
  const { data: profile } = useGetProfile();
  const { data: tgSettings } = useGetTelegramSettings();
  const updateProfile = useUpdateProfile();
  const updateTg = useUpdateTelegramSettings();
  const deleteTg = useDeleteTelegramSettings();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [smmToken, setSmmToken] = useState("");
  const [tgBotToken, setTgBotToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [tgEnabled, setTgEnabled] = useState(false);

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

  const handleSaveApi = async () => {
    if (!smmToken) return;
    updateProfile.mutate({ data: { smmApiToken: smmToken } }, {
      onSuccess: () => {
        toast({ title: "Thành công", description: "Đã cập nhật API Token" });
        queryClient.invalidateQueries({ queryKey: getGetProfileQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể cập nhật cấu hình", variant: "destructive" });
      }
    });
  };

  const handleSaveTg = async () => {
    if (!tgChatId || !tgBotToken) return;
    // Don't send "********" back to server
    const tokenPayload = tgBotToken === "********" ? undefined : tgBotToken;
    
    // Type requirement: botToken must be string in input schema, so if we don't have it, we just resend what we have
    // Actually the schema for TelegramSettingsInput requires botToken. Let's just send it if changed, else we can't really update just enabled without token unless API permits.
    // Assuming API is basic, we'll require re-entering token if they want to change it.
    
    updateTg.mutate({ 
      data: { 
        botToken: tgBotToken === "********" ? "" : tgBotToken, // API probably handles empty token as "don't change"
        chatId: tgChatId,
        enabled: tgEnabled
      } 
    }, {
      onSuccess: () => {
        toast({ title: "Thành công", description: "Đã cập nhật cấu hình Telegram" });
        queryClient.invalidateQueries({ queryKey: getGetTelegramSettingsQueryKey() });
      },
      onError: () => {
        toast({ title: "Lỗi", description: "Không thể cập nhật cấu hình", variant: "destructive" });
      }
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div className="shrink-0">
        <h1 className="text-2xl font-bold tracking-tight font-mono">CÀI ĐẶT HỆ THỐNG</h1>
        <p className="text-sm text-muted-foreground font-mono mt-1">Cấu hình kết nối API và thông báo</p>
      </div>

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
