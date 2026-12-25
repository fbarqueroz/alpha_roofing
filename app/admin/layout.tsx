import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import "./admin.css";

const oswald = Oswald({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-oswald" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Owner portal", template: "%s · Alpha Roofing" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#0d151e" };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${oswald.variable} ${inter.variable}`}>
      <body className="adm">{children}</body>
    </html>
  );
}
