import { useState } from "react";
import { useAuth, useUser, SignIn } from "@clerk/react";
import { useGetAffiliateSelf, getGetAffiliateSelfQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, UserPlus, Clock, AlertCircle } from "lucide-react";
import { AppLayout } from "./layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function ApplyForm({ email, onApplied }: { email: string; onApplied: () => void }) {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    cnic: "",
    paymentMethod: "",
    paymentDetails: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE}/api/affiliate/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email,
          phone: form.phone.trim() || undefined,
          cnic: form.cnic.trim() || undefined,
          paymentMethod: form.paymentMethod || undefined,
          paymentDetails: form.paymentDetails.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `Server error ${res.status}`);
      }
      toast({ title: "Application submitted!", description: "We'll review and get back to you soon." });
      onApplied();
    } catch (err: unknown) {
      toast({ title: "Submission failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className="p-3 rounded-full bg-primary/10">
              <UserPlus className="h-6 w-6 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl">Apply to Become an Affiliate</CardTitle>
          <CardDescription>
            Fill in your details below. We'll review your application and activate your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="af-email">Email</Label>
              <Input id="af-email" value={email} disabled className="bg-muted" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="af-name">Full Name <span className="text-destructive">*</span></Label>
              <Input
                id="af-name"
                placeholder="Your full name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                disabled={submitting}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="af-phone">Phone</Label>
                <Input
                  id="af-phone"
                  placeholder="+92 300 0000000"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  disabled={submitting}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="af-cnic">CNIC</Label>
                <Input
                  id="af-cnic"
                  placeholder="35202-1234567-1"
                  value={form.cnic}
                  onChange={(e) => setForm((f) => ({ ...f, cnic: e.target.value }))}
                  disabled={submitting}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Preferred Payment Method</Label>
              <Select
                value={form.paymentMethod}
                onValueChange={(v) => setForm((f) => ({ ...f, paymentMethod: v }))}
                disabled={submitting}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select method (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">Bank Transfer</SelectItem>
                  <SelectItem value="jazzcash">JazzCash</SelectItem>
                  <SelectItem value="easypaisa">EasyPaisa</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.paymentMethod && (
              <div className="space-y-1.5">
                <Label htmlFor="af-pd">Payment Details</Label>
                <Input
                  id="af-pd"
                  placeholder={
                    form.paymentMethod === "bank"
                      ? "Account number / IBAN"
                      : form.paymentMethod === "jazzcash" || form.paymentMethod === "easypaisa"
                      ? "Mobile wallet number"
                      : "Payment details"
                  }
                  value={form.paymentDetails}
                  onChange={(e) => setForm((f) => ({ ...f, paymentDetails: e.target.value }))}
                  disabled={submitting}
                />
              </div>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Submitting…</> : "Submit Application"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function PendingCard({ status }: { status?: string }) {
  const isPending = !status || status === "pending";
  const isSuspended = status === "suspended";
  const isRejected = status === "rejected";

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className={`p-3 rounded-full ${isSuspended || isRejected ? "bg-destructive/10" : "bg-amber-500/10"}`}>
              {isSuspended || isRejected
                ? <AlertCircle className="h-6 w-6 text-destructive" />
                : <Clock className="h-6 w-6 text-amber-500" />}
            </div>
          </div>
          <CardTitle className="text-2xl">
            {isPending ? "Application Under Review" : isSuspended ? "Account Suspended" : isRejected ? "Application Not Approved" : "Account Inactive"}
          </CardTitle>
          <CardDescription>
            {isPending
              ? "Your application is being reviewed. We'll notify you once it's approved."
              : isSuspended
              ? "Your affiliate account has been suspended. Please contact support for assistance."
              : isRejected
              ? "Your affiliate application was not approved. Please contact support for more information."
              : "Your affiliate account is not currently active."}
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-3">
          <Button className="w-full" asChild>
            <a href="mailto:support@edvixpro.com">Contact Support</a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const [applied, setApplied] = useState(false);

  const {
    data: affiliate,
    isLoading: isLoadingAffiliate,
    error: affiliateError,
  } = useGetAffiliateSelf({
    query: {
      enabled: isLoaded && !!isSignedIn,
      retry: false,
    },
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

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const errAny = affiliateError as any;
  const errStatus: number | null = errAny?.status ?? null;

  if (affiliateError) {
    if (errStatus === 404) {
      if (applied) {
        return <PendingCard status="pending" />;
      }
      return (
        <ApplyForm
          email={email}
          onApplied={() => {
            setApplied(true);
            queryClient.invalidateQueries({ queryKey: getGetAffiliateSelfQueryKey() });
          }}
        />
      );
    }

    const errBody: { status?: string } | undefined = errAny?.data;
    return <PendingCard status={errBody?.status} />;
  }

  if (affiliate && affiliate.status !== "approved") {
    return <PendingCard status={affiliate.status} />;
  }

  return <AppLayout>{children}</AppLayout>;
}
