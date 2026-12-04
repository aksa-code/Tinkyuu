import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tinkyu | Budgeting Bersama",
  description:
    "Ruang kerja budgeting bersama untuk berdua: catat transaksi, atur batas kategori, pantau laporan, dan wujudkan goals bersama.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Apply stored theme before first paint to prevent a light/dark flash.
const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem("tinkyu-color-scheme");
    var meta = document.querySelector('meta[name="color-scheme"]');
    var scheme = stored === "light" || stored === "dark" ? stored : "light dark";
    if (meta) meta.setAttribute("content", scheme);
    var resolved = stored === "dark" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
    document.documentElement.dataset.theme = resolved;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="antialiased">
        <a href="#main-content" className="skip-link">
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
