import { useState } from "react";
import { Link, useLocation } from "wouter";
import { UserButton } from "@clerk/react";
import {
  LayoutDashboard,
  Link as LinkIcon,
  Users,
  BadgeDollarSign,
  Wallet,
  Settings,
  Menu,
  FolderOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Referral Link", href: "/referral", icon: LinkIcon },
  { name: "My Leads", href: "/leads", icon: Users },
  { name: "Commissions", href: "/commissions", icon: BadgeDollarSign },
  { name: "Wallet",     href: "/wallet",     icon: Wallet },
  { name: "Resources",  href: "/resources",  icon: FolderOpen },
  { name: "Profile",    href: "/profile",    icon: Settings },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const NavLinks = () => (
    <>
      {navigation.map((item) => {
        const isActive = location === item.href;
        return (
          <Link key={item.name} href={item.href}>
            <div
              data-testid={`nav-${item.name.toLowerCase().replace(" ", "-")}`}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-primary ${
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted"
              }`}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <item.icon className="h-4 w-4" />
              {item.name}
            </div>
          </Link>
        );
      })}
    </>
  );

  return (
    <div className="flex min-h-[100dvh] w-full bg-muted/40">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 flex-col border-r bg-background lg:flex">
        <div className="flex h-14 items-center border-b px-6">
          <Link href="/">
            <div className="flex items-center gap-2 font-semibold text-primary">
              <BadgeDollarSign className="h-6 w-6" />
              <span>EdvixPro Affiliate</span>
            </div>
          </Link>
        </div>
        <div className="flex-1 overflow-auto py-4">
          <nav className="grid gap-1 px-4 text-sm font-medium">
            <NavLinks />
          </nav>
        </div>
        <div className="border-t p-4">
          <div className="flex items-center gap-3">
            <UserButton afterSignOutUrl="/" />
            <div className="flex flex-col">
              <span className="text-sm font-medium">My Account</span>
              <span className="text-xs text-muted-foreground">Manage profile</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile/Tablet Content */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center gap-4 border-b bg-background px-4 lg:px-6">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="shrink-0 lg:hidden" data-testid="button-mobile-menu">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col w-64 p-0">
              <div className="flex h-14 items-center border-b px-6">
                <div className="flex items-center gap-2 font-semibold text-primary">
                  <BadgeDollarSign className="h-6 w-6" />
                  <span>EdvixPro Affiliate</span>
                </div>
              </div>
              <div className="flex-1 overflow-auto py-4">
                <nav className="grid gap-1 px-4 text-sm font-medium">
                  <NavLinks />
                </nav>
              </div>
              <div className="border-t p-4">
                <div className="flex items-center gap-3">
                  <UserButton afterSignOutUrl="/" />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">My Account</span>
                    <span className="text-xs text-muted-foreground">Manage profile</span>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>
          <div className="flex-1 lg:hidden">
            <div className="flex items-center gap-2 font-semibold text-primary">
              <BadgeDollarSign className="h-5 w-5" />
              <span>EdvixPro Affiliate</span>
            </div>
          </div>
          <div className="flex items-center gap-4 lg:hidden">
             <UserButton afterSignOutUrl="/" />
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
