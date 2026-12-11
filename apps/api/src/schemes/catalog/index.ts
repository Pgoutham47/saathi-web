import type { SchemeData } from '../scheme.schema.js';
import { adcl } from './adcl.js';
import { cmegp } from './cmegp.js';
import { dbcdc } from './dbcdc.js';
import { karnatakaIndustrialPolicy } from './karnataka-industrial-policy.js';
import { kmdc } from './kmdc.js';
import { kmvstdc } from './kmvstdc.js';
import { mudra } from './mudra.js';
import { nbcfdc, nmdfc, nsfdc, nskfdc, nstfdc } from './national-corporations.js';
import { pmSvanidhi } from './pm-svanidhi.js';
import { pmVishwakarma } from './pm-vishwakarma.js';
import { pmegp } from './pmegp.js';
import { pmfme } from './pmfme.js';
import { preranaSc, preranaSt } from './prerana.js';
import { shgBankLinkage, streeShakti } from './shg-groups.js';
import { standUpIndia } from './stand-up-india.js';
import { sarathiBc, sarathiMinority, sarathiSc, sarathiSt } from './swavalambi-sarathi.js';
import { udyogini } from './udyogini.js';

/**
 * The schemes, as researched from their official sources on 7 December 2026.
 * Phase 1: the first seven. Phase 6: the Karnataka development corporations and their group schemes,
 * the national finance corporations, PMFME, SHG bank linkage and the Karnataka Industrial Policy.
 * They are loaded as versions waiting for a second person to check them (see scripts/seed-schemes.ts),
 * never straight into the live catalog.
 */
export const CATALOG: SchemeData[] = [
  mudra,
  pmegp,
  standUpIndia,
  pmSvanidhi,
  pmVishwakarma,
  cmegp,
  udyogini,
  // Karnataka development corporations
  adcl,
  kmvstdc,
  dbcdc,
  kmdc,
  sarathiSc,
  sarathiSt,
  sarathiBc,
  sarathiMinority,
  preranaSc,
  preranaSt,
  // Women's groups
  streeShakti,
  shgBankLinkage,
  // Food processing and industry
  pmfme,
  karnatakaIndustrialPolicy,
  // National finance corporations
  nsfdc,
  nskfdc,
  nbcfdc,
  nmdfc,
  nstfdc,
];
