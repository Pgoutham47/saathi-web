"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo, buttonClass } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import { LANDING } from "@/i18n/landing-messages";
import { LANGUAGE_NAMES, LANGUAGE_ORDER } from "@/i18n/messages";
import { getMe } from "@/lib/api";
import { PREFILL_PHONE_KEY, nextScreen } from "@/lib/routing";

/** The 10 digits of an Indian mobile number, or null. Sign-in and the API check again. */
function tenDigits(input: string) {
  const digits = input.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Outline icons, one stroke weight, drawn on a 24-unit grid. */
const ICONS = {
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6M9 16h3",
  stack: "M4 7l8-4 8 4-8 4-8-4zM4 12l8 4 8-4M4 17l8 4 8-4",
  chat: "M4 5h16v11H8l-4 4V5zM8 9h8M8 12h5",
  scale: "M12 3v18M5 7h14M5 7l-3 7a4 4 0 0 0 6 0L5 7zM19 7l-3 7a4 4 0 0 0 6 0l-3-7M8 21h8",
  wallet: "M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zM3 7l2-3h11M16 14h2",
  doc: "M6 3h8l4 4v14H6V3zM14 3v4h4M9 13l2 2 4-4",
  send: "M4 12l16-8-6 16-3-7-7-1z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  group: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6",
  hand: "M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 14a1.5 1.5 0 0 1 2.5-1.7L7 14",
  network: "M12 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM19 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM12 8v4M12 12l-5.5 4.5M12 12l5.5 4.5",
  bank: "M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18",
  building: "M4 21V5l8-2v18M12 8h8v13M8 8v.01M8 12v.01M8 16v.01M16 12v.01M16 16v.01M2 21h20",
  gift: "M4 11h16v10H4V11zM3 7h18v4H3V7zM12 7v14M12 7S10.5 3 8 3a2 2 0 0 0 0 4h4zM12 7s1.5-4 4-4a2 2 0 0 1 0 4h-4z",
  check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  balance: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3zM9 12l2 2 4-4",
  india: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  voice: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  ruler: "M4 14l10-10 6 6-10 10-6-6zM8 10l2 2M11 7l2 2M14 4l2 2",
  ear: "M7 9a5 5 0 1 1 10 0c0 3-3 4-3 7a3 3 0 0 1-5.5 1.7M10 9a2 2 0 1 1 4 0",
  chart: "M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6",
  x: "M6 6l12 12M18 6L6 18",
  menu: "M4 7h16M4 12h16M4 17h16",
  arrow: "M5 12h14M13 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
} as const;

function Icon({ name, className = "size-6", strokeWidth = 1.8 }: { name: keyof typeof ICONS; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

const NAV = ["problem", "how", "lenders", "building", "faq"] as const;

/** The public front page: what Saathi is, the problem, how it works, how it's built, and a way in on every screen. */
export function Landing() {
  const { language, setLanguage } = useLanguage();
  const copy = LANDING[language];
  const router = useRouter();
  const [home, setHome] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showSticky, setShowSticky] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const finalRef = useRef<HTMLElement>(null);

  // Someone already signed in gets a button to their own pages instead of "Start free".
  useEffect(() => {
    getMe()
      .then((me) => me && setHome(nextScreen(me)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The phone-only "Start free" bar shows once the hero is gone, and hides again over the closing call to action.
  useEffect(() => {
    const hero = heroRef.current;
    const final = finalRef.current;
    if (!hero || !final) return;
    const seen = new Map<Element, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target, entry.isIntersecting);
      setShowSticky(!seen.get(hero) && !seen.get(final));
    });
    observer.observe(hero);
    observer.observe(final);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const startHref = home ?? "/sign-in";
  const startLabel = home ? copy.nav.open : copy.nav.start;

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header
        className={`sticky top-0 z-40 transition-[background-color,box-shadow,border-color] duration-200 ${
          scrolled || menuOpen ? "border-b border-line bg-white/95 shadow-card backdrop-blur" : "border-b border-transparent bg-brand"
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-5">
          <Link href="/" className={`flex items-center gap-2.5 rounded-lg text-xl font-bold tracking-tight ${scrolled || menuOpen ? "text-brand" : "text-white"}`}>
            {scrolled || menuOpen ? <Logo size={32} /> : <LightLogo />}
            {copy.mock.agent}
          </Link>

          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 xl:flex">
            {NAV.map((id) => (
              <a
                key={id}
                href={`#${id}`}
                className={`rounded-lg px-3 py-2 text-[15px] font-medium whitespace-nowrap transition-colors ${scrolled ? "text-ink-soft hover:bg-ink/5 hover:text-ink" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
              >
                {copy.nav[id]}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <LanguagePills value={language} onChange={setLanguage} dark={!scrolled && !menuOpen} className="hidden sm:flex" />
            {!home && (
              <Link
                href="/sign-in"
                className={`hidden rounded-xl px-3.5 py-2 text-[15px] font-semibold transition-colors md:inline-flex ${scrolled ? "text-brand hover:bg-brand-tint" : "text-white hover:bg-white/10"}`}
              >
                {copy.nav.signIn}
              </Link>
            )}
            <Link
              href={startHref}
              className={`hidden min-h-10 items-center rounded-xl px-4 text-[15px] font-semibold whitespace-nowrap shadow-card transition-colors sm:inline-flex ${
                scrolled || menuOpen ? "bg-brand text-white hover:bg-brand-dark" : "bg-white text-brand hover:bg-brand-tint"
              }`}
            >
              {startLabel}
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="landing-menu"
              aria-label={menuOpen ? copy.nav.close : copy.nav.menu}
              className={`flex size-11 items-center justify-center rounded-xl xl:hidden ${scrolled || menuOpen ? "text-ink hover:bg-ink/5" : "text-white hover:bg-white/10"}`}
            >
              <Icon name={menuOpen ? "x" : "menu"} />
            </button>
          </div>
        </div>

        {menuOpen && (
          <div id="landing-menu" className="animate-pop-in border-t border-line bg-white px-5 pt-3 pb-6 xl:hidden">
            <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-col">
              {NAV.map((id) => (
                <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-3 text-lg font-medium text-ink hover:bg-paper">
                  {copy.nav[id]}
                </a>
              ))}
            </nav>
            <div className="mx-auto mt-4 flex max-w-6xl flex-col gap-3">
              <LanguagePills value={language} onChange={setLanguage} className="flex sm:hidden" stretch />
              <Link href={startHref} className={buttonClass("primary", "lg")}>
                {startLabel}
              </Link>
              {!home && (
                <Link href="/sign-in" className={buttonClass("secondary", "lg")}>
                  {copy.nav.signIn}
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* ── Hero ──────────────────────────────────────────────── */}
        <section ref={heroRef} className="relative -mt-16 overflow-hidden bg-brand pt-16 text-white">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_10%,rgb(159_216_196/0.22),transparent_60%),radial-gradient(40rem_24rem_at_0%_100%,rgb(8_69_54/0.9),transparent_70%)]" />
          <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -top-24 -right-40 w-[46rem] opacity-[0.09]" fill="none" stroke="#fff" strokeWidth="1.2">
            <circle cx="200" cy="200" r="70" />
            <circle cx="200" cy="200" r="115" />
            <circle cx="200" cy="200" r="160" />
            <circle cx="200" cy="200" r="198" />
          </svg>

          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pt-10 pb-20 md:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28">
            <div className="flex flex-col gap-6">
              <span className="inline-flex items-center gap-2 self-start rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/20 ring-inset">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#9fd8c4] opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-[#9fd8c4]" />
                </span>
                {copy.hero.eyebrow}
              </span>
              <h1 className="text-[2.5rem] leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl lg:text-[3.6rem]">{copy.hero.title}</h1>
              <p className="max-w-xl text-lg leading-relaxed text-white/85 sm:text-xl">{copy.hero.lead}</p>

              {home ? (
                <Link href={home} className={`${buttonClass("secondary", "lg", false)} self-start border-white bg-white`}>
                  {copy.nav.open} →
                </Link>
              ) : (
                <PhoneStart copy={copy.hero} onStart={() => router.push("/sign-in")} />
              )}

              <a href="#how" className="inline-flex items-center gap-1.5 self-start rounded-lg font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline">
                {copy.hero.secondary}
                <Icon name="arrow" className="size-4" strokeWidth={2.2} />
              </a>

              <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-[15px] text-white/85">
                {copy.hero.chips.map((chip) => (
                  <li key={chip} className="flex items-center gap-2">
                    <Icon name="check" className="size-5 text-[#9fd8c4]" strokeWidth={2} />
                    {chip}
                  </li>
                ))}
              </ul>
            </div>

            <PhoneMock copy={copy.mock} />
          </div>
        </section>

        {/* ── The problem ───────────────────────────────────────── */}
        <Section id="problem" tone="white">
          <SectionHead kicker={copy.problem.kicker} title={copy.problem.title} lead={copy.problem.lead} />
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line lg:grid-cols-4">
            {copy.problem.stats.map((stat) => (
              <div key={stat.value} className="flex flex-col gap-2 bg-white p-5 sm:p-7">
                <span className="text-3xl font-bold tracking-tight text-brand tabular sm:text-4xl">{stat.value}</span>
                <span className="text-[15px] leading-snug text-ink-soft">{stat.label}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              {copy.problem.pains.map((pain, i) => (
                <div key={pain.title} className="flex gap-4 rounded-2xl border border-line bg-paper/60 p-5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand shadow-card ring-1 ring-line">
                    <Icon name={(["search", "receipt", "stack"] as const)[i]} />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="font-semibold">{pain.title}</h3>
                    <p className="text-[15px] text-ink-soft">{pain.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-5 rounded-3xl bg-ink p-6 text-white sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">{copy.problem.costTitle}</h3>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[13px] font-semibold text-white/80">{copy.problem.costTag}</span>
              </div>
              <div className="flex flex-col gap-2 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 ring-inset">
                <span className="text-[15px] text-white/75">{copy.problem.costA}</span>
                <span className="text-3xl font-bold tracking-tight text-[#ffb4a8] tabular">{copy.problem.costAValue}</span>
                <span aria-hidden className="mt-1 h-2 w-full rounded-full bg-[#ffb4a8]" />
              </div>
              <div className="flex flex-col gap-2 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 ring-inset">
                <span className="text-[15px] text-white/75">{copy.problem.costB}</span>
                <span className="text-3xl font-bold tracking-tight text-[#9fd8c4] tabular">{copy.problem.costBValue}</span>
                <span aria-hidden className="mt-1 h-2 w-[33%] rounded-full bg-[#9fd8c4]" />
              </div>
              <p className="text-[15px] text-white/75">{copy.problem.costNote}</p>
            </div>
          </div>
        </Section>

        {/* ── Two paths ─────────────────────────────────────────── */}
        <Section id="paths" tone="paper">
          <SectionHead kicker={copy.paths.kicker} title={copy.paths.title} />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {[
              { path: copy.paths.scheme, icon: "gift" as const, accent: "bg-brand text-white" },
              { path: copy.paths.bank, icon: "bank" as const, accent: "bg-ink text-white" },
            ].map(({ path, icon, accent }) => (
              <div key={path.title} className="flex flex-col gap-5 rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
                <span className={`flex size-12 items-center justify-center rounded-2xl ${accent}`}>
                  <Icon name={icon} />
                </span>
                <div className="flex flex-col gap-2">
                  <h3 className="text-2xl font-bold tracking-tight">{path.title}</h3>
                  <p className="text-ink-soft">{path.text}</p>
                </div>
                <ul className="mt-auto flex flex-col gap-2.5 border-t border-line pt-5">
                  {path.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-[15px]">
                      <Icon name="check" className="mt-0.5 size-5 text-brand" strokeWidth={2} />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mx-auto mt-8 max-w-2xl rounded-2xl border border-brand/15 bg-brand-tint px-5 py-4 text-center font-medium text-ink">{copy.paths.shared}</p>
        </Section>

        {/* ── How it works ──────────────────────────────────────── */}
        <Section id="how" tone="white">
          <SectionHead kicker={copy.how.kicker} title={copy.how.title} />
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {copy.how.steps.map((step, i) => (
              <li key={step.title} className="group relative flex flex-col gap-3 rounded-3xl border border-line bg-white p-6 shadow-card transition-shadow hover:shadow-raised">
                <div className="flex items-center justify-between">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                    <Icon name={(["chat", "scale", "wallet", "ruler", "doc", "send"] as const)[i]} />
                  </span>
                  <span className="text-5xl font-bold tracking-tighter text-line tabular">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-[15px] text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex justify-center">
            <Link href={startHref} className={`${buttonClass("primary", "lg", false)} px-7`}>
              {startLabel} →
            </Link>
          </div>
        </Section>

        {/* ── The agent ─────────────────────────────────────────── */}
        <section id="agent" className="scroll-mt-16 bg-brand-dark text-white">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-20 sm:py-24 xl:grid-cols-[0.9fr_1.1fr]">
            <div className="flex flex-col gap-4">
              <Kicker light>{copy.agent.kicker}</Kicker>
              <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{copy.agent.title}</h2>
              <p className="text-lg text-white/80">{copy.agent.lead}</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="flex flex-col gap-4 rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/10 ring-inset">
                <h3 className="font-semibold text-[#9fd8c4]">{copy.agent.doesTitle}</h3>
                <ul className="flex flex-col gap-3">
                  {copy.agent.does.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[15px] text-white/90">
                      <Icon name="check" className="mt-0.5 size-5 text-[#9fd8c4]" strokeWidth={2} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-4 rounded-3xl bg-white p-6 text-ink">
                <h3 className="font-semibold text-danger">{copy.agent.neverTitle}</h3>
                <ul className="flex flex-col gap-3">
                  {copy.agent.never.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[15px]">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
                        <Icon name="x" className="size-3" strokeWidth={3} />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ── Proof of income ───────────────────────────────────── */}
        <Section id="income" tone="paper">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              <SectionHead kicker={copy.income.kicker} title={copy.income.title} lead={copy.income.lead} align="left" />
              <ul className="grid gap-3 sm:grid-cols-2">
                {copy.income.checks.map((check) => (
                  <li key={check} className="flex items-start gap-2.5 rounded-xl bg-white px-4 py-3 text-[15px] shadow-card ring-1 ring-line">
                    <Icon name="balance" className="mt-0.5 size-5 text-brand" />
                    {check}
                  </li>
                ))}
              </ul>
              <p className="text-[15px] text-ink-soft">{copy.income.limits}</p>
            </div>

            <div className="relative">
              <div aria-hidden className="absolute -inset-4 rotate-2 rounded-[2rem] bg-brand-soft" />
              <figure className="relative flex flex-col gap-4 rounded-3xl border border-line bg-white p-6 shadow-pop sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <figcaption className="text-sm font-semibold tracking-wide text-ink-soft uppercase">{copy.income.cardTitle}</figcaption>
                  <span className="rounded-full bg-brand px-3 py-1 text-[13px] font-semibold text-white">{copy.income.cardTrust}</span>
                </div>
                <div>
                  <p className="text-4xl font-bold tracking-tight tabular">{copy.income.cardValue}</p>
                  <p className="mt-1 text-ink-soft">{copy.income.cardWeakest}</p>
                </div>
                <MiniBars />
                <ul className="flex flex-col divide-y divide-line border-y border-line">
                  {copy.income.cardRows.map((row) => (
                    <li key={row} className="flex items-center gap-2.5 py-2.5 text-[15px]">
                      <Icon name="check" className="size-5 text-brand" strokeWidth={2} />
                      {row}
                    </li>
                  ))}
                </ul>
                <p className="flex items-start gap-2.5 rounded-xl border border-note-line bg-note px-4 py-3 text-[15px]">
                  <span aria-hidden className="text-warn">⚠</span>
                  {copy.income.cardWarn}
                </p>
              </figure>
            </div>
          </div>
        </Section>

        {/* ── Who it's for ──────────────────────────────────────── */}
        <Section id="who" tone="white">
          <SectionHead kicker={copy.who.kicker} title={copy.who.title} />
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {copy.who.items.map((item, i) => (
              <div key={item.title} className="flex gap-4 rounded-2xl border border-line p-5 transition-colors hover:border-brand/40 hover:bg-brand-tint">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon name={(["user", "group", "hand", "network", "bank", "building"] as const)[i]} />
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="text-[15px] text-ink-soft">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* ── For lenders ───────────────────────────────────────── */}
        <Section id="lenders" tone="paper">
          <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="flex flex-col gap-6">
              <SectionHead kicker={copy.lenders.kicker} title={copy.lenders.title} lead={copy.lenders.lead} align="left" />
              <ul className="flex flex-col gap-3">
                {copy.lenders.points.map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                      <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/staff" className={`${buttonClass("secondary", "lg", false)} px-6`}>
                  {copy.lenders.cta}
                </Link>
                <p className="text-[15px] text-ink-soft">{copy.lenders.note}</p>
              </div>
            </div>

            <div className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-6 shadow-raised sm:p-7">
              <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                <span className="font-semibold">{copy.lenders.fileTitle}</span>
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-semibold text-brand">{copy.lenders.fileStatus}</span>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-[15px]">
                {copy.lenders.fileRows.map((row) => (
                  <div key={row.k} className="contents">
                    <dt className="text-ink-soft">{row.k}</dt>
                    <dd className="text-right font-semibold tabular">{row.v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex gap-2 pt-2">
                <span className="h-2 flex-1 rounded-full bg-brand" />
                <span className="h-2 flex-1 rounded-full bg-brand" />
                <span className="h-2 flex-1 rounded-full bg-brand" />
                <span className="h-2 flex-1 rounded-full bg-brand/30" />
              </div>
            </div>
          </div>
        </Section>

        {/* ── Promises ──────────────────────────────────────────── */}
        <Section id="promises" tone="white">
          <SectionHead kicker={copy.promises.kicker} title={copy.promises.title} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {copy.promises.items.map((item, i) => (
              <div key={item.title} className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-6 shadow-card">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand text-white">
                  <Icon name={(["gift", "check", "link", "scale", "india", "voice"] as const)[i]} />
                </span>
                <h3 className="text-lg font-semibold">{item.title}</h3>
                <p className="text-[15px] text-ink-soft">{item.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex justify-center">
            <Link href="/score" className="inline-flex items-center gap-1.5 rounded-lg font-semibold text-brand underline-offset-4 hover:underline">
              {copy.promises.scoreLink}
              <Icon name="arrow" className="size-4" strokeWidth={2.2} />
            </Link>
          </div>
        </Section>

        {/* ── How we're building it ─────────────────────────────── */}
        <Section id="building" tone="paper">
          <SectionHead kicker={copy.building.kicker} title={copy.building.title} />
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {copy.building.principles.map((p, i) => (
              <div key={p.title} className="flex flex-col gap-3 rounded-3xl border border-line bg-white p-6 shadow-card">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon name={(["scale", "ear", "chart"] as const)[i]} />
                </span>
                <h3 className="text-lg font-semibold">{p.title}</h3>
                <p className="text-[15px] text-ink-soft">{p.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
            <div className="flex flex-col gap-1">
              <h3 className="text-xl font-bold tracking-tight">{copy.building.roadTitle}</h3>
              <p className="text-ink-soft">{copy.building.roadLead}</p>
            </div>
            <ol className="mt-6 grid gap-x-8 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              {copy.building.phases.map((phase, i) => {
                const pilot = i === copy.building.phases.length - 1;
                return (
                  <li key={phase} className="flex items-start gap-3 py-2">
                    <span
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular ${pilot ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}
                    >
                      {i}
                    </span>
                    <span className={`pt-1 text-[15px] ${pilot ? "font-semibold" : ""}`}>{phase}</span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-5 border-t border-line pt-5 text-[15px] text-ink-soft">{copy.building.after}</p>
          </div>
        </Section>

        {/* ── Schemes ───────────────────────────────────────────── */}
        <Section id="schemes" tone="white">
          <SectionHead kicker={copy.schemes.kicker} title={copy.schemes.title} />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {[
              { title: copy.schemes.central, list: copy.schemes.centralList },
              { title: copy.schemes.karnataka, list: copy.schemes.karnatakaList },
            ].map((group) => (
              <div key={group.title} className="flex flex-col gap-4 rounded-3xl border border-line p-6">
                <h3 className="text-sm font-semibold tracking-wide text-ink-soft uppercase">{group.title}</h3>
                <ul className="flex flex-wrap gap-2">
                  {group.list.map((name) => (
                    <li key={name} className="rounded-full bg-paper px-3.5 py-1.5 text-[15px] font-medium ring-1 ring-line ring-inset">
                      {name}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-[15px] text-ink-soft">{copy.schemes.note}</p>
        </Section>

        {/* ── FAQ ───────────────────────────────────────────────── */}
        <Section id="faq" tone="paper">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <SectionHead kicker={copy.faq.kicker} title={copy.faq.title} align="left" />
            <div className="flex flex-col gap-3">
              {copy.faq.items.map((item) => (
                <details key={item.q} className="group rounded-2xl border border-line bg-white shadow-card open:shadow-raised">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand transition-transform group-open:rotate-45">
                      <Icon name="plus" className="size-4" strokeWidth={2.4} />
                    </span>
                  </summary>
                  <p className="px-5 pb-5 text-ink-soft">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Section>

        {/* ── Closing call to action ────────────────────────────── */}
        <section ref={finalRef} className="relative overflow-hidden bg-brand text-white">
          <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -bottom-48 -left-40 w-[40rem] opacity-[0.08]" fill="none" stroke="#fff" strokeWidth="1.2">
            <circle cx="200" cy="200" r="80" />
            <circle cx="200" cy="200" r="130" />
            <circle cx="200" cy="200" r="180" />
          </svg>
          <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center gap-6 px-5 py-20 text-center sm:py-24">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">{copy.final.title}</h2>
            <p className="text-lg text-white/85">{copy.final.lead}</p>
            <div className="flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <Link href={startHref} className={`${BUTTON_ON_GREEN} px-8`}>
                {home ? copy.nav.open : copy.final.primary} →
              </Link>
              {!home && (
                <Link
                  href="/sign-in"
                  className="inline-flex min-h-13 items-center justify-center rounded-xl px-6 text-[17px] font-semibold text-white ring-[1.5px] ring-white/50 transition-colors ring-inset hover:bg-white/10"
                >
                  {copy.final.secondary}
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="bg-ink text-white/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-12 pb-28 sm:pb-12 md:flex-row md:items-start md:justify-between">
          <div className="flex max-w-sm flex-col gap-3">
            <span className="flex items-center gap-2.5 text-xl font-bold text-white">
              <LightLogo />
              {copy.mock.agent}
            </span>
            <p>{copy.footer.tagline}</p>
            <p className="text-sm text-white/50">{copy.footer.notLender}</p>
          </div>
          <div className="flex flex-col gap-4">
            <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
              <Link href="/score" className="hover:text-white">
                {copy.footer.links.score}
              </Link>
              <Link href="/staff" className="hover:text-white">
                {copy.footer.links.staff}
              </Link>
              <Link href="/start" className="hover:text-white">
                {copy.footer.links.start}
              </Link>
            </nav>
            <LanguagePills value={language} onChange={setLanguage} dark className="flex self-start" />
            <p className="text-sm text-white/40">{copy.footer.rights}</p>
          </div>
        </div>
      </footer>

      {/* ── Phone-only sticky call to action ───────────────────── */}
      <div
        aria-hidden={!showSticky}
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-bar backdrop-blur transition-transform duration-200 sm:hidden ${
          showSticky ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <Link href={startHref} tabIndex={showSticky ? 0 : -1} className={buttonClass("primary", "lg")}>
          {home ? copy.nav.open : copy.sticky} →
        </Link>
      </div>
    </div>
  );
}

const BUTTON_ON_GREEN =
  "inline-flex min-h-13 items-center justify-center rounded-xl bg-white text-[17px] font-semibold text-brand shadow-[0_1px_2px_rgb(8_69_54/0.3)] transition-[background-color,transform] duration-150 hover:bg-brand-tint active:scale-[0.98]";

/** The phone-number box in the hero: checks the number, keeps it for the sign-in page, and goes there. */
function PhoneStart({ copy, onStart }: { copy: (typeof LANDING)["en"]["hero"]; onStart: () => void }) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const digits = tenDigits(phone);
    if (!digits) return setError(true);
    try {
      sessionStorage.setItem(PREFILL_PHONE_KEY, digits);
    } catch {
      // Storage blocked: they type it again on the next page.
    }
    onStart();
  }

  return (
    <form onSubmit={submit} noValidate className="flex max-w-xl flex-col gap-2">
      <label htmlFor="hero-phone" className="text-[15px] font-semibold text-white/90">
        {copy.phoneLabel}
      </label>
      <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-pop sm:flex-row">
        <div className="flex flex-1 items-stretch overflow-hidden rounded-xl ring-1 ring-line ring-inset focus-within:ring-2 focus-within:ring-brand">
          <span className="flex items-center border-r border-line bg-paper px-3.5 text-lg font-medium text-ink-soft">+91</span>
          <input
            id="hero-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder={copy.phonePlaceholder}
            value={phone}
            onChange={(e) => (setPhone(e.target.value), setError(false))}
            aria-invalid={error || undefined}
            aria-describedby="hero-phone-hint"
            className="min-h-13 w-full min-w-0 px-3 text-lg tracking-wide text-ink outline-none"
          />
        </div>
        <button type="submit" className={`${buttonClass("primary", "lg", false)} px-6`}>
          {copy.phoneCta} →
        </button>
      </div>
      <p id="hero-phone-hint" role={error ? "alert" : undefined} className={`text-sm ${error ? "font-semibold text-[#ffd2cb]" : "text-white/70"}`}>
        {error ? copy.badPhone : copy.phoneHint}
      </p>
    </form>
  );
}

/** A phone showing the agent at work: what you qualify for, the next step, the income found. Illustration only. */
function PhoneMock({ copy }: { copy: (typeof LANDING)["en"]["mock"] }) {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-[22rem] lg:mr-0">
      <div className="absolute -inset-6 rounded-[3rem] bg-[#9fd8c4]/15 blur-2xl" />
      <div className="relative rounded-[2.6rem] bg-ink p-2.5 shadow-pop ring-1 ring-white/10">
        <div className="overflow-hidden rounded-[2.1rem] bg-paper text-ink">
          <div className="flex items-center justify-between bg-brand px-5 pt-4 pb-5 text-white">
            <div className="flex items-center gap-2">
              <LightLogo size={26} />
              <span className="font-semibold">{copy.head}</span>
            </div>
          </div>
          <div className="-mt-3 flex flex-col gap-3 rounded-t-3xl bg-paper px-4 pt-4 pb-5">
            <div className="flex items-start gap-2.5">
              <Logo size={28} />
              <p className="rounded-2xl rounded-tl-md bg-white px-3.5 py-2.5 text-[15px] font-medium shadow-card ring-1 ring-line">{copy.greeting}</p>
            </div>
            <ul className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-card ring-1 ring-line">
              {copy.schemes.map((s, i) => (
                <li key={s.name} className="flex items-center justify-between gap-2 text-[14px]">
                  <span className="font-medium">{s.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap ${i < 2 ? "bg-brand-soft text-brand" : "bg-note text-warn ring-1 ring-note-line ring-inset"}`}>
                    {i < 2 ? "✓ " : "? "}
                    {s.state}
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3 rounded-2xl bg-brand px-3.5 py-3 text-white">
              <span className="flex size-9 items-center justify-center rounded-xl bg-white/15">
                <Icon name="doc" className="size-5" />
              </span>
              <div className="flex flex-col">
                <span className="text-[12px] font-semibold tracking-wide text-white/70 uppercase">{copy.next}</span>
                <span className="text-[14px] font-semibold">{copy.nextText}</span>
              </div>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-white p-3 shadow-card ring-1 ring-line">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold tracking-wide text-ink-soft uppercase">{copy.income}</span>
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[12px] font-semibold text-brand">{copy.trust}</span>
              </div>
              <span className="text-xl font-bold tabular">{copy.incomeValue}</span>
              <span className="text-[13px] text-ink-soft">{copy.weakest}</span>
              <MiniBars compact />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Twelve months of money received, the weakest one marked. Made-up numbers, for the picture only. */
function MiniBars({ compact = false }: { compact?: boolean }) {
  const months = [34, 38, 41, 36, 29, 33, 39, 42, 37, 40, 38, 43];
  const max = Math.max(...months);
  const min = Math.min(...months);
  return (
    <div aria-hidden className={`flex items-end gap-1 ${compact ? "h-10 pt-1" : "h-20"}`}>
      {months.map((m, i) => (
        <span key={i} className={`flex-1 rounded-t-[3px] ${m === min ? "bg-[#e8b04a]" : "bg-brand/80"}`} style={{ height: `${(m / max) * 100}%` }} />
      ))}
    </div>
  );
}

/** The mark in white, for green and dark backgrounds. */
function LightLogo({ size = 32 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0">
      <rect width="40" height="40" rx="11" fill="#fff" />
      <path d="M19 30c-6-1.5-9-6.5-8-14 6 .5 9.5 4.5 8 14z" fill="#6fbfa3" />
      <path d="M21 30c6-1.5 9-6.5 8-14-6 .5-9.5 4.5-8 14z" fill="var(--color-brand)" />
    </svg>
  );
}

/** Three small buttons, each language in its own script. */
function LanguagePills({
  value,
  onChange,
  dark = false,
  stretch = false,
  className = "",
}: {
  value: string;
  onChange: (code: "en" | "kn" | "hi") => void;
  dark?: boolean;
  stretch?: boolean;
  className?: string;
}) {
  return (
    <div role="group" aria-label="Language" className={`gap-0.5 rounded-xl p-0.5 ${dark ? "bg-white/10 ring-1 ring-white/15 ring-inset" : "bg-paper ring-1 ring-line ring-inset"} ${className}`}>
      {LANGUAGE_ORDER.map((code) => {
        const on = value === code;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={on}
            onClick={() => onChange(code)}
            className={`min-h-9 rounded-[0.6rem] px-2.5 text-[14px] transition-colors ${stretch ? "flex-1 min-h-11 text-base" : ""} ${
              on ? (dark ? "bg-white font-semibold text-brand" : "bg-white font-semibold text-brand shadow-card ring-1 ring-line") : dark ? "text-white/80 hover:text-white" : "text-ink-soft hover:text-ink"
            }`}
          >
            {LANGUAGE_NAMES[code]}
          </button>
        );
      })}
    </div>
  );
}

function Section({ id, tone, children }: { id: string; tone: "white" | "paper"; children: React.ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-16 ${tone === "paper" ? "bg-paper" : "bg-white"}`}>
      <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:py-24">{children}</div>
    </section>
  );
}

function Kicker({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`text-sm font-bold tracking-[0.12em] uppercase ${light ? "text-[#9fd8c4]" : "text-brand"}`}>{children}</p>;
}

function SectionHead({ kicker, title, lead, align = "center" }: { kicker: string; title: string; lead?: string; align?: "center" | "left" }) {
  return (
    <div className={`flex flex-col gap-4 ${align === "center" ? "mx-auto max-w-3xl items-center text-center" : ""}`}>
      <Kicker>{kicker}</Kicker>
      <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h2>
      {lead && <p className="text-lg text-ink-soft">{lead}</p>}
    </div>
  );
}
