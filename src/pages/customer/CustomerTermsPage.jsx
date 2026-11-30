import React from 'react';
import { Printer, FileText } from 'lucide-react';

export function CustomerTermsPage() {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={{ padding: '4px 0 30px' }}>
      {/* ── Main White Container Card (Matches Screenshot) ── */}
      <div
        className="vendor-terms-card"
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #eef2f6',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          padding: '28px 32px',
          maxWidth: '1200px',
          margin: '0 auto',
        }}
      >
        {/* Header: Title & Print Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '26px',
            flexWrap: 'wrap',
            gap: '12px',
            borderBottom: '1px solid #f1f5f9',
            paddingBottom: '16px',
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: '24px',
              fontWeight: 700,
              color: '#1e293b',
              letterSpacing: '-0.3px',
              fontFamily: 'inherit',
            }}
          >
            Terms &amp; Conditions | (शर्त बन्देजहरु)
          </h2>

          <button
            type="button"
            onClick={handlePrint}
            className="no-print"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#334155',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#f1f5f9';
              e.currentTarget.style.color = '#0f172a';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f8fafc';
              e.currentTarget.style.color = '#334155';
            }}
          >
            <Printer size={14} /> Print / Save PDF
          </button>
        </div>

        {/* ── Terms Body (Exact Bilingual Clauses Matching Screenshot) ── */}
        <div
          style={{
            fontSize: '14px',
            lineHeight: '1.75',
            color: '#334155',
            display: 'flex',
            flexDirection: 'column',
            gap: '24px',
          }}
        >
          {/* Clause 1 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              1. <span style={{ textDecoration: 'underline' }}>Nature and Scope of Work:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              The Service Provider hereby agrees to pick-up/ dispatch/ deliver and collect cash for consignor's documents/
              Parcels/ Packages to consignee in the respective address covering its area of operation.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                १. <span style={{ textDecoration: 'underline' }}>कामको प्रकृति र क्षेत्र:</span>
              </span>{' '}
              सेवा प्रदायकले सामान पठाउने व्यक्ती वा वस्तुको धनी (कन्साइनर) को कागजात / सामान / प्याकेज उठाई तथा सोको मुल्यको
              नगद प्राप्त गरी सो प्राप्त गर्ने व्यक्तीको निर्धारीत ठेगानामा उपलब्ध गराउने सहमति जनाउँछ ।
            </p>
          </div>

          {/* Clause 2 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              2. <span style={{ textDecoration: 'underline' }}>Mode of Transportation:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              According to requirements The Service Provider may utilize the service of airlines, buses, Own fleets of
              vehicle, delivery team, trucks or any other applicable means of transportation as the mode of transportation for
              document and parcel to reach the destination safely and reliably at their convenience.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                २. <span style={{ textDecoration: 'underline' }}>यातायातको तरिका:</span>
              </span>{' '}
              सेवा प्रदायकले कागजात वा पठाइएको सामान, प्याकेज आदि तोकिएको स्थानमा सुरक्षित र भरपर्दो तरिकाले हस्तान्तरण गर्न
              आवश्यकता तथा सहजता अनुसार हवाइसेवा, बस, आफ्नै सवारी साधनहरु, हस्तान्तरण गर्ने समूह, ट्रकहरु वा अन्य उपलब्ध
              यातायातका साधनहरुलाई उपयोग गर्न सक्नेछ ।
            </p>
          </div>

          {/* Clause 3 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              3. <span style={{ textDecoration: 'underline' }}>Charges &amp; Rates:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              Per unit delivery charges and rates applies as per Annexure-1. Packages up to 2 kg will be considered as one
              unit. For the parcels above 2 kgs, every kilogram will be considered as additional one unit.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ३. <span style={{ textDecoration: 'underline' }}>भाडा र दस्तुर:</span>
              </span>{' '}
              प्रत्येक एकाइको भाडा र दस्तुर अनुसूची १ मा उल्लेख भए बमोजिम प्रयोग हुनेछ । २ किलो ग्राम सम्मका प्याकेटहरुलाई एक
              इकाइ मानिनेछ । दुई किलो भन्दा वढीको पार्सलको हकमा १ किलोग्रामलाई प्रत्येक थप इकाइको रुपमा मानिने छ ।
            </p>
          </div>

          {/* Clause 4 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              4. <span style={{ textDecoration: 'underline' }}>Cash on Delivery (COD) &amp; Settlements:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              The Service Provider shall collect COD amounts in cash or approved electronic QR payment upon parcel handover,
              and transfer the collected net payout to the Consignor's verified bank account per the agreed settlement
              schedule after deducting applicable logistics and handling charges.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ४. <span style={{ textDecoration: 'underline' }}>क्यास अन डेलिभरी (COD) तथा भुक्तानी:</span>
              </span>{' '}
              सेवा प्रदायकले सामान हस्तान्तरण गर्दा प्राप्तकर्ताबाट क्यास अन डेलिभरी (COD) रकम संकलन गरी नियमानुसार लाग्ने
              ढुवानी शुल्क कटाई बाँकी रकम सम्झौता बमोजिमको भुक्तानी तालिका अनुसार कन्साइनरको बैंक खातामा दाखिला गर्नेछ ।
            </p>
          </div>

          {/* Clause 5 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              5. <span style={{ textDecoration: 'underline' }}>Packaging &amp; Merchant Responsibilities:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              The Consignor is responsible for packing items safely with adequate protective materials to withstand standard
              transit handling. Each parcel must carry a legible shipping label with recipient details and tracking barcodes.
              The Service Provider is not liable for internal breakage of fragile goods caused by inadequate merchant packing.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ५. <span style={{ textDecoration: 'underline' }}>प्याकेजिङ्ग र कन्साइनरको दायित्व:</span>
              </span>{' '}
              ढुवानीका क्रममा सामानमा कुनै क्षति नपुगोस् भनी उचित सुरक्षात्मक सामग्री सहित सुरक्षित प्याक गर्ने पूर्ण दायित्व
              कन्साइनरको रहनेछ । कमजोर वा अपर्याप्त प्याकिङका कारण हुन जाने कुनै पनि आन्तरिक टुटफुट वा क्षतिको लागि सेवा
              प्रदायक जिम्मेवार हुने छैन ।
            </p>
          </div>

          {/* Clause 6 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              6. <span style={{ textDecoration: 'underline' }}>Undelivered Shipments &amp; Return to Origin (RTO):</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              In cases where the consignee cannot be reached or refuses acceptance after official delivery attempts, the parcel
              will be returned to the Consignor as Return to Origin (RTO). Standard return logistics charges will apply as
              stipulated in the merchant service tier.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ६. <span style={{ textDecoration: 'underline' }}>वितरण नभएका सामान तथा फिर्ता (RTO):</span>
              </span>{' '}
              तोकिएको वितरण प्रयास गर्दा पनि सामान पाउने व्यक्ति सम्पर्कमा नआएमा वा सामान लिन अस्वीकार गरेमा उक्त सामान
              कन्साइनरलाई फिर्ता (RTO) हस्तान्तरण गरिनेछ र सो बापत नियमानुसारको फिर्ता ढुवानी शुल्क लाग्नेछ ।
            </p>
          </div>

          {/* Clause 7 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              7. <span style={{ textDecoration: 'underline' }}>Prohibited &amp; Hazardous Items:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              Booking of hazardous chemicals, explosives, precious metals, cash currencies, narcotics, firearms, or illegal
              substances prohibited under the prevailing laws of Nepal is strictly forbidden. The Consignor assumes full civil
              and criminal liability for any contravention.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ७. <span style={{ textDecoration: 'underline' }}>निषेधित तथा जोखिमपूर्ण वस्तुहरु:</span>
              </span>{' '}
              नेपालको प्रचलित कानूनले बन्देज लगाएका कुनै पनि लागुऔषध, विष्फोटक पदार्थ, बहुमूल्य धातु, नगद रुपैयाँ वा अन्य
              गैरकानूनी वस्तुहरु पठाउन पाइने छैन । यस्ता वस्तुहरु बुक गरेमा त्यसबाट उत्पन्न हुने सम्पूर्ण कानूनी दायित्व
              कन्साइनरको आफ्नै हुनेछ ।
            </p>
          </div>

          {/* Clause 8 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              8. <span style={{ textDecoration: 'underline' }}>Claims, Discrepancies &amp; Transit Losses:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              Any claim regarding missing parcels, short delivery, or transit losses must be lodged in writing via the support
              portal within 7 days of shipment booking. Verified claims will be processed strictly in accordance with declared
              consignment values and standard company insurance limits.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ८. <span style={{ textDecoration: 'underline' }}>दाबी तथा पारवहन क्षतिपूर्ति:</span>
              </span>{' '}
              सामान हराएको वा पारवहनमा क्षति पुगेको सम्बन्धमा कुनै दाबी भएमा सामान बुक गरेको मितिले ७ दिनभित्र आवश्यक प्रमाण
              सहित लिखित रुपमा दाबी पेश गर्नुपर्नेछ । प्रमाणित दाबीको हकमा घोषित चलान मूल्य र कम्पनीको पारवहन बीमा नीति बमोजिम
              क्षतिपूर्ति प्रक्रिया अघि बढाइनेछ ।
            </p>
          </div>

          {/* Clause 9 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              9. <span style={{ textDecoration: 'underline' }}>Confidentiality &amp; Privacy:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              Both the Service Provider and the Consignor agree to maintain the confidentiality of customer contact details,
              order histories, commercial rates, and operational information, not releasing them to any third party except
              under valid legal authority.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                ९. <span style={{ textDecoration: 'underline' }}>गोपनीयता तथा डेटा सुरक्षा:</span>
              </span>{' '}
              दुवै पक्ष ग्राहकको सम्पर्क नम्बर, ठेगाना, अर्डर विवरण तथा व्यापारिक सूचनाहरु पूर्ण रुपमा गोप्य राख्न प्रतिबद्ध
              छन् र कानूनले मागेको बाहेक कुनै पनि तेस्रो पक्षलाई उपलब्ध गराइने छैन ।
            </p>
          </div>

          {/* Clause 10 */}
          <div>
            <div style={{ fontWeight: 700, color: '#1e293b', marginBottom: '4px' }}>
              10. <span style={{ textDecoration: 'underline' }}>Governing Law &amp; Jurisdiction:</span>
            </div>
            <p style={{ margin: '0 0 10px 0', textAlign: 'justify' }}>
              This agreement and logistics operations are governed by the laws and regulations of Nepal. Any dispute arising
              hereunder shall be resolved amicably, failing which it shall be referred to the jurisdiction of competent courts
              in Kathmandu, Nepal.
            </p>
            <p style={{ margin: 0, textAlign: 'justify' }}>
              <span style={{ fontWeight: 700, color: '#1e293b' }}>
                १०. <span style={{ textDecoration: 'underline' }}>लागू हुने कानून र क्षेत्राधिकार:</span>
              </span>{' '}
              यो सम्झौता नेपालको प्रचलित कानून अनुसार संचालित हुनेछ । यस सम्बन्धमा कुनै विवाद उत्पन्न भएमा आपसी छलफलबाट समाधान
              गरिनेछ र सो नभएमा काठमाडौंस्थित सक्षम अदालतको क्षेत्राधिकार अन्तर्गत कारबाही हुनेछ ।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
