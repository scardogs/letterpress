import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Ultra } from "next/font/google";
import Link from "next/link";
import "./globals.css";

// Franklin Gothic was the jobbing printer's everyday sans. Ultra is also in the type case.
const franklin = Libre_Franklin({ variable: "--font-franklin", subsets: ["latin"] });
const ultra = Ultra({ variable: "--font-ultra", weight: "400", subsets: ["latin"] });

function siteUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  return new URL(host ? `https://${host}` : "http://localhost:3300");
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "Out of Sorts: a letterpress studio in your browser", template: "%s | Out of Sorts" },
  description: "Set wood type on the bed of a press, choose your inks and pull a real-looking print. A fictional studio.",
};
export const viewport: Viewport = { themeColor: "#a3b5a8" };

const NAV = [["/", "Press"], ["/#prints", "Prints"], ["/type", "Type"]] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${franklin.variable} ${ultra.variable}`} data-scroll-behavior="smooth">
      <body className="flex min-h-svh flex-col">
        <a href="#main" className="sr-only z-50 bg-ink px-4 py-2 text-sheet focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
        <header className="mx-auto flex w-full max-w-[96rem] items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <Link href="/" className="font-poster text-lg leading-none whitespace-nowrap sm:text-xl">Out of Sorts</Link>
          <nav aria-label="Main" className="flex">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className="flex h-11 items-center px-2.5 font-semibold underline-offset-4 hover:underline sm:px-4">{label}</Link>
            ))}
          </nav>
        </header>
        <main id="main" className="flex-1">{children}</main>
        <footer className="bg-ink text-sheet">
          <div className="mx-auto flex max-w-[96rem] flex-wrap justify-between gap-x-12 gap-y-4 px-4 py-10 text-sm leading-relaxed sm:px-8">
            <p className="max-w-prose">Out of Sorts is a fictional studio, made as a portfolio project. Nothing here is for sale.</p>
            <p className="max-w-prose">Type is cut from three open fonts: League Gothic and Sancreek (SIL Open Font License) and Ultra (Apache License 2.0).</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
