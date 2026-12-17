import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { Inter, Instrument_Serif } from "next/font/google";

import "./globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

const display = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin", "latin-ext"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Fotofolder — wrzuć folder, wyślij link",
  description:
    "Wrzuć całe foldery ze zdjęciami jednym przesunięciem, a inni pobiorą je jednym kliknięciem. Bez logowania.",
  openGraph: {
    title: "Fotofolder",
    description: "Wrzuć folder ze zdjęciami, wyślij link, reszta pobiera jednym kliknięciem.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pl" className={`${inter.variable} ${display.variable}`}>
      <body className="min-h-screen bg-white font-sans text-ink antialiased">
        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-40 border-b border-hair bg-white/85 backdrop-blur-md">
            <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
              <Link href="/" className="group flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-ink">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </span>
                <span className="display-tight text-[1.35rem] leading-none">
                  Fotofolder
                </span>
              </Link>
              <nav className="flex items-center gap-1.5 text-sm">
                <Link
                  href="/#foldery"
                  className="hidden rounded-full px-4 py-2 text-muted transition-colors hover:bg-hair/70 hover:text-ink sm:inline-block"
                >
                  Foldery
                </Link>
                <Link
                  href="/#jak-to-dziala"
                  className="hidden rounded-full px-4 py-2 text-muted transition-colors hover:bg-hair/70 hover:text-ink sm:inline-block"
                >
                  Jak to działa
                </Link>
                <Link
                  href="/#dodaj"
                  className="rounded-full bg-ink px-5 py-2.5 text-white transition-opacity hover:opacity-80"
                >
                  Dodaj zdjęcia
                </Link>
              </nav>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          <footer className="border-t border-hair">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0">
                Fotofolder · zdjęcia zostają na Twoim serwerze, linki są publiczne
              </p>
              <p className="m-0">Zrobione z myślą o rodzinnych archiwach 🤍</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
