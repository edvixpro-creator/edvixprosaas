import { useGetAffiliateSelf, getGetAffiliateSelfQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QRCodeCanvas } from "qrcode.react";
import { Copy, Share2, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Referral() {
  const { data: affiliate } = useGetAffiliateSelf({
    query: { queryKey: getGetAffiliateSelfQueryKey() }
  });
  const { toast } = useToast();

  if (!affiliate) return null;

  const referralUrl = `https://edvixpro.com/r/${affiliate.referralCode}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(referralUrl);
    toast({
      title: "Copied!",
      description: "Referral link copied to clipboard.",
    });
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=Check out EdvixPro School ERP: ${referralUrl}`, "_blank");
  };

  const shareEmail = () => {
    window.open(`mailto:?subject=EdvixPro School ERP&body=Check out EdvixPro School ERP: ${referralUrl}`, "_blank");
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Referral Link</h1>
        <p className="text-muted-foreground">Share this link to earn 10% lifetime recurring commissions.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Unique Link</CardTitle>
          <CardDescription>Anyone who signs up using this link will be tracked as your referral.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex space-x-2">
            <Input readOnly value={referralUrl} className="flex-1" />
            <Button onClick={copyToClipboard} data-testid="button-copy-link">
              <Copy className="h-4 w-4 mr-2" />
              Copy
            </Button>
          </div>
          
          <div className="flex flex-col items-center justify-center p-6 border rounded-lg bg-muted/10 space-y-4">
            <div className="bg-white p-4 rounded-xl shadow-sm">
              <QRCodeCanvas value={referralUrl} size={200} />
            </div>
            <p className="text-sm font-medium text-muted-foreground">Scan to open referral link</p>
          </div>

          <div className="flex space-x-4 pt-4">
            <Button variant="outline" className="flex-1" onClick={shareWhatsApp} data-testid="button-share-whatsapp">
              <Share2 className="h-4 w-4 mr-2" />
              Share on WhatsApp
            </Button>
            <Button variant="outline" className="flex-1" onClick={shareEmail} data-testid="button-share-email">
              <Mail className="h-4 w-4 mr-2" />
              Share via Email
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
