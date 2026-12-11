import { z } from 'zod';
import { FACT_KEYS, factDef, type FactKey } from '../profile/facts.js';

/**
 * The one shape every scheme is stored in. Admins write it; a second person checks it before it goes live.
 * Each condition is a yes/no check on one answer, linked to the line of the official source it came from.
 */

export const textSchema = z.object({
  en: z.string().trim().min(1),
  kn: z.string().trim().min(1),
  hi: z.string().trim().min(1),
});

const factKey = z.enum(FACT_KEYS);
const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** One check on one answer. `in` / `not_in` take a list; the comparisons take a number. */
export const checkSchema = z
  .object({
    fact: factKey,
    op: z.enum(['eq', 'neq', 'in', 'not_in', 'gte', 'lte', 'gt', 'lt']),
    value: z.union([scalar, z.array(scalar).min(1)]),
  })
  .superRefine((check, ctx) => {
    const list = check.op === 'in' || check.op === 'not_in';
    if (list !== Array.isArray(check.value)) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: list ? 'use a list for in / not_in' : 'use one value' });
    }
    const numeric = ['gte', 'lte', 'gt', 'lt'].includes(check.op);
    const def = factDef(check.fact);
    if (numeric && def.kind !== 'number') {
      ctx.addIssue({ code: 'custom', path: ['op'], message: `${check.fact} is not a number` });
    }
    if (def.informational) {
      ctx.addIssue({ code: 'custom', path: ['fact'], message: `${check.fact} is free text; rules can't use it` });
    }
    // Enum values must be real options, so a typo can't silently never match.
    if (def.options) {
      const allowed = new Set(def.options.map((o) => o.value));
      for (const v of ([] as unknown[]).concat(check.value)) {
        if (!allowed.has(String(v))) ctx.addIssue({ code: 'custom', path: ['value'], message: `${String(v)} is not an option of ${check.fact}` });
      }
    }
  });

/** A web link shown to applicants: http(s) only, so an admin can't slip in a javascript: or data: link. */
export const webUrl = z.url({ protocol: /^https?$/, hostname: z.regexes.domain });

export const sourceSchema = z.object({
  url: webUrl,
  /** The exact words of the source this condition comes from. */
  quote: z.string().trim().min(5).max(600),
  page: z.string().trim().max(20).optional(),
});

export const conditionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    /** What must be true, for the applicant: "Your business is not crop farming". */
    label: textSchema,
    /** Shown when it is not met: "Only for new units". */
    failReason: textSchema,
    source: sourceSchema,
    /** All of these must hold... */
    all: z.array(checkSchema).optional(),
    /** ...or at least one of these. Exactly one of `all` / `any`. */
    any: z.array(checkSchema).optional(),
    /** The condition only applies when all of these hold (for example: only for loans above ₹10 lakh). */
    when: z.array(checkSchema).optional(),
  })
  .refine((c) => !!c.all?.length !== !!c.any?.length, { message: 'give exactly one of all / any' });

/** When applications can be made. A scheme can match and still not be open: the applicant is told plainly. */
export const windowSchema = z.discriminatedUnion('kind', [
  /** Open all year. */
  z.object({ kind: z.literal('always') }),
  /** Opens for a period (often a few weeks a year). */
  z.object({
    kind: z.literal('periodic'),
    opens: z.iso.date().optional(),
    closes: z.iso.date().optional(),
    note: textSchema,
  }),
  /** Not taking new applications now (for example, waiting for the scheme to be renewed). */
  z.object({ kind: z.literal('paused'), note: textSchema }),
  /** We could not confirm whether applications are open: the applicant should check where it says. */
  z.object({ kind: z.literal('unconfirmed'), note: textSchema }),
]);

export const schemeTestSchema = z.object({
  name: z.string().min(1),
  facts: z.partialRecord(factKey, scalar),
  expect: z.enum(['eligible', 'maybe', 'not_eligible']),
  /** Conditions that must be the ones failing (for not_eligible) or unknown (for maybe). */
  because: z.array(z.string()).optional(),
});

export const schemeDataSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: textSchema,
    runBy: textSchema,
    level: z.enum(['central', 'karnataka']),
    /** Ranking: a subsidy helps most, then lower interest, then a plain loan. */
    benefitType: z.enum(['subsidy', 'interest', 'loan']),
    benefit: textSchema,
    minLoan: z.number().int().nonnegative().optional(),
    maxLoan: z.number().int().positive().optional(),
    conditions: z.array(conditionSchema).min(1),
    documents: z.array(textSchema),
    howToApply: textSchema,
    applyUrl: webUrl.optional(),
    window: windowSchema,
    sources: z.array(z.object({ title: z.string().min(1), url: webUrl, date: z.string().optional() })).min(1),
    /** When a person last checked every condition against the sources. */
    lastChecked: z.iso.date(),
    tests: z.array(schemeTestSchema).min(1),
  })
  .superRefine((scheme, ctx) => {
    const ids = new Set<string>();
    for (const c of scheme.conditions) {
      if (ids.has(c.id)) ctx.addIssue({ code: 'custom', path: ['conditions'], message: `duplicate condition id ${c.id}` });
      ids.add(c.id);
    }
    scheme.tests.forEach((test, i) =>
      test.because?.forEach((id) => {
        if (!ids.has(id)) ctx.addIssue({ code: 'custom', path: ['tests', i, 'because'], message: `no condition ${id}` });
      }),
    );
  });

export type Check = z.infer<typeof checkSchema>;
export type Condition = z.infer<typeof conditionSchema>;
export type SchemeData = z.infer<typeof schemeDataSchema>;
export type SchemeTest = z.infer<typeof schemeTestSchema>;
export type FactKeyOf<T> = T extends { fact: infer K } ? K : FactKey;
