import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "Claude Trader",
  description: "AI trading agent — researches, decides, trades, journals",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body className="min-h-screen pb-24">
        <main className="max-w-3xl mx-auto">{children}</main>
        <Nav />
      </body>
    </html>
  );
}
