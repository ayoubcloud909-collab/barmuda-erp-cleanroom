export type CompanyBranding = {
  logoUrl?: string | null;
  headerTitle?: string | null;
  phonePrimary?: string | null;
  phoneSecondary?: string | null;
  addressLine?: string | null;
  returnPolicy?: string | null;
  footerNote?: string | null;
  socialLinks?: Record<string, string> | null;
  partnerBrands?: string[] | null;
};

export type ThermalReceiptData = {
  invoiceNumber: string;
  issuedAt: string;
  cashierName: string;
  customerName: string;
  lines: Array<{ name: string; quantity: number; totalLyd: string }>;
  totalLyd: string;
  payments: Array<{ label: string; amountLyd: string }>;
  changeLyd: string;
  branding?: CompanyBranding;
};

export function ThermalReceipt({ receipt }: { receipt: ThermalReceiptData }) {
  const branding = receipt.branding ?? {};
  const socialEntries = Object.entries(branding.socialLinks ?? {}).filter(([, value]) => Boolean(value));
  const partnerBrands = (branding.partnerBrands ?? []).filter(Boolean);
  const companyName = branding.headerTitle || "المؤسسة";

  return <article id="thermal-receipt" className="thermal-receipt" dir="rtl">
    <header>
      {branding.logoUrl ? <img src={branding.logoUrl} alt={`شعار ${companyName}`} className="mx-auto max-h-14 max-w-24 object-contain" /> : null}
      <strong>{companyName}</strong>
      {branding.addressLine ? <span>{branding.addressLine}</span> : null}
      {branding.phonePrimary ? <span>هاتف: {branding.phonePrimary}</span> : null}
      {branding.phoneSecondary ? <span>خدمة العملاء: {branding.phoneSecondary}</span> : null}
    </header>
    <hr />
    <section className="grid gap-1"><span>فاتورة مبيعات: {receipt.invoiceNumber}</span><span>التاريخ: {receipt.issuedAt}</span><span>الكاشير: {receipt.cashierName}</span><span>العميل: {receipt.customerName}</span></section>
    <hr />
    <table><thead><tr><th>البند</th><th>الكمية</th><th>الإجمالي</th></tr></thead><tbody>{receipt.lines.map((line, index) => <tr key={`${line.name}-${index}`}><td>{line.name}</td><td>{line.quantity}</td><td>{line.totalLyd}</td></tr>)}</tbody></table>
    <hr />
    <section><strong>الإجمالي الكلي: {receipt.totalLyd} د.ل</strong><p>طرق السداد:</p>{receipt.payments.map((payment, index) => <div key={`${payment.label}-${index}`}><span>{payment.label}</span><span>{payment.amountLyd} د.ل</span></div>)}<div><span>الباقي المسترجع</span><span>{receipt.changeLyd} د.ل</span></div></section>
    {partnerBrands.length || socialEntries.length || branding.returnPolicy || branding.footerNote ? <><hr /><footer>{partnerBrands.length ? <span>خدماتنا: {partnerBrands.join(" • ")}</span> : null}{socialEntries.map(([name, value]) => <span key={name}>{name}: {value}</span>)}{branding.returnPolicy ? <span>سياسة الاستبدال: {branding.returnPolicy}</span> : null}{branding.footerNote ? <span>{branding.footerNote}</span> : null}</footer></> : null}
  </article>;
}
