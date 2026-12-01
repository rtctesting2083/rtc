import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, X, ChevronDown, Check, Building2 } from 'lucide-react';

// Helper to normalize branch and district strings for robust matching
const cleanBranchStr = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[\(\)\[\],.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Universal Searchable Branch Filter / Combobox
 * Provides an interactive, real-time searchable branch dropdown for filters,
 * modals, reports, order forms, and settings across the entire RTC system.
 */
export function SearchableBranchFilter({
  value,
  onChange,
  branches = [],
  placeholder = 'Select Branch...',
  showAllOption = true,
  allLabel = 'All Branches',
  allValue = 'all',
  valueKey = null, // 'id' | 'name' | null (auto-detect based on current value)
  extraOptions = [], // e.g. [{ id: 'hq', name: 'Head Office (HQ)' }]
  disabled = false,
  required = false,
  height = '34px',
  style = {},
  inputStyle = {},
  dropdownWidth = null,
  minDropdownWidth = '280px',
  maxDropdownHeight = '240px',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  // Combine extraOptions (e.g. HQ) and branches list
  const combinedBranches = useMemo(() => {
    const list = [...(extraOptions || []), ...(branches || [])];
    // Deduplicate by id if needed
    const seen = new Set();
    return list.filter((b) => {
      if (!b) return false;
      const key = String(b.id || b.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [branches, extraOptions]);

  // Determine whether value is matching by ID or Name (default to ID when empty/unset)
  const isMatchingById = useMemo(() => {
    if (valueKey === 'id') return true;
    if (valueKey === 'name') return false;
    // Default to ID mode when value is empty, null, undefined, or 'all'
    if (value === undefined || value === null || value === '' || value === 'all' || value === allValue) return true;
    if (typeof value === 'number') return true;
    if (/^\d+$/.test(String(value))) return true;
    return combinedBranches.some((b) => String(b.id) === String(value));
  }, [value, valueKey, allValue, combinedBranches]);

  // Find currently selected branch object
  const selectedBranch = useMemo(() => {
    if (value === undefined || value === null || value === '' || value === allValue || value === 'all') {
      return null;
    }
    const targetStr = String(value).toLowerCase().trim();
    const targetClean = cleanBranchStr(value);

    // 1. Direct ID match
    const byId = combinedBranches.find((b) => String(b.id) === String(value));
    if (byId) return byId;

    // 2. Exact or fuzzy name match
    return combinedBranches.find(
      (b) =>
        b.name?.toLowerCase().trim() === targetStr ||
        cleanBranchStr(b.name) === targetClean ||
        (targetClean.length > 3 && (cleanBranchStr(b.name).includes(targetClean) || targetClean.includes(cleanBranchStr(b.name))))
    );
  }, [combinedBranches, value, allValue]);

  // Synchronize input text with selected branch
  useEffect(() => {
    if (!isOpen) {
      if (selectedBranch) {
        setQuery(selectedBranch.name);
      } else if (value && value !== 'all' && value !== allValue && value !== '') {
        setQuery(String(value));
      } else {
        setQuery('');
      }
    }
  }, [selectedBranch, value, allValue, isOpen]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter branches by branch name, district, province, municipality, code
  const filteredBranches = useMemo(() => {
    if (!query.trim() || (selectedBranch && query.trim() === selectedBranch.name?.trim())) {
      return combinedBranches;
    }
    const q = cleanBranchStr(query);
    return combinedBranches.filter((b) => {
      const name = cleanBranchStr(b.name);
      const district = cleanBranchStr(b.district || b.address?.district);
      const province = cleanBranchStr(b.province || b.address?.province);
      const municipality = cleanBranchStr(b.municipality || b.address?.municipality);
      const code = cleanBranchStr(b.code || b.branch_code);
      return (
        name.includes(q) ||
        district.includes(q) ||
        province.includes(q) ||
        municipality.includes(q) ||
        code.includes(q) ||
        q.includes(name) ||
        (district && q.includes(district))
      );
    });
  }, [combinedBranches, query, selectedBranch]);

  const handleSelect = (branch) => {
    if (!branch || branch === 'all' || branch === allValue) {
      const emptyVal = allValue !== undefined ? allValue : 'all';
      if (onChange) onChange(emptyVal, null);
      setQuery('');
    } else {
      const targetVal = valueKey === 'name'
        ? branch.name
        : (isMatchingById && branch.id !== undefined ? branch.id : branch.name);
      if (onChange) onChange(targetVal, branch);
      setQuery(branch.name);
    }
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    const emptyVal = allValue !== undefined ? allValue : (showAllOption ? 'all' : '');
    if (onChange) onChange(emptyVal, null);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  return (
    <div
      ref={wrapperRef}
      style={{
        position: 'relative',
        width: '100%',
        boxSizing: 'border-box',
        ...style,
      }}
    >
      <div
        onClick={() => {
          if (!disabled) {
            setIsOpen(true);
            inputRef.current?.focus();
          }
        }}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.7 : 1,
        }}
      >
        <Search
          size={13}
          style={{
            position: 'absolute',
            left: '9px',
            color: '#94a3b8',
            pointerEvents: 'none',
          }}
        />
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          required={required && !selectedBranch}
          value={query}
          placeholder={placeholder}
          onClick={(e) => {
            e.stopPropagation();
            if (!disabled) setIsOpen(true);
          }}
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true);
              if (selectedBranch && query === selectedBranch.name) {
                inputRef.current?.select();
              }
            }
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (!isOpen) setIsOpen(true);
            if (!val.trim()) {
              if (onChange) {
                onChange(showAllOption ? (allValue || 'all') : '', null);
              }
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              if (filteredBranches.length > 0) {
                handleSelect(filteredBranches[0]);
              } else if (query.trim()) {
                handleSelect({ id: query.trim(), name: query.trim() });
              }
              setIsOpen(false);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (!isOpen) setIsOpen(true);
            }
          }}
          style={{
            width: '100%',
            height,
            background: disabled ? '#f8fafc' : '#ffffff',
            border: isOpen ? '1px solid var(--theme-color, #dc2626)' : '1px solid #cbd5e1',
            borderRadius: '6px',
            paddingLeft: '28px',
            paddingRight: (selectedBranch || query) ? '44px' : '26px',
            fontSize: '12px',
            fontWeight: selectedBranch && query === selectedBranch.name ? 600 : 400,
            color: '#1e293b',
            outline: 'none',
            boxSizing: 'border-box',
            boxShadow: isOpen ? '0 0 0 2px rgba(220, 38, 38, 0.12)' : 'none',
            transition: 'all 0.15s ease',
            textOverflow: 'ellipsis',
            ...inputStyle,
          }}
        />

        {/* Clear and Dropdown Arrow actions */}
        <div
          style={{
            position: 'absolute',
            right: '7px',
            display: 'flex',
            alignItems: 'center',
            gap: '2px',
          }}
        >
          {(selectedBranch || query) && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              title="Clear selection"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: '#94a3b8',
                padding: '2px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '50%',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = '#dc2626')}
              onMouseLeave={(e) => (e.currentTarget.style.color = '#94a3b8')}
            >
              <X size={13} />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled) {
                setIsOpen((prev) => !prev);
                inputRef.current?.focus();
              }
            }}
            style={{
              background: 'none',
              border: 'none',
              cursor: disabled ? 'not-allowed' : 'pointer',
              color: '#64748b',
              padding: '2px',
              fontSize: '10px',
              display: 'inline-flex',
              alignItems: 'center',
              transform: isOpen ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.15s ease',
            }}
          >
            ▼
          </button>
        </div>
      </div>

      {/* Dropdown Options List */}
      {isOpen && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            minWidth: dropdownWidth || minDropdownWidth,
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            zIndex: 99999,
            overflow: 'hidden',
          }}
        >
          {query.trim() && (
            <div
              style={{
                padding: '6px 12px',
                background: '#f8fafc',
                borderBottom: '1px solid #f1f5f9',
                fontSize: '11px',
                color: '#64748b',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>{filteredBranches.length} branch{filteredBranches.length === 1 ? '' : 'es'} found</span>
              <span style={{ color: 'var(--theme-color, #dc2626)', fontWeight: 600 }}>Filtering: "{query}"</span>
            </div>
          )}

          <div
            style={{
              maxHeight: maxDropdownHeight,
              overflowY: 'auto',
              padding: '4px 0',
            }}
          >
            {/* All Branches option (if enabled) */}
            {showAllOption && (
              <div
                onClick={() => handleSelect('all')}
                style={{
                  padding: '7px 12px',
                  fontSize: '12px',
                  cursor: 'pointer',
                  background: !selectedBranch ? '#f1f5f9' : 'transparent',
                  fontWeight: !selectedBranch ? 600 : 400,
                  color: !selectedBranch ? 'var(--theme-color, #dc2626)' : '#475569',
                  borderBottom: '1px dashed #f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
                onMouseEnter={(e) => {
                  if (selectedBranch) e.currentTarget.style.background = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (selectedBranch) e.currentTarget.style.background = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Building2 size={13} style={{ color: '#94a3b8' }} />
                  <span>{allLabel}</span>
                </div>
                {!selectedBranch && <Check size={13} style={{ color: 'var(--theme-color, #dc2626)' }} />}
              </div>
            )}

            {filteredBranches.length > 0 ? (
              filteredBranches.map((b) => {
                const isSelected = selectedBranch && String(selectedBranch.id) === String(b.id);
                const dist = b.district || b.address?.district || '';
                const prov = b.province || b.address?.province || '';
                const code = b.code || b.branch_code || '';
                return (
                  <div
                    key={b.id || b.name}
                    onClick={() => handleSelect(b)}
                    style={{
                      padding: '7px 12px',
                      fontSize: '12px',
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(220, 38, 38, 0.08)' : 'transparent',
                      color: isSelected ? 'var(--theme-color, #dc2626)' : '#1e293b',
                      fontWeight: isSelected ? 600 : 500,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'background 0.1s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected) e.currentTarget.style.background = '#f8fafc';
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected) e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>{b.name}</span>
                        {code && (
                          <span style={{ fontSize: '10px', background: '#f1f5f9', color: '#64748b', padding: '1px 5px', borderRadius: '4px', fontFamily: 'monospace' }}>
                            {code}
                          </span>
                        )}
                      </div>
                      {(dist || prov) && (
                        <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '2px' }}>
                          📍 {dist ? `${dist}, ` : ''}{prov || 'Nepal'}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check size={13} style={{ color: 'var(--theme-color, #dc2626)' }} />}
                  </div>
                );
              })
            ) : (
              <div
                style={{
                  padding: '12px',
                  fontSize: '12px',
                  color: '#94a3b8',
                  textAlign: 'center',
                }}
              >
                No branches found matching "{query}"
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
