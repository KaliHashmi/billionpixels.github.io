import { DEMO_ACCEPTED_BY, DEMO_COMPANY_NAME, documentBranding, generatedStampSvg, isDemoCompany, signatureSvg, svgDataUri, svgFromDataUri, toBase64 } from '../src/domain/branding';
import { acceptTerms } from '../src/domain/legal';
import { createDemoCompany } from '../src/domain/seed';
import { createCompany, ensureCompanyDefaults } from '../src/domain/template';
import { AppState } from '../src/domain/types';
import { invoiceHtml, reportHtml, statementHtml, voucherHtml } from '../src/services/documents';

describe('stamp and signature', () => {
  const s = createDemoCompany();
  const posted = s.moves.find((m) => m.moveType === 'out_invoice' && m.state === 'posted')!;
  const bill = s.moves.find((m) => m.moveType === 'in_invoice' && m.state === 'posted')!;

  it('prints on every kind of document unless switched off', () => {
    const report = reportHtml(s, { title: 'VAT Return', subtitle: '', columns: [''], rows: [] });
    for (const html of [invoiceHtml(s, posted), invoiceHtml(s, bill), invoiceHtml(s, { ...posted, state: 'draft' }), voucherHtml(s, s.payments.find((p) => p.state === 'posted')!), report, statementHtml(s, s.partners[0], [])]) {
      expect(html).toContain('class="stamp"');
      expect(html).toContain('class="signature"');
    }
    expect(invoiceHtml(s, posted)).toContain('Ahmed Al Balushi');
    expect(invoiceHtml(s, { ...posted, state: 'cancel' })).not.toContain('class="seal"');
    const off = { ...s, settings: { ...s.settings, brandDrafts: false, brandPurchases: false, brandReports: false } };
    expect(invoiceHtml(off, { ...posted, state: 'draft' })).not.toContain('class="seal"');
    expect(invoiceHtml(off, bill)).not.toContain('class="seal"');
    expect(reportHtml(off, { title: 'x', subtitle: '', columns: [''], rows: [] })).not.toContain('class="seal"');
    expect(invoiceHtml(off, posted)).toContain('class="seal"');
  });

  it('gives books that never chose a stamp the generated one, and upgrades old demo books', () => {
    const plain = createCompany({ companyName: 'Muscat Traders', currency: 'OMR', vatRate: 5, country: 'OM' });
    expect(documentBranding(plain.settings, 'sales')?.stamp).toContain('MUSCAT%20TRADERS');
    const oldDemo = { ...s, settings: { ...s.settings, stampMode: undefined, signatureImage: undefined, signatoryName: undefined } };
    const upgraded = ensureCompanyDefaults(oldDemo);
    expect(upgraded.settings.signatureImage).toBeDefined();
    expect(upgraded.settings.signatoryName).toBe('Ahmed Al Balushi');
    expect(ensureCompanyDefaults(upgraded)).toBe(upgraded);
  });

  it('prints nothing when no stamp or signature is set up, or the document type is switched off', () => {
    expect(documentBranding({ ...s.settings, stampMode: 'none', signatureImage: undefined }, 'sales')).toBeUndefined();
    expect(documentBranding({ ...s.settings, brandSales: false }, 'sales')).toBeUndefined();
    expect(documentBranding({ ...s.settings, stampMode: 'image', stampImage: undefined, signatureImage: undefined }, 'vouchers')).toBeUndefined();
  });

  it('draws the stamp from the company details', () => {
    const svg = generatedStampSvg(s.settings);
    expect(svg).toContain('HISAB DEMO TRADING LLC');
    expect(svg).toContain('SULTANATE OF OMAN');
    expect(svg).toContain('سلطنة عُمان');
    expect(svg).toContain('OM1100000000');
    expect(generatedStampSvg({ ...s.settings, companyName: 'A & <B>' })).toContain('A &amp; &lt;B&gt;');
    expect(svgFromDataUri(svgDataUri(svg))).toBe(svg);
  });

  it('crops a drawn signature to the ink', () => {
    expect(signatureSvg([])).toBeUndefined();
    const svg = signatureSvg([[[100, 50], [140, 70]], [[120, 90]]])!;
    expect(svg).toContain('viewBox="0 0 52 52"');
    expect(svg).toContain('M6 6L46 26M26 46l0.1 0');
  });

  it('encodes base64 like the platform does', () => {
    for (const text of ['', 'a', 'ab', 'abc', 'stamp ✓ ختم']) {
      const bytes = new TextEncoder().encode(text);
      expect(toBase64(bytes)).toBe(btoa(String.fromCharCode(...bytes)));
    }
  });
});

describe('leaving the demo without a sign-in', () => {
  const accepted = (state: AppState, name: string, id?: string) => acceptTerms(state, { id, name });

  it('is offered for the demo company only', () => {
    expect(isDemoCompany(accepted(createDemoCompany(), DEMO_ACCEPTED_BY))).toBe(true);
  });

  it('is never offered for a company somebody registered, renamed or restored', () => {
    const own = createCompany({ companyName: 'Demo Trading', currency: 'OMR', vatRate: 5, country: 'OM' });
    expect(isDemoCompany(accepted(own, 'Ahmed (admin)', 'u1'))).toBe(false);
    const sameName = createCompany({ companyName: DEMO_COMPANY_NAME, currency: 'OMR', vatRate: 5, country: 'OM' });
    expect(isDemoCompany(accepted(sameName, 'Demo company', 'u1'))).toBe(false);
    const demo = accepted(createDemoCompany(), DEMO_ACCEPTED_BY);
    expect(isDemoCompany({ ...demo, settings: { ...demo.settings, companyName: 'My Real Company' } })).toBe(false);
  });
});
