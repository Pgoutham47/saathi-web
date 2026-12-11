"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/language";

/** A full-height, phone-width column. */
export function Screen({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-8 ${className}`}>{children}</main>;
}

/** Saathi's mark: two leaves leaning together, for "a companion". */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="shrink-0">
      <rect width="40" height="40" rx="11" fill="var(--color-brand)" />
      <path d="M19 30c-6-1.5-9-6.5-8-14 6 .5 9.5 4.5 8 14z" fill="#9fd8c4" />
      <path d="M21 30c6-1.5 9-6.5 8-14-6 .5-9.5 4.5-8 14z" fill="#fff" />
    </svg>
  );
}

export function Brand({ href = "/", light = false }: { href?: string; light?: boolean }) {
  const { t } = useLanguage();
  return (
    <Link href={href} className={`flex items-center gap-2.5 self-start rounded-lg text-2xl font-bold tracking-tight ${light ? "text-white" : "text-brand"}`}>
      {light ? (
        <svg viewBox="0 0 40 40" width={36} height={36} aria-hidden className="shrink-0">
          <rect width="40" height="40" rx="11" fill="#fff" />
          <path d="M19 30c-6-1.5-9-6.5-8-14 6 .5 9.5 4.5 8 14z" fill="#6fbfa3" />
          <path d="M21 30c6-1.5 9-6.5 8-14-6 .5-9.5 4.5-8 14z" fill="var(--color-brand)" />
        </svg>
      ) : (
        <Logo />
      )}
      {t("appName")}
    </Link>
  );
}

/**
 * The frame for the first screens (language, sign-in): a green band with Saathi and a line about it, and a white
 * card over it holding the form. Links that lead elsewhere sit under the card.
 */
export function AuthScreen({ intro, children, footer }: { intro?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      <div className="relative overflow-hidden bg-brand px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-20 text-white">
        <svg aria-hidden viewBox="0 0 400 200" className="pointer-events-none absolute -top-10 -right-24 w-[34rem] opacity-[0.10]" fill="none" stroke="#fff" strokeWidth="1.5">
          <circle cx="300" cy="80" r="70" />
          <circle cx="300" cy="80" r="110" />
          <circle cx="300" cy="80" r="150" />
        </svg>
        <div className="relative mx-auto flex w-full max-w-md flex-col gap-5">
          <Brand light />
          {intro && <div className="text-[19px] leading-snug font-medium text-white/90">{intro}</div>}
        </div>
      </div>
      <main className="relative mx-auto -mt-12 flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-8">
        <div className="flex flex-col gap-5 rounded-3xl border border-line bg-white p-5 shadow-raised sm:p-6">{children}</div>
        {footer && <div className="mt-auto flex flex-col items-center gap-3 pt-4 text-center">{footer}</div>}
      </main>
    </div>
  );
}

/** A quiet link under a form ("Staff? Sign in here"). */
export function FooterLink({ href, children, strong }: { href: string; children: React.ReactNode; strong?: boolean }) {
  return (
    <Link href={href} className={`rounded-lg px-2 py-1 text-[15px] font-medium underline-offset-4 hover:underline ${strong ? "text-brand" : "text-ink-soft"}`}>
      {children}
    </Link>
  );
}

/** A turning ring, for a button or a screen that is waiting. */
export function Spinner({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-hidden fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Grey bars in the shape of what is loading, so the screen doesn't jump when it arrives. */
export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`block animate-shimmer rounded-lg bg-[linear-gradient(90deg,var(--color-line)_0%,#eef1ef_50%,var(--color-line)_100%)] bg-[length:200%_100%] ${className}`}
    />
  );
}

/** What a screen shows while it loads: a few soft cards instead of a bare word. */
export function LoadingBlock({ label }: { label?: string }) {
  const { t, ready } = useLanguage();
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{label ?? (ready ? t("loading") : "…")}</span>
      <Skeleton className="h-7 w-2/3" />
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 shadow-card">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 shadow-card">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  );
}

export function Loading() {
  return (
    <Screen>
      <LoadingBlock />
    </Screen>
  );
}

type Variant = "primary" | "secondary" | "danger" | "ghost" | "link";
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; busy?: boolean };

export const BUTTON_VARIANTS: Record<Exclude<Variant, "link">, string> = {
  primary: "bg-brand text-white shadow-[0_1px_0_rgb(255_255_255/0.12)_inset,0_1px_2px_rgb(8_69_54/0.3)] hover:bg-brand-dark disabled:bg-brand/45 disabled:shadow-none",
  secondary: "border-[1.5px] border-brand/70 bg-white text-brand hover:border-brand hover:bg-brand-tint disabled:opacity-50",
  danger: "bg-danger text-white hover:bg-danger-dark disabled:opacity-50",
  ghost: "text-ink-soft hover:bg-ink/5 hover:text-ink disabled:opacity-50",
};

