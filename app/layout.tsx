import { GeistSans } from 'geist/font/sans';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';
import HeaderBreadcrumbs from '@/components/app-bar/HeaderBreadcrumbs';
import {
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/sidebar/app-sidebar';
import { AppBanner } from '@/components/AppBanner';
import { VisitAnalytics } from '@/components/analytics/VisitAnalytics';
import { AuthRecovery } from '@/components/auth/AuthRecovery';
import { HideOnAuthPages } from '@/components/auth/HideOnAuthPages';
import { RecoilProvider } from './recoil/recoil-provider';
import { RealtimeProvider } from './recoil/providers/RealtimeProvider';
import { ClientAuthProvider } from './recoil/providers/ClientAuthProvider';
import { DarkModeProvider } from '@/components/theme/DarkModeProvider';
import { themeScript } from './recoil/darkMode/theme';
import { DarkModeHydrationGuard } from '@/components/theme/DarkModeHydrationGuard';
import GTProviderClient from './general-translation/GTProviderClient';

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : 'http://localhost:3000';

export const metadata = {
  metadataBase: new URL(defaultUrl),
  title: {
    template: '%s | Training Court',
    default: 'Training Court',
  },
  description: 'Your favorite PTCG testing companion.',
  // Shows Safari's App Store banner on iPhone and iPad, like the marketing site.
  itunes: { appId: '6845843711' },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
     <html lang="en" className={GeistSans.className} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className='bg-background text-foreground'>
        <RecoilProvider>
          <ClientAuthProvider>
            <GTProviderClient>
              <RealtimeProvider>
                <DarkModeHydrationGuard>
                  <DarkModeProvider />

                  <SidebarProvider>
                    <HideOnAuthPages>
                      <AppSidebar />
                    </HideOnAuthPages>
                    <main className='min-h-screen h-full w-full min-w-0'>
                      <AppBanner />
                      <HideOnAuthPages>
                        <header className='sticky top-0 z-50 flex flex-col gap-2 bg-white dark:bg-zinc-900'>
                          <div className='flex px-4 py-4 gap-4 items-center'>
                            <SidebarTrigger />
                            <HeaderBreadcrumbs />
                          </div>
                        </header>
                      </HideOnAuthPages>
                      <div className='flex flex-col items-center h-full'>
                        <div className='flex flex-col p-4 gap-6 w-full h-full'>
                          <AuthRecovery />
                          {children}
                        </div>
                      </div>
                      <Toaster />
                      <Analytics />
                      <VisitAnalytics />
                      <SpeedInsights />
                    </main>
                  </SidebarProvider>

                </DarkModeHydrationGuard>
              </RealtimeProvider>
            </GTProviderClient>
          </ClientAuthProvider>
        </RecoilProvider>
      </body>
    </html>
  );
}
