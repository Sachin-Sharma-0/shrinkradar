import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShrinkRadar",
  description: "D2C and B2B pricing intelligence powered by Bright Data/Sachin Sharma",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-bg-base text-ink">
        {children}
      </body>
    </html>
  );
}
