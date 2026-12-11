"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/i18n/language";

/**
 * Designed form controls that replace the browser's own dropdowns, check boxes, radio buttons and date pickers.
 * Each keeps a real form element or the matching ARIA pattern underneath, so screen readers and keyboards still work.
 * On a phone a long list opens as a sheet from the bottom, with big rows and a search box.
 */

/* ------------------------------------------------------------------ icons */

function Glyph({ d, size = 18, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d={d} />
    </svg>
  );
}
const CHEVRON_DOWN = "M6 9l6 6 6-6";
const CHEVRON_LEFT = "M15 6l-6 6 6 6";
const CHEVRON_RIGHT = "M9 6l6 6-6 6";
const CHECK = "M5 12.5l4.5 4.5L19 7.5";
const CLOSE = "M6 6l12 12M18 6L6 18";
const SEARCH = "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4";
const CALENDAR = "M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 3v4M16 3v4";

/* --------------------------------------------------------------- floating */

const isSmallScreen = () => typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches;

/** Where a floating panel goes: under its anchor, or over it when there is more room above. */
function measure(a: HTMLElement | null, panel: HTMLElement | null, sheet: boolean, minWidth: number, matchWidth: boolean): React.CSSProperties | null {
  if (!a || sheet) return null;
  const r = a.getBoundingClientRect();
  const width = Math.max(matchWidth ? r.width : 0, minWidth);
  const below = window.innerHeight - r.bottom - 12;
  const above = r.top - 12;
  const natural = panel?.scrollHeight ?? 320;
  const up = below < Math.min(natural, 260) && above > below;
  const room = up ? above : below;
  const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
  return {
    position: "fixed",
    left,
    width,
    maxHeight: Math.max(160, Math.min(room - 6, 380)),
    ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
  };
}

/**
 * A panel that floats under (or over) its anchor, or a sheet from the bottom on a phone. Closes on Escape, on a tap
 * outside, and gives focus back to the anchor.
 */
function Floating({
  anchor,
  open,
  onClose,
  sheet,
  title,
  minWidth = 0,
  matchWidth = true,
  children,
  onKeyDown,
}: {
  anchor: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: (refocus: boolean) => void;
  sheet: boolean;
  title?: React.ReactNode;
  minWidth?: number;
  matchWidth?: boolean;
  children: React.ReactNode;
  onKeyDown?: (event: React.KeyboardEvent) => void;
}) {
  const { t } = useLanguage();
  const panel = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<React.CSSProperties>({ position: "fixed", visibility: "hidden" });

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const style = measure(anchor.current, panel.current, sheet, minWidth, matchWidth);
      if (style) setStyle(style);
    };
    place();
    // Settle once more after the content has rendered, so the height is known.
    const frame = requestAnimationFrame(place);
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panel.current?.contains(target) || anchor.current?.contains(target)) return;
      onClose(false);
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    let unlock = () => undefined as void;
    if (sheet) {
      const before = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      unlock = () => void (document.body.style.overflow = before);
    }
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      unlock();
    };
  }, [open, sheet, anchor, onClose, minWidth, matchWidth]);

  if (!open || typeof document === "undefined") return null;

  const keys = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
      return;
    }
    if (event.key === "Tab") onClose(false);
    onKeyDown?.(event);
  };

  if (sheet) {
    return createPortal(
      <div className="fixed inset-0 z-50 flex flex-col justify-end" onKeyDown={keys}>
        <div className="absolute inset-0 animate-fade-in bg-ink/40" aria-hidden onClick={() => onClose(true)} />
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          className="relative flex max-h-[85dvh] animate-sheet-in flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-pop"
        >
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line" aria-hidden />
          <div className="flex items-center gap-2 px-5 pt-2 pb-1">
            <p className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</p>
            <button
              type="button"
              onClick={() => onClose(true)}
              aria-label={t("ctlClose")}
              className="flex size-10 items-center justify-center rounded-full text-ink-soft hover:bg-paper"
            >
              <Glyph d={CLOSE} size={20} />
            </button>
          </div>
          {children}
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      ref={panel}
      onKeyDown={keys}
      style={style}
      className="z-50 flex animate-pop-in flex-col overflow-hidden rounded-xl border border-line bg-white shadow-pop"
    >
      {children}
    </div>,
    document.body,
  );
}

