import { describe, expect, it } from 'bun:test';
import { intakeVolume, intakeErrors, paymentPreview, permittedSections, visibleCustomerInvoice } from './v2-preview';
describe('safe V2 rehearsal rules', () => {
  it('keeps entry codes in ND#### format', () => { expect(intakeErrors('ND0068', 'SUP-123', 1)).toEqual([]); expect(intakeErrors('ND68', 'SUP-123', 1)).toContain('Use an entry code in ND0001 format.'); });
  it('requires supplier tracking rather than a generated code', () => { expect(intakeErrors('ND0068', '', 1)).toContain('Supplier tracking is required.'); });
  it('calculates CBM from carton dimensions without saving cargo', () => { expect(intakeVolume(100, 50, 40, 2)).toBe(0.4); expect(intakeVolume(100, 50, 40, 1.5)).toBe(0); });
  it('keeps USD invoice credit when paid in cedis', () => { expect(paymentPreview(1158, 'GHS', 11.58, 200)).toEqual({ credit: 100, remaining: 100 }); });
  it('blocks missing-rate and overpayment previews', () => { expect(() => paymentPreview(100, 'GHS', 0, 200)).toThrow(); expect(() => paymentPreview(201, 'USD', 0, 200)).toThrow(); });
  it('excludes draft and void invoices from customer billing', () => { expect(visibleCustomerInvoice('draft')).toBe(false); expect(visibleCustomerInvoice('void')).toBe(false); expect(visibleCustomerInvoice('sent')).toBe(true); });
  it('does not offer warehouse staff financial or sourcing workspaces', () => { const ids = permittedSections(['ops_warehouse']).map(s => s.id); expect(ids).toContain('loading'); expect(ids).not.toContain('billing'); expect(ids).not.toContain('sourcing'); });
});
