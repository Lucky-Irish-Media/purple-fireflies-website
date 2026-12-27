import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import NavbarServer from "@/components/NavbarServer";
import FooterWrapper from "@/components/FooterWrapper";

export const dynamic = "force-dynamic";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Purple Fireflies",
  description:
    "Purple Fireflies is a volunteer-run nonprofit in Athens County, Ohio delivering meals, observing for first-amendment rights, and stocking neighbors' shelves",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <NavbarServer />
        <main className="flex-1">
          {children}
        </main>
        <FooterWrapper />
      </body>
    </html>
  );
}
