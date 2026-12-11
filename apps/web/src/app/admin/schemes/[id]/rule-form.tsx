"use client";

import { useEffect, useState } from "react";
import { Checkbox, DatePicker, Field, FieldSet, Segmented, Select } from "@/components/controls";
import { Button, Card } from "@/components/ui";
import type { SchemeCheck, SchemeData } from "@/lib/api";

/** An answer a rule can check, as the API's /admin/schemes/facts gives it. */
export interface RuleFact {
  key: string;
  kind: "enum" | "boolean" | "number" | "text" | "loans";
  question: string;
  unit?: "rupees" | "years";
  options?: { value: string; label: string }[];
}

type Text = { en: string; kn: string; hi: string };
type Condition = SchemeData["conditions"][number];
type Scalar = string | number | boolean;
type Data = SchemeData & { minLoan?: number; maxLoan?: number; window: SchemeData["window"] };

const EMPTY_TEXT: Text = { en: "", kn: "", hi: "" };

/** The comparisons offered for each kind of answer, in plain words. */
const OPS_BY_KIND: Record<string, { value: string; label: string }[]> = {
  number: [
    { value: "lte", label: "is at most" },
    { value: "gte", label: "is at least" },
    { value: "lt", label: "is less than" },
    { value: "gt", label: "is more than" },
    { value: "eq", label: "is exactly" },
    { value: "neq", label: "is not" },
  ],
  enum: [
    { value: "eq", label: "is" },
    { value: "neq", label: "is not" },
    { value: "in", label: "is one of" },
    { value: "not_in", label: "is none of" },
  ],
  boolean: [{ value: "eq", label: "is" }],
};
const opsFor = (fact?: RuleFact) => OPS_BY_KIND[fact?.kind === "loans" ? "boolean" : (fact?.kind ?? "enum")] ?? OPS_BY_KIND.enum;
const isList = (op: string) => op === "in" || op === "not_in";

const WINDOW_KINDS = [
  { value: "always", label: "Open all year" },
  { value: "periodic", label: "Opens for a period" },
  { value: "paused", label: "Not taking applications now" },
  { value: "unconfirmed", label: "We could not confirm" },
];

/** A fresh check on a fact: its first comparison and a sensible starting value. */
function startCheck(fact: RuleFact): SchemeCheck {
  const op = opsFor(fact)[0].value;
  if (fact.kind === "number") return { fact: fact.key, op, value: 0 };
  if (fact.kind === "enum") return { fact: fact.key, op, value: fact.options?.[0]?.value ?? "" };
  return { fact: fact.key, op, value: true };
}

/**
 * The scheme's rules as a form: loan limits, when people can apply, and each condition with its checks and source.
 * Everything else (names, documents, test cases) stays in the data box under "Advanced".
 */
