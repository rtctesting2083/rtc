import React, { useState, useMemo } from 'react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { addressSummary } from '../../utils/helpers';
import { SearchableBranchFilter } from '../common/SearchableBranchFilter';

export function ForwardShipmentModal({ shipmentIds = [], currentBranchId = null, onDone = null }) {
  const { branches, shipments, forwardToBranch, bulkForwardToBranch, findBranch } = useCompany();
  const { closeModal } = useModal();

  const destinationOptions = useMemo(
    () =>
      (branches || []).filter(
        (b) => b && Number(b.id) !== Number(currentBranchId) && b.status !== 'inactive' && b.status !== 'disabled'
      ),
    [branches, currentBranchId]
  );

  // Inspect the first selected shipment so we can display and preserve its true Final Destination
  const primaryShipment = useMemo(() => {
    if (!shipmentIds.length) return null;
    return (shipments || []).find((s) => Number(s.id) === Number(shipmentIds[0])) || null;
  }, [shipments, shipmentIds]);

  const finalDestBranch = primaryShipment?.destination_branch_id
    ? findBranch(primaryShipment.destination_branch_id)
    : null;

  // Pre-select the shipment's final destination branch if available in options; operator can also choose any transit hub
  const defaultNextId = useMemo(() => {
    if (
      primaryShipment?.destination_branch_id &&
      destinationOptions.some((b) => Number(b.id) === Number(primaryShipment.destination_branch_id))
    ) {
      return Number(primaryShipment.destination_branch_id);
    }
    return destinationOptions[0]?.id || '';
  }, [primaryShipment?.destination_branch_id, destinationOptions]);

  const [destBranchId, setDestBranchId] = useState(defaultNextId);
  const [error, setError] = useState('');

  const selectedNext = destBranchId ? findBranch(destBranchId) : null;
  const isRoutingViaTransit =
    finalDestBranch &&
    selectedNext &&
    Number(selectedNext.id) !== Number(finalDestBranch.id);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!destBranchId) {
      setError('Please choose a branch to forward this shipment to.');
      return;
    }

    if (shipmentIds.length === 1) {
      forwardToBranch(shipmentIds[0], destBranchId);
    } else if (shipmentIds.length > 1) {
      bulkForwardToBranch(shipmentIds, destBranchId);
    }

    closeModal();
    if (onDone) onDone();
  };

  if (destinationOptions.length === 0) {
    return (
      <div>
        <p className="form-error">No other branches available to forward to. Set up additional branches first.</p>
        <button type="button" className="btn-secondary" onClick={closeModal}>
          Close
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <p style={{ margin: '0 0 12px', fontSize: '13px' }}>
        Forwarding <b>{shipmentIds.length}</b> shipment{shipmentIds.length > 1 ? 's' : ''} to next branch (transit hub or final destination):
      </p>

      {finalDestBranch && (
        <div
          style={{
            marginBottom: '12px',
            padding: '9px 12px',
            borderRadius: '8px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            fontSize: '12px',
            color: '#1e3a8a',
            lineHeight: 1.45,
          }}
        >
          <div>
            <strong>Final Destination Branch:</strong> {finalDestBranch.name}
          </div>
          <div style={{ fontSize: '11px', color: '#3b82f6', marginTop: '2px' }}>
            Routing via a transit hub only updates the current hub &amp; tracking status — the final destination on the order and printed label will stay unchanged.
          </div>
        </div>
      )}

      <div style={{ marginBottom: '12px' }}>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
          Next Hop Branch (Transit Hub or Destination) *
        </label>
        <SearchableBranchFilter
          value={destBranchId}
          onChange={(val) => setDestBranchId(val)}
          branches={destinationOptions}
          showAllOption={false}
          placeholder="Search transit or destination branch..."
          height="36px"
          required
        />
      </div>

      {isRoutingViaTransit && (
        <div
          style={{
            marginTop: '8px',
            padding: '8px 11px',
            borderRadius: '8px',
            background: '#fef3c7',
            border: '1px solid #fde68a',
            fontSize: '11.5px',
            color: '#92400e',
          }}
        >
          <strong>Transit Route:</strong> Parcel will be routed through <b>{selectedNext.name}</b> toward final destination <b>{finalDestBranch.name}</b>.
        </div>
      )}

      {selectedNext && (
        <div className="coverage-areas-box" style={{ marginTop: '8px' }}>
          <strong>{selectedNext.name} Coverage:</strong>{' '}
          {selectedNext.address ? addressSummary(selectedNext.address) : selectedNext.district || 'Local branch area.'}
        </div>
      )}

      {error && <p className="form-error">{error}</p>}

      <div className="row-actions" style={{ marginTop: '14px' }}>
        <button type="submit" className="btn-primary">
          {isRoutingViaTransit ? 'Route via Transit Hub' : 'Forward Shipment'}
        </button>
        <button type="button" className="btn-secondary" onClick={closeModal}>
          Cancel
        </button>
      </div>
    </form>
  );
}
