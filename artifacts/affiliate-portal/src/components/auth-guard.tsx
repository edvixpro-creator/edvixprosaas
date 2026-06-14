import { useAuth, SignIn } from "@clerk/react";
import { useGetAffiliateSelf } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { AppLayout } from "./layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  
  const { 
    data: affiliate, 
    isLoading: isLoadingAffiliate,
    error: affiliateError 
  } = useGetAffiliateSelf({
    query: {
      enabled: isLoaded && isSignedIn,
      retry: false
    }
  });

  if (!isLoaded || (isSignedIn && isLoadingAffiliate)) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-muted/40">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
        <SignIn routing="hash" />
      </div>
    );
  }

  // Not approved or not found
  if (affiliateError || (affiliate && affiliate.status !== "approved")) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Account Pending</CardTitle>
            <CardDescription>
              Your affiliate account is not yet active or approved.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              Please contact support or your affiliate manager to get your account approved.
            </p>
            <Button className="w-full" asChild>
              <a href="mailto:support@edvixpro.com">Contact Support</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <AppLayout>{children}</AppLayout>;
}
