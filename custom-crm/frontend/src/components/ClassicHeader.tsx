import React from 'react';
import smartypantsLogo from '../assets/smartypants.png';

interface ClassicHeaderProps {
  onLogoClick?: () => void;
}

export const ClassicHeader: React.FC<ClassicHeaderProps> = ({ onLogoClick }) => {
  return (
    <header
      style={{
        backgroundColor: '#ffffff',
        borderBottom: '1px solid var(--hc-border)',
        padding: '0 36px',
        height: '52px',
        display: 'flex',
        alignItems: 'center',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        boxShadow: 'var(--hc-shadow-2xs)',
      }}
    >
      {/* Brand Logo Only */}
      <div
        onClick={onLogoClick}
        style={{
          cursor: onLogoClick ? 'pointer' : 'default',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          userSelect: 'none',
        }}
      >
        <img
          src={smartypantsLogo}
          alt="Smartypants Medicine"
          style={{ width: '28px', height: '28px', objectFit: 'contain' }}
          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
          <span
            style={{
              color: 'var(--hc-brand)',
              fontWeight: 800,
              fontSize: '17px',
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
              letterSpacing: '-0.02em',
            }}
          >
            SMARTYPANTS DPC
          </span>
          <span style={{ fontSize: '10px', color: 'var(--hc-text-muted)', fontWeight: 500, letterSpacing: '0.04em' }}>
            Action Centre Classic
          </span>
        </div>
      </div>
    </header>
  );
};
