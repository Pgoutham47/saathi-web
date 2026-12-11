import type { Metadata } from "next";
import { LANDING } from "@/i18n/landing-messages";
import { Landing } from "./landing";

export const metadata: Metadata = {
  title: LANDING.en.meta.title,
  description: LANDING.en.meta.description,
  openGraph: { title: LANDING.en.meta.title, description: LANDING.en.meta.description, type: "website", locale: "en_IN" },
};

/** The public front page. Choosing a language and signing in live at /start and /sign-in. */
export default function HomePage() {
  return <Landing />;
}