/* ----------------------------------------------------------------- select */

export type SelectOption = {
  value: string;
  label: React.ReactNode;
  /** Plain words for searching and type-ahead, when the label isn't a string. */
  text?: string;
  /** A second, smaller line under the label. */
  hint?: React.ReactNode;
  lang?: string;
  disabled?: boolean;
};

const plain = (o: SelectOption) => (o.text ?? (typeof o.label === "string" ? o.label : "")).toLowerCase();

/**
 * A dropdown: a button that looks like a text box, opening a list. Long lists get a search box.
 * Works inside a <label>, like a native select. Arrow keys, Home/End, Enter, Escape and typing a letter all work.
 */
export function Select({
  value,
  onChange,
  options,
  placeholder,
  id,
  name,
  disabled,
  required,
  searchable,
  invalid,
  size = "md",
  className = "",
  title,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  /** Show a search box; on by default for more than 8 options. */
  searchable?: boolean;
  invalid?: boolean;
  size?: "sm" | "md";
  className?: string;
  /** The sheet's heading on a phone; the aria-label or placeholder otherwise. */
  title?: React.ReactNode;
  "aria-label"?: string;
}) {
  const { t } = useLanguage();
  const autoId = useId();
  const listId = `${autoId}-list`;
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const typed = useRef({ text: "", at: 0 });

  const withSearch = searchable ?? options.length > 8;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => plain(o).includes(q) || o.value.toLowerCase().includes(q)) : options;
  }, [options, query]);
  const selected = options.find((o) => o.value === value);

  const show = () => {
    if (disabled) return;
    const small = isSmallScreen();
    setSheet(small && (options.length > 5 || withSearch));
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }, []);
  const pick = (option: SelectOption | undefined) => {
    if (!option || option.disabled) return;
    onChange(option.value);
    close(true);
  };

  // Focus the search box (or the list) once open, and keep the active row in view.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => (withSearch && !sheet ? search.current : list.current)?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [open, withSearch, sheet]);
  useEffect(() => {
    if (!open || active < 0) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const move = (step: number) => {
    if (!shown.length) return;
    let next = active;
    for (let i = 0; i < shown.length; i++) {
      next = (next + step + shown.length) % shown.length;
      if (!shown[next].disabled) break;
    }
    setActive(next);
  };

  const listKeys = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        move(-1);
        break;
      case "Home":
        if (event.target === search.current) return;
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        if (event.target === search.current) return;
        event.preventDefault();
        setActive(shown.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        pick(shown[active]);
        break;
      case " ":
        if (event.target === search.current) return;
        event.preventDefault();
        pick(shown[active]);
        break;
      default:
        // Type-ahead when there is no search box: jump to the first option starting with what was typed.
        if (event.target !== search.current && event.key.length === 1 && !event.metaKey && !event.ctrlKey) {
          const now = Date.now();
          typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + event.key.toLowerCase(), at: now };
          const found = shown.findIndex((o) => plain(o).startsWith(typed.current.text));
          if (found >= 0) setActive(found);
        }
    }
  };

  const triggerKeys = (event: React.KeyboardEvent) => {
    if (open) return;
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      show();
    }
  };

  const heading = title ?? ariaLabel ?? placeholder;
  const sizing = size === "sm" ? "field-sm min-h-10 text-[15px]" : "";

  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={triggerKeys}
        className={`field ${sizing} flex cursor-pointer items-center gap-2 text-left ${className}`}
      >
        <span lang={selected?.lang} className={`min-w-0 flex-1 truncate ${selected ? "" : "text-ink-faint"}`}>
          {selected ? selected.label : (placeholder ?? t("ctlChoose"))}
        </span>
        <Glyph d={CHEVRON_DOWN} className={`shrink-0 text-ink-soft transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {/* Lets a form's own "required" check and FormData see the choice. */}
      {(required || name) && (
        <input
          tabIndex={-1}
          aria-hidden
          name={name}
          required={required}
          value={value}
          onChange={() => undefined}
          onInvalid={() => trigger.current?.focus()}
          className="pointer-events-none absolute h-px w-px opacity-0"
        />
      )}
      <Floating anchor={trigger} open={open} onClose={close} sheet={sheet} title={heading} minWidth={200} onKeyDown={listKeys}>
        {withSearch && (
          <div className={`shrink-0 ${sheet ? "px-4 pb-2" : "border-b border-line p-2"}`}>
            <div className="relative">
              <Glyph d={SEARCH} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
              <input
                ref={search}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder={t("ctlSearch")}
                aria-label={t("ctlSearch")}
                aria-controls={listId}
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                className={`field pl-10 ${sheet ? "" : "field-sm min-h-10"}`}
              />
            </div>
          </div>
        )}
        <ul
          ref={list}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={typeof heading === "string" ? heading : undefined}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          className={`scroll-thin min-h-0 flex-1 overflow-y-auto outline-none ${sheet ? "px-2 pb-3" : "p-1.5"}`}
        >
          {shown.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                aria-disabled={o.disabled || undefined}
                lang={o.lang}
                onPointerMove={() => !o.disabled && active !== i && setActive(i)}
                onClick={() => pick(o)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 ${sheet ? "min-h-13 text-[17px]" : "min-h-10 text-[15px]"} ${
                  o.disabled ? "cursor-not-allowed opacity-45" : i === active ? "bg-brand-tint" : ""
                } ${isSelected ? "font-semibold text-brand" : ""}`}
              >
                <span className="flex min-w-0 flex-1 flex-col py-1.5">
                  <span className="truncate">{o.label}</span>
                  {o.hint && <span className="text-sm font-normal text-ink-soft">{o.hint}</span>}
                </span>
                {isSelected && <Glyph d={CHECK} className="shrink-0 text-brand" />}
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3 py-6 text-center text-ink-soft">{t("ctlNoMatch")}</li>}
        </ul>
      </Floating>
    </>
  );
}

