import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { Inter, Noto_Naskh_Arabic } from "next/font/google";
import { Toaster } from "sonner";
import { DictionaryProvider } from "@/components/dictionary-provider";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getDictionary, isRtl } from "@/lib/dictionary";
import type { Lang } from "@/lib/types";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoUrdu = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-urdu",
  display: "swap",
});

async function readLang(): Promise<Lang> {
  const store = await cookies();
  return store.get("pani_aya_lang")?.value === "ur" ? "ur" : "en";
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await readLang();
  const dict = getDictionary(lang);
  return {
    title: dict.meta.siteTitle,
    description: dict.meta.siteDescription,
    applicationName: dict.meta.appName,
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const lang = await readLang();
  const dict = getDictionary(lang);
  const rtl = isRtl(lang);
  return (
    <html lang={lang} dir={rtl ? "rtl" : "ltr"} className={`${inter.variable} ${notoUrdu.variable}`}>
      <head>
        <meta name="theme-color" content="#0b5563" />
      </head>
      <body className="flex min-h-screen flex-col bg-paper text-ink antialiased">
        <DictionaryProvider lang={lang} dict={dict}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-teal focus:px-4 focus:py-2 focus:text-white"
          >
            {dict.nav.skipToContent}
          </a>
          <Header />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <Footer />
          <Toaster position="top-center" richColors closeButton toastOptions={{ duration: 3200 }} />
        </DictionaryProvider>
      </body>
    </html>
  );
}
