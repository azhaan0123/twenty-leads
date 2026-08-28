import React, { useState, useRef, useEffect } from 'react';
import { Palette, Check } from 'lucide-react';

export const PRESET_THEMES = [
  { name: 'Smartypants Berry', hex: '#e61952' },
  { name: 'Navy Slate', hex: '#223e65' },
  { name: 'Royal Indigo', hex: '#4f46e5' },
  { name: 'Emerald Clinic', hex: '#059669' },
  { name: 'Ocean Cyan', hex: '#0891b2' },
  { name: 'Amber Glow', hex: '#ea580c' },
  { name: 'Deep Violet', hex: '#7c3aed' },
];

interface ThemeColorPickerProps {
  currentHex: string;
  onSelectColor: (hex: string) => void;
}

export const ThemeColorPicker: React.FC<ThemeColorPickerProps> = ({ currentHex, onSelectColor }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [customInput, setCustomInput] = useState(currentHex);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    let hex = customInput.trim();
    if (!hex.startsWith('#')) hex = '#' + hex;
    if (/^#[0-9A-F]{6}$/i.test(hex)) {
      onSelectColor(hex);
      setIsOpen(false);
    }
  };

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button
        className="btn btn-secondary btn-icon"
        onClick={() => setIsOpen(!isOpen)}
        title="Customize Practice Brand Color"
        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
      >
        <span
          style={{
            width: '14px',
            height: '14px',
            borderRadius: '50%',
            backgroundColor: currentHex,
            border: '1px solid rgba(0,0,0,0.1)',
          }}
        />
        <Palette size={15} color="var(--text-secondary)" />
      </button>

      {isOpen && (
        <div
          className="glass-card animate-fade-in"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: '240px',
            padding: '14px',
            zIndex: 100,
            boxShadow: 'var(--shadow-lg)',
            borderRadius: 'var(--radius-lg)',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '10px' }}>
            Practice Brand Theme
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '14px' }}>
            {PRESET_THEMES.map((theme) => {
              const isSelected = currentHex.toLowerCase() === theme.hex.toLowerCase();
              return (
                <button
                  key={theme.hex}
                  onClick={() => {
                    onSelectColor(theme.hex);
                    setCustomInput(theme.hex);
                    setIsOpen(false);
                  }}
                  title={theme.name}
                  style={{
                    width: '100%',
                    height: '32px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: theme.hex,
                    border: isSelected ? '2px solid #ffffff' : '1px solid rgba(0,0,0,0.1)',
                    boxShadow: isSelected ? '0 0 0 2px var(--text-primary)' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'transform 100ms ease',
                  }}
                >
                  {isSelected && <Check size={14} color="#ffffff" strokeWidth={3} />}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleApplyCustom} style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Custom Hex Code:
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                className="input-field"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="#e61952"
                style={{ padding: '5px 8px', fontSize: '12px' }}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Apply
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
