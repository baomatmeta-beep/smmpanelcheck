import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/app-layout";

import Dashboard from "@/pages/dashboard";
import Orders from "@/pages/orders/index";
import OrderDetail from "@/pages/orders/[id]";
import Events from "@/pages/events";
import Settings from "@/pages/settings";
import AdminPage from "@/pages/admin";
import Landing from "@/pages/landing";

// REQUIRED — copy verbatim per Clerk docs
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

// REQUIRED — copy verbatim. Empty in dev, auto-set in prod.
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(186 93% 50%)",
    colorForeground: "hsl(210 40% 98%)",
    colorMutedForeground: "hsl(215 20% 55%)",
    colorDanger: "hsl(0 84% 60%)",
    colorBackground: "hsl(222 47% 5%)",
    colorInput: "hsl(222 47% 9%)",
    colorInputForeground: "hsl(210 40% 90%)",
    colorNeutral: "hsl(215 28% 17%)",
    fontFamily: "'JetBrains Mono', 'Inter', monospace",
    borderRadius: "0.375rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-card border border-border rounded-lg w-[440px] max-w-full overflow-hidden shadow-2xl",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-foreground font-mono",
    headerSubtitle: "text-muted-foreground font-mono text-sm",
    socialButtonsBlockButtonText: "text-foreground font-mono text-sm",
    formFieldLabel: "text-muted-foreground font-mono text-xs",
    footerActionLink: "text-primary font-mono text-sm",
    footerActionText: "text-muted-foreground font-mono text-sm",
    dividerText: "text-muted-foreground font-mono text-xs",
    identityPreviewEditButton: "text-primary font-mono text-sm",
    formFieldSuccessText: "text-green-400 font-mono text-xs",
    alertText: "text-destructive-foreground font-mono text-sm",
    logoBox: "flex justify-center pb-2",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border border-border hover:border-primary/50 hover:bg-accent/30 font-mono",
    formButtonPrimary: "bg-primary text-primary-foreground hover:bg-primary/90 font-mono",
    formFieldInput: "bg-input border-border text-foreground font-mono text-sm",
    footerAction: "border-t border-border",
    dividerLine: "bg-border",
    alert: "border border-destructive/30 bg-destructive/10",
    otpCodeFieldInput: "bg-input border-border text-foreground font-mono",
    formFieldRow: "",
    main: "",
  },
};

const queryClient = new QueryClient();

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <Landing />
      </Show>
    </>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Show when="signed-in">
        <AppLayout>{children}</AppLayout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomeRedirect} />
      <Route path="/sign-in/*?" component={() => (
        <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
          <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
        </div>
      )} />
      <Route path="/sign-up/*?" component={() => (
        <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
          <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
        </div>
      )} />
      <Route path="/dashboard" component={() => <ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/orders" component={() => <ProtectedRoute><Orders /></ProtectedRoute>} />
      <Route path="/orders/:id" component={(params) => <ProtectedRoute><OrderDetail /></ProtectedRoute>} />
      <Route path="/events" component={() => <ProtectedRoute><Events /></ProtectedRoute>} />
      <Route path="/settings" component={() => <ProtectedRoute><Settings /></ProtectedRoute>} />
      <Route path="/admin" component={() => <ProtectedRoute><AdminPage /></ProtectedRoute>} />
      <Route component={() => <Redirect to="/" />} />
    </Switch>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Đăng nhập", subtitle: "Chào mừng trở lại — SMM Terminal" } },
        signUp: { start: { title: "Tạo tài khoản", subtitle: "Bắt đầu theo dõi đơn hàng miễn phí" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
