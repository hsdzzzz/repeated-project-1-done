import type { Metadata } from "next";
import "./globals.css";
import PikachuProvider from "@/components/pikachu/PikachuProvider";

export const metadata: Metadata = {
  title: "音视频链路生成直播工具",
  description: "AI智能设计、设备库管理、链路预警的一体化解决方案",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full">
      <body className="h-full font-sans antialiased">
        {children}
        <PikachuProvider />
      </body>
    </html>
  );
}
