import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ClerkProvider } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";

import { AuthGuard } from "@/components/auth-guard";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Referral from "@/pages/referral";
import Profile from "@/pages/profile";
import Leads from "@/pages/leads";
import Commissions from "@/pages/commissions";
import Wallet from "@/pages/wallet";
import Resources from "@/pages/resources";

const queryClient = new QueryClient();

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function Router() {
  return (
    <Switch>
      <Route path="/">
        <AuthGuard><Dashboard /></AuthGuard>
      </Route>
      <Route path="/referral">
        <AuthGuard><Referral /></AuthGuard>
      </Route>
      <Route path="/profile">
        <AuthGuard><Profile /></AuthGuard>
      </Route>
      <Route path="/leads">
        <AuthGuard><Leads /></AuthGuard>
      </Route>
      <Route path="/commissions">
        <AuthGuard><Commissions /></AuthGuard>
      </Route>
      <Route path="/wallet">
        <AuthGuard><Wallet /></AuthGuard>
      </Route>
      <Route path="/resources">
        <AuthGuard><Resources /></AuthGuard>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ClerkProvider 
      publishableKey={clerkPubKey} 
      proxyUrl={clerkProxyUrl} 
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default App;
