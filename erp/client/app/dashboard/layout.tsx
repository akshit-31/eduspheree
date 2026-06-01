'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { Sidebar } from '@/components/layout/sidebar';
import { MobileSidebar } from '@/components/layout/mobile-sidebar';
import { Header } from '@/components/layout/header';
import { TopAnnouncementBar } from '@/components/layout/TopAnnouncementBar';
import { Loader2, PanelLeftClose, PanelLeftOpen, AlertTriangle } from 'lucide-react';
import { subscriptionAPI, SubscriptionStatus } from '@/lib/api/subscription';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    if (isAuthenticated) {
      subscriptionAPI.getStatus().then(setSubStatus);
    }
  }, [isAuthenticated]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background/95 backdrop-blur-sm">
      <TopAnnouncementBar />
      
      {subStatus && (!subStatus.active || subStatus.daysRemaining <= 7) && (
        <div className={`w-full p-2 text-center text-sm font-medium text-white ${!subStatus.active || subStatus.daysRemaining <= 0 ? 'bg-red-600' : 'bg-yellow-600'}`}>
          <span className="flex items-center justify-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            {!subStatus.active || subStatus.daysRemaining <= 0 
              ? 'Your school subscription has expired. Please contact the administrator to renew.' 
              : `Your school subscription will expire in ${subStatus.daysRemaining} days. Please renew soon.`}
          </span>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden relative">
        {/* Desktop sidebar with collapse support */}
        <div className="hidden lg:flex flex-col">
          <Sidebar className="flex transition-opacity duration-500 ease-in-out" />
        </div>

        {/* Sidebar toggle button — tabs on the edge of sidebar */}
        <MobileSidebar open={isMobileMenuOpen} setOpen={setIsMobileMenuOpen} />

        <div className="flex flex-1 flex-col overflow-hidden w-full max-w-full">
          <Header onMenuClick={() => setIsMobileMenuOpen(true)} className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b shadow-sm" />
          <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50/20 dark:bg-slate-900/10 custom-scrollbar scroll-smooth">{children}</main>
        </div>
      </div>
    </div>
  );
}
