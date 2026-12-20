import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

// A fonte é baixada no build e servida pelo próprio app (sem depender do Google no celular do cliente).
const fonte = Schibsted_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800", "900"], variable: "--fonte", display: "swap" });

export const metadata: Metadata = {
  title: "Cartão Fidelidade",
  description: "Cartão fidelidade na carteira do celular",
  appleWebApp: { capable: true, title: "Fidelidade", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#123c8c" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1f4d" },
  ],
};

// Aplica o tema salvo (claro/escuro) antes de pintar a página, sem piscar.
const scriptTema = `try{var t=localStorage.getItem('tema');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'escuro':'claro';document.documentElement.dataset.tema=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={fonte.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: scriptTema }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
