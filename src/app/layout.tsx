import type { Metadata } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import AppProvider from "@/providers/AppProvider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Princelink Bundles | Prince K Ventures - Data Bundles Ghana",
  description: "Princelink Bundles by Prince K Ventures. Buy cheap MTN, Mashup, Telecel and AirtelTigo data bundles in Ghana. No account needed. Secure Paystack checkout. Data delivered in minutes.",
  keywords: ["princelink", "princelink bundles", "prince k ventures", "data bundles ghana", "buy MTN data", "mashup bundles", "telecel data", "airteltigo data"],
  metadataBase: new URL("https://princelinkbundles.com"),
  alternates: { canonical: "https://princelinkbundles.com" },
  robots: { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "512x512" },
  },
  openGraph: {
    title: "Princelink Bundles | Prince K Ventures",
    description: "Buy MTN, Mashup, Telecel and AirtelTigo bundles in Ghana. No account. 60-second checkout.",
    url: "https://princelinkbundles.com",
    siteName: "Princelink Bundles",
    images: [{ url: "/og-image.png", width: 1024, height: 1024, alt: "Princelink Bundles" }],
    locale: "en_GH",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Princelink Bundles | Prince K Ventures",
    description: "Buy MTN, Mashup, Telecel and AirtelTigo bundles in Ghana. No account. 60-second checkout.",
    images: ["/og-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full" style={{ background: "var(--background)", color: "var(--foreground)" }}>
        <AppProvider>
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
