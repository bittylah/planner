import type { Metadata, Viewport } from 'next';
import { Fraunces, DM_Sans, Caveat, Special_Elite, Courier_Prime } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/providers/app-providers';
import { PWAManager } from '@/components/pwa/pwa-manager';
import { AmbientProvider } from '@/components/ambient/ambient-context';
import { AmbientBackdrop } from '@/components/ambient/ambient-backdrop';
import { SoundProvider } from '@/components/sound/sound-context';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  variable: '--font-caveat',
  display: 'swap',
});

const specialElite = Special_Elite({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-typewriter',
  display: 'swap',
});

const courierPrime = Courier_Prime({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-courier-prime',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Daybloom — Personal Life Planner & Habit Tracker',
  description:
    'A cozy, illustrated personal life planner, habit tracker, wellness companion, meal planner, library, and finance journal.',
  applicationName: 'Daybloom',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Daybloom',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    shortcut: '/pwa-192x192.png',
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
    'format-detection': 'telephone=no',
  },
  openGraph: {
    title: 'Daybloom — Personal Life Planner & Habit Tracker',
    description:
      'A cozy, illustrated personal life planner, habit tracker, wellness companion, meal planner, library, and finance journal.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Daybloom — Personal Life Planner & Habit Tracker',
    description:
      'A cozy, illustrated personal life planner, habit tracker, wellness companion, meal planner, library, and finance journal.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F4EC' },
    { media: '(prefers-color-scheme: dark)', color: '#1C1B18' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${dmSans.variable} ${caveat.variable} ${specialElite.variable} ${courierPrime.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-cream text-ink antialiased" suppressHydrationWarning>
        <AppProviders>
          <SoundProvider>
            <AmbientProvider>
              <AmbientBackdrop />
              <PWAManager />
              {children}
            </AmbientProvider>
          </SoundProvider>
        </AppProviders>
      </body>
    </html>
  );
}
```[cite: 9]

After saving and pushing, redeploy on Vercel with **Use existing Build Cache** unchecked.
