import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Studio - AI Video Production Platform",
  description: "Create professional videos with AI-powered scene planning, narration, footage selection, and editing",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
