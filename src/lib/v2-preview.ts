// Pure cockpit rules (sections, validation, previews); no storage or network writes here.
export const V2_SECTIONS = [
  { id: 'overview', label: 'Overview', roles: [] },
  { id: 'receiving', label: 'Receiving', roles: ['admin', 'ops_warehouse', 'customer_service'] },
  { id: 'loading', label: 'Loading', roles: ['admin', 'ops_warehouse'] },
  { id: 'voyages', label: 'Voyages', roles: ['admin', 'ops_warehouse', 'sales', 'sales_accountant', 'customer_service'] },
  { id: 'billing', label: 'Billing', roles: ['admin', 'accountant', 'sales_accountant', 'sales'] },
  { id: 'counter', label: 'Front counter', roles: ['admin', 'accountant', 'sales_accountant', 'ops_warehouse', 'customer_service'] },
  { id: 'customers', label: 'Customers', roles: ['admin', 'sales', 'sales_accountant', 'customer_service', 'sourcing_agent'] },
  { id: 'delivery', label: 'Delivery', roles: ['admin', 'ops_warehouse', 'driver', 'customer_service'] },
  { id: 'sourcing', label: 'Sourcing', roles: ['admin', 'sourcing_agent'] },
  { id: 'reports', label: 'Reports', roles: ['admin', 'accountant', 'sales_accountant'] },
] as const;
export function permittedSections(roles: readonly string[]) {
  return V2_SECTIONS.filter(s => !s.roles.length || s.roles.some(r => roles.includes(r)));
}
export function intakeVolume(length: number, width: number, height: number, pieces: number) {
  if (![length, width, height, pieces].every(n => Number.isFinite(n) && n > 0) || !Number.isInteger(pieces)) return 0;
  return Math.round(length * width * height * pieces / 1e6 * 1e6) / 1e6;
}
export function intakeErrors(mark: string, tracking: string, volume: number) {
  return [!/^ND\d{4}$/.test(mark) ? 'Use an entry code in ND0001 format.' : '', !tracking.trim() ? 'Supplier tracking is required.' : '', volume <= 0 ? 'Enter positive dimensions and a whole number of cartons.' : ''].filter(Boolean);
}
export function paymentPreview(amount: number, currency: string, rate: number, balance: number) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Enter a positive payment amount.');
  if (currency !== 'USD' && currency !== 'GHS') throw new Error('Choose USD or GHS.');
  if (currency === 'GHS' && (!Number.isFinite(rate) || rate <= 0)) throw new Error('Confirm a positive exchange rate.');
  const credit = Math.round((currency === 'GHS' ? amount / rate : amount) * 100) / 100;
  if (credit <= 0 || credit > balance + 0.001) throw new Error('Payment must not exceed the invoice balance.');
  return { credit, remaining: Math.round((balance - credit) * 100) / 100 };
}
export function visibleCustomerInvoice(status: string) { return status !== 'draft' && status !== 'void'; }