export const BUTTON_SIZES = {
  sm: "min-h-9 rounded-lg px-3.5 text-[15px] gap-1.5",
  md: "min-h-11 rounded-xl px-4 text-base gap-2",
  lg: "min-h-13 rounded-xl px-5 text-[17px] gap-2",
};

/** Base for anything that looks like a button: centred, no wrap jitter, pressed feedback. */
export const BUTTON_BASE =
  "inline-flex items-center justify-center text-center font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100";

export function buttonClass(variant: Exclude<Variant, "link"> = "primary", size: "sm" | "md" | "lg" = "lg", full = true) {
  return `${BUTTON_BASE} ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${full ? "w-full" : ""}`;
}

export function Button({ variant = "primary", size = "lg", busy, className = "", children, disabled, ...props }: ButtonProps) {
  if (variant === "link") {
    return (
      <button
        type="button"
        {...props}
        disabled={disabled}
        className={`inline-flex items-center gap-1 rounded py-1 font-semibold text-brand underline-offset-4 hover:underline disabled:opacity-50 ${className}`}
      >
        {children}
      </button>
    );
  }
  // Fills the width unless the caller says otherwise (w-auto, w-fit, flex-1…).
  const full = !/(^|\s)!?(w-|flex-1|grow)/.test(className);
  return (
    <button type="button" {...props} disabled={disabled || busy} aria-busy={busy || undefined} className={`${buttonClass(variant, size, full)} ${className}`}>
      {busy && <Spinner className="size-5" />}
      {children}
    </button>
  );
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-danger/20 bg-danger-soft px-4 py-3 text-danger-dark">
      <svg viewBox="0 0 24 24" width="20" height="20" className="mt-0.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5v.01" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

const NOTE_TONES = {
  info: "border-brand/15 bg-brand-tint text-ink",
  success: "border-brand/25 bg-brand-soft text-ink",
  warn: "border-note-line bg-note text-ink",
  danger: "border-danger/20 bg-danger-soft text-danger-dark",
};
const NOTE_ICONS = {
  info: "M12 11v5M12 8v.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  success: "M8 12.5l3 3 5-6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  warn: "M12 9v4M12 16.5v.01M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z",
  danger: "M12 7.5v5.5M12 16.5v.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
};

/** A soft box with an icon: a tip, a success, a caution. */
export function Notice({
  tone = "info",
  title,
  children,
  className = "",
  role,
}: {
  tone?: keyof typeof NOTE_TONES;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div role={role} className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${NOTE_TONES[tone]} ${className}`}>
      <svg
        viewBox="0 0 24 24"
        width="20"
        height="20"
        className={`mt-0.5 shrink-0 ${tone === "danger" ? "" : tone === "warn" ? "text-warn" : "text-brand"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={NOTE_ICONS[tone]} />
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}

const BADGE_TONES = {
  brand: "bg-brand-soft text-brand",
  solid: "bg-brand text-white",
  neutral: "bg-ink/[0.06] text-ink-soft",
  warn: "bg-note text-warn ring-1 ring-note-line ring-inset",
  danger: "bg-danger-soft text-danger-dark",
  dangerSolid: "bg-danger text-white",
};

/** A small rounded label for a status. */
export function Badge({ tone = "brand", children, className = "" }: { tone?: keyof typeof BADGE_TONES; children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}>{children}</span>;
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white p-5 shadow-card ${className}`}>{children}</section>;
}

/** A heading for a part of a screen, with an optional line under it and something on the right. */
export function SectionTitle({ children, detail, action, as: Tag = "h2" }: { children: React.ReactNode; detail?: React.ReactNode; action?: React.ReactNode; as?: "h2" | "h3" }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <Tag className="text-lg font-semibold tracking-tight">{children}</Tag>
        {detail && <p className="text-sm text-ink-soft">{detail}</p>}
      </div>
      {action}
    </div>
  );
}

/** Shown where a list has nothing in it yet: an icon, one line, and what to do. */
export function EmptyState({ title, children, action, icon }: { title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; icon?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line-strong bg-white/60 px-6 py-10 text-center">
      <span className="mb-1 flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={icon ?? "M4 7h16M4 12h10M4 17h7"} />
        </svg>
      </span>
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sm text-ink-soft">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** One number with what it counts, for a row of figures. */
export function Stat({ value, label, tone = "plain" }: { value: React.ReactNode; label: React.ReactNode; tone?: "plain" | "brand" | "warn" }) {
  const color = tone === "brand" ? "text-brand" : tone === "warn" ? "text-warn" : "text-ink";
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-card">
      <span className={`text-2xl font-bold tracking-tight tabular ${color}`}>{value}</span>
      <span className="text-sm leading-snug text-ink-soft">{label}</span>
    </div>
  );
}
