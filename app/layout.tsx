import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Dynamic QR Generator - free QR codes, no visitor tracking",
  description:
    "Make styled QR codes for links, Wi-Fi, email and contacts, download PNG or SVG, and create a dynamic QR whose destination you can change later, with a total scan count.",
  openGraph: {
    title: "Dynamic QR Generator",
    description:
      "Free QR codes for links, Wi-Fi, email and contacts. Make one dynamic: change where it points later and see how many times it was scanned.",
    url: "https://dynamic-qr-gen-zeta.vercel.app/",
    siteName: "Dynamic QR Generator",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Dynamic QR Generator",
    description: "Free QR codes you can edit later, with a total scan count.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved theme before first paint so there's no flash of the wrong mode. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('qr_pro_theme');var el=document.documentElement;if(t==='light'){el.classList.remove('dark');}else{el.classList.add('dark');}}catch(e){}`,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