/* --------------------------------------------------------- check & radio */

/** A check box with a large, clear box and a label that is part of the tap target. */
export function Checkbox({
  checked,
  onChange,
  children,
  hint,
  disabled,
  className = "",
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label className={`relative flex cursor-pointer items-start gap-3 select-none ${disabled ? "cursor-not-allowed opacity-60" : ""} ${className}`}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 border-line-strong bg-white text-white transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20 peer-checked:[&>svg]:scale-100 [&>svg]:scale-0 [&>svg]:transition-transform"
      >
        <Glyph d={CHECK} size={16} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-medium">{children}</span>
        {hint && <span className="text-sm text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

export type Choice<T extends string> = { value: T; label: React.ReactNode; hint?: React.ReactNode; lang?: string };

/** A set of radio buttons drawn as cards: one is picked; the picked card is filled and ticked. */
export function ChoiceCards<T extends string>({
  name,
  value,
  onChange,
  options,
  columns = 1,
  label,
  disabled,
}: {
  name: string;
  value: T | "" | null;
  onChange: (value: T) => void;
  options: Choice<T>[];
  columns?: 1 | 2 | 3;
  label?: string;
  disabled?: boolean;
}) {
  const grid = columns === 3 ? "sm:grid-cols-3" : columns === 2 ? "grid-cols-2" : "";
  return (
    <div role="radiogroup" aria-label={label} className={`grid gap-2 ${grid}`}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <label
            key={o.value}
            lang={o.lang}
            className={`relative flex min-h-13 cursor-pointer items-center gap-3 rounded-xl border-2 bg-white px-4 py-2.5 transition-colors has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
              on ? "border-brand bg-brand-tint" : "border-line hover:border-line-strong"
            } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
          >
            <input type="radio" name={name} checked={on} disabled={disabled} onChange={() => onChange(o.value)} className="sr-only" />
            <span
              aria-hidden
              className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? "border-brand" : "border-line-strong"}`}
            >
              <span className={`size-2.5 rounded-full bg-brand transition-transform ${on ? "scale-100" : "scale-0"}`} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className={on ? "font-semibold" : "font-medium"}>{o.label}</span>
              {o.hint && <span className="text-sm text-ink-soft">{o.hint}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

/** Two to four short choices side by side, like a switch: "per month | per year". */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = "md",
  className = "",
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: React.ReactNode }[];
  label?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const keys = (event: React.KeyboardEvent, i: number) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (i + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className={`flex rounded-xl bg-paper p-1 ring-1 ring-line ring-inset ${className}`}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => void (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => keys(e, i)}
            className={`flex-1 rounded-lg px-3 font-medium transition-all ${size === "sm" ? "min-h-8 text-sm" : "min-h-10"} ${
              on ? "bg-white text-brand shadow-card ring-1 ring-line" : "text-ink-soft hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------- date & month */

const locale = (language: string) => `${language}-IN`;
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

function PickerButton({
  open,
  text,
  placeholder,
  onClick,
  disabled,
  ariaLabel,
  size,
  buttonRef,
  id,
}: {
  open: boolean;
  text: string | null;
  placeholder: string;
  onClick: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  size?: "sm" | "md";
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  id?: string;
}) {
  return (
    <button
      ref={buttonRef}
      id={id}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={ariaLabel ? `${ariaLabel}${text ? `: ${text}` : ""}` : undefined}
      disabled={disabled}
      onClick={onClick}
      className={`field ${size === "sm" ? "field-sm min-h-10 text-[15px]" : ""} flex cursor-pointer items-center gap-2 text-left`}
    >
      <Glyph d={CALENDAR} className="shrink-0 text-ink-soft" />
      <span className={`min-w-0 flex-1 truncate ${text ? "" : "text-ink-faint"}`}>{text ?? placeholder}</span>
      <Glyph d={CHEVRON_DOWN} className={`shrink-0 text-ink-soft transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
  );
}

const NAV_BTN = "flex size-9 items-center justify-center rounded-full text-ink-soft hover:bg-paper hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";

/** A month and year ("YYYY-MM"), picked from a year page of twelve months. */
export function MonthPicker({
  value,
  onChange,
  min,
  max,
  placeholder,
  clearable,
  disabled,
  size,
  id,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  "aria-label"?: string;
}) {
  const { t, language } = useLanguage();
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const current = /^\d{4}-\d{2}$/.test(value) ? value : null;
  const [year, setYear] = useState(() => Number((current ?? max ?? ymd(new Date())).slice(0, 4)));

  const monthName = (m: number, style: "short" | "long") => new Intl.DateTimeFormat(locale(language), { month: style }).format(new Date(2000, m, 1));
  const text = current ? new Intl.DateTimeFormat(locale(language), { month: "long", year: "numeric" }).format(new Date(Number(current.slice(0, 4)), Number(current.slice(5)) - 1, 1)) : null;
  const key = (y: number, m: number) => `${y}-${pad(m + 1)}`;
  const outOfRange = (k: string) => (min ? k < min : false) || (max ? k > max : false);
  const minYear = min ? Number(min.slice(0, 4)) : -Infinity;
  const maxYear = max ? Number(max.slice(0, 4)) : Infinity;

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) anchor.current?.focus();
  }, []);

  return (
    <>
      <PickerButton
        buttonRef={anchor}
        id={id}
        open={open}
        text={text}
        placeholder={placeholder ?? t("ctlPickMonth")}
        ariaLabel={ariaLabel}
        size={size}
        disabled={disabled}
        onClick={() => {
          if (!open) setYear(Number((current ?? max ?? ymd(new Date())).slice(0, 4)));
          setOpen(!open);
        }}
      />
      <Floating anchor={anchor} open={open} onClose={close} sheet={false} minWidth={280} matchWidth={false}>
        <div className="flex flex-col gap-2 p-3" role="dialog" aria-label={ariaLabel ?? t("ctlPickMonth")}>
          <div className="flex items-center justify-between">
            <button type="button" className={NAV_BTN} aria-label={t("ctlPrevYear")} disabled={year <= minYear} onClick={() => setYear(year - 1)}>
              <Glyph d={CHEVRON_LEFT} />
            </button>
            <p className="font-semibold tabular">{year}</p>
            <button type="button" className={NAV_BTN} aria-label={t("ctlNextYear")} disabled={year >= maxYear} onClick={() => setYear(year + 1)}>
              <Glyph d={CHEVRON_RIGHT} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: 12 }, (_, m) => {
              const k = key(year, m);
              const on = k === current;
              return (
                <button
                  key={m}
                  type="button"
                  disabled={outOfRange(k)}
                  aria-pressed={on}
                  aria-label={monthName(m, "long")}
                  autoFocus={on}
                  onClick={() => {
                    onChange(k);
                    close(true);
                  }}
                  className={`min-h-11 rounded-lg text-[15px] font-medium transition-colors disabled:text-ink-faint/60 disabled:hover:bg-transparent ${
                    on ? "bg-brand text-white" : "hover:bg-brand-tint"
                  }`}
                >
                  {monthName(m, "short")}
                </button>
              );
            })}
          </div>
          {clearable && current && (
            <button
              type="button"
              onClick={() => {
                onChange("");
                close(true);
              }}
              className="mt-1 self-end rounded-lg px-3 py-1.5 text-sm font-medium text-ink-soft hover:bg-paper"
            >
              {t("ctlClear")}
            </button>
          )}
        </div>
      </Floating>
    </>
  );
}

