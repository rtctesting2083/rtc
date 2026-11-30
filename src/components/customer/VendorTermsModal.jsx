import React from 'react';
import { FileText, ShieldCheck, Printer, CheckCircle2 } from 'lucide-react';

export function VendorTermsModal({ onClose }) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ fontSize: '13px', color: '#1e293b', maxHeight: '70vh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: '14px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ margin: '0 0 2px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
              Vendor Service Agreement & Terms of Service
            </h3>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
              Real Time Courier (R.T.C. Courier Pvt. Ltd.) · Standard Logistics Operating Policy
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '12px',
              fontWeight: 600,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <Printer size={13} /> Print
          </button>
        </div>
      </div>

      <div style={{ overflowY: 'auto', paddingRight: '6px', display: 'flex', flexDirection: 'column', gap: '14px', lineHeight: '1.5' }}>
        {/* Section 1 */}
        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 6px', fontSize: '13.5px', fontWeight: 700, color: '#dc2626' }}>
            1. Booking, Packaging & Dispatch Guidelines
          </h4>
          <ul style={{ margin: 0, paddingLeft: '18px', color: '#334155', fontSize: '12.5px' }}>
            <li>Vendors must securely pack all items with appropriate cushioning, bubble wrap, or corrugated boxes to prevent transit damage.</li>
            <li>Each parcel must have a clearly legible shipping label displaying the unique tracking barcode, recipient's full delivery address, and active mobile number.</li>
            <li>Weight and volumetric dimensions declared during booking are subject to audit and verification by RTC hub weighing scales.</li>
          </ul>
        </div>

        {/* Section 2 */}
        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 6px', fontSize: '13.5px', fontWeight: 700, color: '#dc2626' }}>
            2. Cash on Delivery (COD) Collections & Settlement Policy
          </h4>
          <ul style={{ margin: 0, paddingLeft: '18px', color: '#334155', fontSize: '12.5px' }}>
            <li>RTC Courier collects COD amounts in cash or via approved digital QR from consignees upon delivery completion.</li>
            <li>COD payouts are transferred directly to the vendor's verified bank account based on the agreed payout schedule (Weekly or Bi-Weekly).</li>
            <li>Applicable delivery charges, reverse logistics fees, or government taxes are deducted from the gross COD collections.</li>
          </ul>
        </div>

        {/* Section 3 */}
        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 6px', fontSize: '13.5px', fontWeight: 700, color: '#dc2626' }}>
            3. Delivery Attempts, RTO & Exchange Policies
          </h4>
          <ul style={{ margin: 0, paddingLeft: '18px', color: '#334155', fontSize: '12.5px' }}>
            <li>Our fleet riders make up to 3 official delivery attempts before marking a shipment as undelivered.</li>
            <li>If a recipient refuses or is unreachable, the shipment is scheduled for Return to Origin (RTO) back to the merchant's pickup location.</li>
            <li>Standard RTO charges apply to return consignments as defined in your merchant category contract.</li>
          </ul>
        </div>

        {/* Section 4 */}
        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 6px', fontSize: '13.5px', fontWeight: 700, color: '#dc2626' }}>
            4. Prohibited & Hazardous Goods
          </h4>
          <ul style={{ margin: 0, paddingLeft: '18px', color: '#334155', fontSize: '12.5px' }}>
            <li>Dangerous goods including firearms, explosives, hazardous chemicals, narcotics, contraband, or unregistered flammable liquids are strictly forbidden.</li>
            <li>Vendors are entirely liable for any legal ramifications arising from booking contraband or illegal merchandise.</li>
          </ul>
        </div>

        {/* Section 5 */}
        <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <h4 style={{ margin: '0 0 6px', fontSize: '13.5px', fontWeight: 700, color: '#dc2626' }}>
            5. Claims, Liability & Dispute Resolution
          </h4>
          <ul style={{ margin: 0, paddingLeft: '18px', color: '#334155', fontSize: '12.5px' }}>
            <li>Any claim for lost or damaged parcels must be submitted via the Support Ticket portal within 7 business days of booking.</li>
            <li>Compensation for verified lost consignments is governed by the declared parcel invoice value and transit insurance policy terms.</li>
          </ul>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
        <button
          type="button"
          onClick={onClose}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: '#dc2626',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          Close & Accept
        </button>
      </div>
    </div>
  );
}