export function RuleForm({ data, facts, onChange }: { data: Data; facts: RuleFact[]; onChange: (data: Data) => void }) {
  const set = (patch: Partial<Data>) => onChange({ ...data, ...patch });
  const setCondition = (i: number, c: Condition) => set({ conditions: data.conditions.map((old, j) => (j === i ? c : old)) });

  function addCondition() {
    const taken = new Set(data.conditions.map((c) => c.id));
    let n = data.conditions.length + 1;
    while (taken.has(`rule_${n}`)) n++;
    const first = facts[0];
    set({
      conditions: [
        ...data.conditions,
        { id: `rule_${n}`, label: { ...EMPTY_TEXT }, failReason: { ...EMPTY_TEXT }, source: { url: "", quote: "" }, all: first ? [startCheck(first)] : [] },
      ],
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Loan amount</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Smallest loan (₹)" optional="(optional)" hint={data.minLoan ? rupees(data.minLoan) : undefined}>
            <NumberInput value={data.minLoan} onChange={(minLoan) => set({ minLoan })} />
          </Field>
          <Field label="Largest loan (₹)" optional="(optional)" hint={data.maxLoan ? rupees(data.maxLoan) : undefined}>
            <NumberInput value={data.maxLoan} onChange={(maxLoan) => set({ maxLoan })} />
          </Field>
        </div>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">When people can apply</h2>
        <WindowEditor value={data.window} onChange={(window) => set({ window })} />
      </Card>

      <div className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Conditions ({data.conditions.length})</h2>
            <p className="text-sm text-ink-soft">A person fits the scheme only if every condition is true for them.</p>
          </div>
        </div>
        {data.conditions.map((c, i) => (
          <ConditionEditor
            key={c.id}
            index={i}
            condition={c}
            facts={facts}
            onChange={(next) => setCondition(i, next)}
            onRemove={data.conditions.length > 1 ? () => set({ conditions: data.conditions.filter((_, j) => j !== i) }) : undefined}
          />
        ))}
        <Button variant="secondary" size="md" onClick={addCondition}>
          + Add a condition
        </Button>
      </div>

      <Card className="flex flex-col gap-3">
        <Field label="Rules last checked against the sources">
          <DatePicker value={data.lastChecked} onChange={(lastChecked) => set({ lastChecked })} aria-label="Rules last checked" />
        </Field>
      </Card>
    </div>
  );
}

function ConditionEditor({
  index,
  condition: c,
  facts,
  onChange,
  onRemove,
}: {
  index: number;
  condition: Condition;
  facts: RuleFact[];
  onChange: (c: Condition) => void;
  onRemove?: () => void;
}) {
  const match: "all" | "any" = c.any?.length ? "any" : "all";
  const checks = (match === "any" ? c.any : c.all) ?? [];
  const setChecks = (list: SchemeCheck[]) => onChange({ ...without(c, "all", "any"), [match]: list });
  const setMatch = (to: "all" | "any") => onChange({ ...without(c, "all", "any"), [to]: checks });
  const setWhen = (list: SchemeCheck[] | undefined) => onChange(list && list.length ? { ...c, when: list } : without(c, "when"));

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">
            Condition {index + 1}
            {c.label.en ? `: ${c.label.en}` : ""}
          </h3>
          <p className="text-xs text-ink-faint">ID {c.id} (test cases refer to it)</p>
        </div>
        {onRemove && (
          <Button variant="ghost" size="sm" className="!w-auto text-danger" onClick={onRemove}>
            Remove
          </Button>
        )}
      </div>

      <FieldSet legend="The rule" hint={checks.length > 1 ? undefined : "Add more checks if the scheme asks for more than one thing here."}>
        {checks.length > 1 && (
          <Segmented
            label="How the checks combine"
            value={match}
            onChange={setMatch}
            options={[
              { value: "all", label: "All must be true" },
              { value: "any", label: "Any one is enough" },
            ]}
          />
        )}
        <ChecksEditor checks={checks} facts={facts} onChange={setChecks} required />
      </FieldSet>

      <div className="flex flex-col gap-3">
        <Checkbox checked={c.when !== undefined} onChange={(on) => setWhen(on && facts[0] ? [startCheck(facts[0])] : undefined)}>
          Only applies in some cases (for example, only for loans above ₹10 lakh)
        </Checkbox>
        {c.when && (
          <FieldSet legend="Only when">
            <ChecksEditor checks={c.when} facts={facts} onChange={(list) => setWhen(list)} />
          </FieldSet>
        )}
      </div>

      <TextFields legend="What must be true, as the applicant reads it" hint='For example: "Your family earns ₹3 lakh a year or less"' value={c.label} onChange={(label) => onChange({ ...c, label })} />
      <TextFields legend="What the applicant reads when it is not true" hint='For example: "Only for families earning up to ₹3 lakh a year"' value={c.failReason} onChange={(failReason) => onChange({ ...c, failReason })} />

      <FieldSet legend="Where this rule comes from" hint="The checker compares the rule with these exact words.">
        <Field label="Link to the official document">
          <input type="url" required className="field min-h-11" value={c.source.url} onChange={(e) => onChange({ ...c, source: { ...c.source, url: e.target.value } })} placeholder="https://" />
        </Field>
        <Field label="The exact words from the document">
          <textarea required rows={3} className="field py-3" value={c.source.quote} onChange={(e) => onChange({ ...c, source: { ...c.source, quote: e.target.value } })} />
        </Field>
        <Field label="Page" optional="(optional)">
          <input
            className="field min-h-11 max-w-40"
            value={c.source.page ?? ""}
            onChange={(e) => onChange({ ...c, source: e.target.value ? { ...c.source, page: e.target.value } : without(c.source, "page") })}
          />
        </Field>
      </FieldSet>
    </Card>
  );
}

/** A list of checks, one per line, with buttons to add and remove. */
function ChecksEditor({ checks, facts, onChange, required }: { checks: SchemeCheck[]; facts: RuleFact[]; onChange: (list: SchemeCheck[]) => void; required?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {checks.map((check, i) => (
        <CheckRow
          key={i}
          check={check}
          facts={facts}
          onChange={(next) => onChange(checks.map((old, j) => (j === i ? next : old)))}
          onRemove={!required || checks.length > 1 ? () => onChange(checks.filter((_, j) => j !== i)) : undefined}
        />
      ))}
      {facts[0] && (
        <Button variant="ghost" size="sm" className="!w-auto self-start" onClick={() => onChange([...checks, startCheck(facts[0])])}>
          + Add a check
        </Button>
      )}
    </div>
  );
}

/** One check: which answer, how it is compared, and with what. Reads like a sentence. */
function CheckRow({ check, facts, onChange, onRemove }: { check: SchemeCheck; facts: RuleFact[]; onChange: (c: SchemeCheck) => void; onRemove?: () => void }) {
  const fact = facts.find((f) => f.key === check.fact);
  const ops = opsFor(fact);

  function setOp(op: string) {
    let value = check.value;
    if (isList(op) && !Array.isArray(value)) value = [value];
    if (!isList(op) && Array.isArray(value)) value = value[0] ?? "";
    onChange({ ...check, op, value });
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-paper p-3">
      <div className="grid gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Select
          value={check.fact}
          onChange={(key) => {
            const next = facts.find((f) => f.key === key);
            if (next) onChange(startCheck(next));
          }}
          title="Which answer"
          aria-label="Which answer"
          searchable
          options={facts.map((f) => ({ value: f.key, label: f.question, hint: f.key }))}
          placeholder={check.fact}
        />
        <Select value={check.op} onChange={setOp} title="How to compare" aria-label="How to compare" options={ops} />
      </div>
      <ValueInput check={check} fact={fact} onChange={(value) => onChange({ ...check, value })} />
      {onRemove && (
        <Button variant="ghost" size="sm" className="!w-auto self-end text-danger" onClick={onRemove}>
          Remove this check
        </Button>
      )}
    </div>
  );
}

function ValueInput({ check, fact, onChange }: { check: SchemeCheck; fact?: RuleFact; onChange: (v: SchemeCheck["value"]) => void }) {
  if (fact?.kind === "number") {
    const n = typeof check.value === "number" ? check.value : Number(check.value);
    return (
      <div className="flex items-center gap-2">
        {fact.unit === "rupees" && <span className="font-semibold">₹</span>}
        <NumberInput value={Number.isFinite(n) ? n : undefined} onChange={(v) => onChange(v ?? 0)} className="max-w-52" />
        {fact.unit === "years" && <span className="text-ink-soft">years</span>}
        {fact.unit === "rupees" && Number.isFinite(n) && n > 0 && <span className="text-sm text-ink-soft">{rupees(n)}</span>}
      </div>
    );
  }

  if (fact?.kind === "enum" && fact.options) {
    if (isList(check.op)) {
      const chosen = new Set((Array.isArray(check.value) ? check.value : [check.value]).map(String));
      return (
        <div className="grid gap-1 sm:grid-cols-2">
          {fact.options.map((o) => (
            <Checkbox
              key={o.value}
              checked={chosen.has(o.value)}
              onChange={(on) => {
                const next = fact.options!.map((x) => x.value).filter((v) => (v === o.value ? on : chosen.has(v)));
                // The rule needs at least one; keep the last one ticked.
                if (next.length) onChange(next);
              }}
            >
              {o.label}
            </Checkbox>
          ))}
        </div>
      );
    }
    return <Select value={String(check.value)} onChange={onChange} title="Value" aria-label="Value" options={fact.options} />;
  }

  if (fact?.kind === "boolean" || fact?.kind === "loans") {
    return (
      <Segmented
        label="Value"
        value={check.value === false ? "no" : "yes"}
        onChange={(v) => onChange(v === "yes")}
        options={[
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ]}
      />
    );
  }

  // An answer this form doesn't know: edit the raw value.
  return (
    <input
      className="field min-h-11"
      aria-label="Value"
      value={Array.isArray(check.value) ? check.value.join(", ") : String(check.value)}
      onChange={(e) => onChange(isList(check.op) ? e.target.value.split(",").map((s) => s.trim()).filter(Boolean) : (e.target.value as Scalar))}
    />
  );
}

function WindowEditor({ value, onChange }: { value: Data["window"]; onChange: (w: Data["window"]) => void }) {
  const note = value.note ?? { ...EMPTY_TEXT };
  return (
    <div className="flex flex-col gap-4">
      <Field label="Applications">
        <Select
          value={value.kind}
          onChange={(kind) => onChange(kind === "always" ? { kind } : kind === "periodic" ? { kind, opens: value.opens, closes: value.closes, note } : { kind, note })}
          title="Applications"
          options={WINDOW_KINDS}
        />
      </Field>
      {value.kind === "periodic" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Opens" optional="(optional)">
            <DatePicker value={value.opens ?? ""} onChange={(opens) => onChange({ ...value, opens: opens || undefined })} aria-label="Opens" />
          </Field>
          <Field label="Closes" optional="(optional)">
            <DatePicker value={value.closes ?? ""} onChange={(closes) => onChange({ ...value, closes: closes || undefined })} aria-label="Closes" />
          </Field>
        </div>
      )}
      {value.kind !== "always" && <TextFields legend="What to tell applicants about this" value={note} onChange={(n) => onChange({ ...value, note: n })} />}
    </div>
  );
}

