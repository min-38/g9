import type { Metadata } from "next";
import localFont from "next/font/local";

// 한·영 UI 공용 글꼴. 자체 호스팅(외부 요청 없음)
const sans = localFont({
  src: "../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-sans",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: "g9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={sans.variable}>
      <body
        style={{
          margin: 0,
          background: "#000",
          color: "#fff",
          fontFamily: "var(--font-sans), system-ui, sans-serif",
        }}
      >
        {children}
      </body>
    </html>
  );
}
