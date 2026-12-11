import type { ApplicationChoice } from '../db/schema.js';

export interface GuaranteeNote {
  scheme: 'CGFMU' | 'CGSSI' | 'CGTMSE';
  text: string;
}

/**
 * The credit guarantee that may cover this loan, for the officer (the applicant does not apply for it).
 * MUDRA loans: CGFMU. Stand-Up India: CGSSI. Other collateral-free loans to micro and small units: CGTMSE.
 * All are run by NCGTC/CGTMSE; the bank checks its own eligibility and fees.
 */
export function guaranteeFor(choice: Pick<ApplicationChoice, 'path' | 'schemeId'>, udyamRegistered: boolean): GuaranteeNote {
  if (choice.path === 'scheme' && choice.schemeId === 'mudra') {
    return {
      scheme: 'CGFMU',
      text: 'MUDRA loan: can be covered by the Credit Guarantee Fund for Micro Units (CGFMU, run by NCGTC), so no collateral or third-party guarantee is needed.',
    };
  }
  if (choice.path === 'scheme' && choice.schemeId === 'stand-up-india') {
    return {
      scheme: 'CGSSI',
      text: 'Stand-Up India loan: can be covered by the Credit Guarantee Scheme for Stand-Up India (CGSSI, run by NCGTC) instead of collateral.',
    };
  }
  return {
    scheme: 'CGTMSE',
    text: udyamRegistered
      ? 'Micro or small unit with Udyam registration: a collateral-free loan can be covered under CGTMSE.'
      : 'If the unit is a micro or small enterprise, a collateral-free loan can be covered under CGTMSE. Udyam registration is not on the file yet; CGTMSE cover needs it.',
  };
}