/** One text in the three languages the applicant can read Saathi in. */
function TextFields({ legend, hint, value, onChange }: { legend: string; hint?: string; value: Text; onChange: (t: Text) => void }) {
  return (
    <FieldSet legend={legend} hint={hint}>
      <div className="grid gap-3 lg:grid-cols-3">
        {(
          [
            ["en", "English"],
            ["kn", "ಕನ್ನಡ (Kannada)"],
            ["hi", "हिन्दी (Hindi)"],
          ] as const
        ).map(([lang, name]) => (
          <Field key={lang} label={name}>
            <textarea required rows={2} className="field py-3" value={value[lang] ?? ""} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />
          </Field>
        ))}
      </div>
    </FieldSet>
  );
}

/** A whole number that may be left empty, without jumping while it is typed. */
function NumberInput({ value, onChange, className = "" }: { value: number | undefined; onChange: (v: number | undefined) => void; className?: string }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  useEffect(() => {
    // Follow changes made elsewhere (the data box), but not our own typing.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText((old) => (Number(old) === value || (old === "" && value === undefined) ? old : value === undefined ? "" : String(value)));
  }, [value]);
  return (
    <input
      type="text"
      inputMode="numeric"
      className={`field min-h-11 ${className}`}
      value={text}
      onChange={(e) => {
        const raw = e.target.value.replace(/[,\s₹]/g, "");
        if (raw !== "" && !/^\d+$/.test(raw)) return;
        setText(raw);
        onChange(raw === "" ? undefined : Number(raw));
      }}
    />
  );
}

/** A copy without the given keys, so the saved data has no empty leftovers. */
function without<T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> {
  const copy = { ...value };
  for (const k of keys) delete copy[k];
  return copy;
}

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
