import type { Metadata } from "next";
import { YC27_CAMP } from "@/lib/camps/yc27";
import {
  Averia_Serif_Libre,
  Geist,
  Geist_Mono,
  Inter,
  Pacifico,
  Tiro_Telugu,
} from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { Navbar } from "@/components/Navbar";
import { Analytics } from "@vercel/analytics/react";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Public site type: Averia Serif Libre (soft, hand-made serif for headings),
// Inter (text), Tiro Telugu (Telugu, drawn to sit beside Latin serifs).
const averia = Averia_Serif_Libre({
  variable: "--font-averia",
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  style: ["normal", "italic"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const tiroTelugu = Tiro_Telugu({
  variable: "--font-tiro",
  subsets: ["telugu"],
  weight: "400",
});

const pacifico = Pacifico({
  variable: "--font-pacifico",
  subsets: ["latin"],
  weight: "400",
});

const siteTitle = `YESCA Youth Camp 2027 – ${YC27_CAMP.theme}`;
const siteDescription = `Join YESCA Youth Camp 2027, ${YC27_CAMP.dateLabel}, at ${YC27_CAMP.venue}, ${YC27_CAMP.location}. Theme: ${YC27_CAMP.theme} ${YC27_CAMP.themeTelugu}`;

export const metadata: Metadata = {
  metadataBase: new URL('https://www.yescateam.com'),
  title: siteTitle,
  description: siteDescription,
  keywords: ['YESCA Team', 'Youth Evangelistic Soldiers of Christian Assemblies', 'Youth Camp 2027', 'YC27', 'In His Footsteps', 'Christian Youth Camp', 'Kurnool'],
  authors: [{ name: 'YESCA Team' }],
  openGraph: {
    title: siteTitle, description: siteDescription, url: 'https://www.yescateam.com', siteName: 'YESCA Team',
    images: [{ url: '/images/logo.png', alt: 'YESCA Team logo' }], locale: 'en_IN', type: 'website',
  },
  twitter: { card: 'summary', title: siteTitle, description: siteDescription, images: ['/images/logo.png'] },
  robots: { index: true, follow: true },
  alternates: { canonical: 'https://www.yescateam.com' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${pacifico.variable} ${averia.variable} ${inter.variable} ${tiroTelugu.variable} font-[DIN_Pro,Arial,sans-serif] antialiased`}
      >
        <ThemeProvider 
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          storageKey="yesca-theme"
          disableTransitionOnChange
        >
          <Navbar />
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
