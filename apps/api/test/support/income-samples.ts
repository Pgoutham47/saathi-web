/**
 * Writes sample statements to try the proof-of-income screens by hand (all invented data):
 *   node <compiled income-samples.js> <folder>
 * Writes the test certifying authority too: point INCOME_TRUSTED_CERTS at test-ca.pem so the signed PDF counts as "high".
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { canaraCsv, karnatakaBankCsv, money, phonepeCsv, sbiPdf, sbiXls, tailorFixture, unionCsv } from './income-fixtures.js';
import { makeTestSigner } from './income-pdf.js';

const dir = process.argv[2];
if (!dir) throw new Error('Give a folder to write the samples to.');
mkdirSync(dir, { recursive: true });

const signer = makeTestSigner('State Bank of India');
const fx = tailorFixture();
const signed = sbiPdf(fx, { signer });
const amount = money(fx.events.find((e) => e.kind === 'neft_in')!.amount);
const edited = Buffer.from(signed);
edited.write(`(${amount.replace('4', '9')}) Tj`, signed.indexOf(`(${amount}) Tj`, 0, 'latin1'), 'latin1');

const files: Record<string, Buffer> = {
  'test-ca.pem': Buffer.from(signer.ca.pem),
  'sbi-e-statement-signed.pdf': signed,
  'sbi-e-statement-EDITED.pdf': edited,
  'sbi-money-going-round.pdf': sbiPdf(tailorFixture({ roundTrip: true }), { signer }),
  'sbi-statement.xls': sbiXls(fx),
  'canara-statement.csv': canaraCsv(fx),
  'karnataka-bank-statement.csv': karnatakaBankCsv(fx),
  'union-bank-statement.csv': unionCsv(fx),
  'phonepe-business.csv': phonepeCsv(fx),
};
for (const [name, buf] of Object.entries(files)) writeFileSync(join(dir, name), buf);
console.log(`Wrote ${Object.keys(files).length} files to ${dir}. Expected: ₹${fx.expected.monthlyIncome} a month, weakest ${fx.expected.weakestMonth.month} ₹${fx.expected.weakestMonth.income}.`);