/** A day ("YYYY-MM-DD"), picked from a month calendar. Arrow keys move between days. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder,
  disabled,
  size,
  id,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  "aria-label"?: string;
}) {
  const { t, language } = useLanguage();
  const anchor = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const picked = parseYmd(value);
  const [focus, setFocus] = useState<Date>(() => picked ?? new Date());
  const today = ymd(new Date());

  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale(language), o).format(d);
  const text = picked ? fmt(picked, { day: "numeric", month: "short", year: "numeric" }) : null;
  const outOfRange = (k: string) => (min ? k < min : false) || (max ? k > max : false);

  const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
  // Weeks start on Monday.
  const lead = (first.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, i) => new Date(focus.getFullYear(), focus.getMonth(), 1 - lead + i));
  const weekdays = Array.from({ length: 7 }, (_, i) => fmt(new Date(2024, 0, 1 + i), { weekday: "narrow" }));
  const prevMonthEnd = ymd(new Date(focus.getFullYear(), focus.getMonth(), 0));
  const nextMonthStart = ymd(new Date(focus.getFullYear(), focus.getMonth() + 1, 1));

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) anchor.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    grid.current?.querySelector<HTMLElement>(`[data-day="${ymd(focus)}"]`)?.focus({ preventScroll: true });
  }, [open, focus]);

  const shift = (days: number) => setFocus((d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
  const keys = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (step) {
      event.preventDefault();
      shift(step);
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      setFocus((d) => new Date(d.getFullYear(), d.getMonth() + (event.key === "PageUp" ? -1 : 1), 1));
    }
  };

  const choose = (k: string) => {
    if (outOfRange(k)) return;
    onChange(k);
    close(true);
  };

  return (
    <>
      <PickerButton
        buttonRef={anchor}
        id={id}
        open={open}
        text={text}
        placeholder={placeholder ?? t("ctlPickDate")}
        ariaLabel={ariaLabel}
        size={size}
        disabled={disabled}
        onClick={() => {
          if (!open) setFocus(picked ?? (max && today > max ? parseYmd(max)! : new Date()));
          setOpen(!open);
        }}
      />
      <Floating anchor={anchor} open={open} onClose={close} sheet={false} minWidth={300} matchWidth={false}>
        <div className="flex flex-col gap-2 p-3" role="dialog" aria-label={ariaLabel ?? t("ctlPickDate")}>
          <div className="flex items-center justify-between">
            <button
              type="button"
              className={NAV_BTN}
              aria-label={t("ctlPrevMonth")}
              disabled={min ? prevMonthEnd < min : false}
              onClick={() => setFocus(new Date(focus.getFullYear(), focus.getMonth() - 1, 1))}
            >
              <Glyph d={CHEVRON_LEFT} />
            </button>
            <p className="font-semibold" aria-live="polite">
              {fmt(first, { month: "long", year: "numeric" })}
            </p>
            <button
              type="button"
              className={NAV_BTN}
              aria-label={t("ctlNextMonth")}
              disabled={max ? nextMonthStart > max : false}
              onClick={() => setFocus(new Date(focus.getFullYear(), focus.getMonth() + 1, 1))}
            >
              <Glyph d={CHEVRON_RIGHT} />
            </button>
          </div>
          <div ref={grid} role="grid" onKeyDown={keys} className="grid grid-cols-7 gap-0.5 text-center tabular">
            {weekdays.map((w, i) => (
              <span key={i} aria-hidden className="pb-1 text-xs font-semibold text-ink-faint">
                {w}
              </span>
            ))}
            {days.map((d) => {
              const k = ymd(d);
              const inMonth = d.getMonth() === focus.getMonth();
              const on = k === value;
              const isFocus = k === ymd(focus);
              return (
                <button
                  key={k}
                  type="button"
                  data-day={k}
                  tabIndex={isFocus ? 0 : -1}
                  disabled={outOfRange(k)}
                  aria-pressed={on}
                  aria-label={fmt(d, { day: "numeric", month: "long", year: "numeric" })}
                  onClick={() => choose(k)}
                  className={`relative flex aspect-square items-center justify-center rounded-full text-[15px] transition-colors disabled:text-ink-faint/50 disabled:hover:bg-transparent ${
                    on ? "bg-brand font-semibold text-white" : inMonth ? "hover:bg-brand-tint" : "text-ink-faint hover:bg-paper"
                  } ${k === today && !on ? "font-semibold text-brand ring-1 ring-brand/40" : ""}`}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
          {!outOfRange(today) && (
            <button type="button" onClick={() => choose(today)} className="self-end rounded-lg px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-tint">
              {t("ctlToday")}
            </button>
          )}
        </div>
      </Floating>
    </>
  );
}

/* ------------------------------------------------------------------ field */

/** A labelled control with an optional hint and error. The label wraps the control, so a tap on it reaches the control. */
export function Field({
  label,
  hint,
  error,
  children,
  className = "",
  optional,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Words shown after the label, such as "(optional)". */
  optional?: React.ReactNode;
}) {
  return (
    <label className={`relative flex flex-col gap-1.5 ${className}`}>
      <span className="text-[15px] font-semibold">
        {label}
        {optional && <span className="ml-1 font-normal text-ink-soft">{optional}</span>}
      </span>
      {children}
      {hint && !error && <span className="text-sm text-ink-soft">{hint}</span>}
      {error && (
        <span role="alert" className="text-sm font-medium text-danger">
          {error}
        </span>
      )}
    </label>
  );
}

/** A group of controls (radio cards, several check boxes) under one heading. */
export function FieldSet({ legend, hint, children, className = "" }: { legend: React.ReactNode; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <fieldset className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <legend className="mb-1.5 text-[15px] font-semibold">{legend}</legend>
      {children}
      {hint && <span className="text-sm text-ink-soft">{hint}</span>}
    </fieldset>
  );
}
