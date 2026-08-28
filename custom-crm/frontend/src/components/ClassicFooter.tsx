import React from 'react';

export const ClassicFooter: React.FC = () => {
  return (
    <footer
      style={{
        backgroundColor: 'var(--hc-surface-recessed)',
        borderTop: '1px solid var(--hc-border)',
        padding: '14px 36px',
        marginTop: 'auto',
      }}
    >
      <div
        style={{
          maxWidth: '1600px',
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          fontSize: '11px',
          color: 'var(--hc-text-muted)',
        }}
      >
        {/* Left: SOC 2 & HIPAA Compliance Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              borderRadius: 'var(--hc-radius)',
              border: '1px solid var(--hc-border)',
              backgroundColor: '#ffffff',
              fontWeight: 700,
              fontSize: '10px',
              color: 'var(--hc-text-heading)',
              letterSpacing: '0.04em',
              boxShadow: 'var(--hc-shadow-2xs)',
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#007bff' }} />
            AICPA SOC 2
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              borderRadius: 'var(--hc-radius)',
              border: '1px solid var(--hc-border)',
              backgroundColor: '#ffffff',
              fontWeight: 700,
              fontSize: '10px',
              color: 'var(--hc-text-heading)',
              letterSpacing: '0.04em',
              boxShadow: 'var(--hc-shadow-2xs)',
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#28a745' }} />
            HIPAA COMPLIANT
          </div>
        </div>

        {/* Center: Copyright & Legal */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', color: 'var(--hc-text-muted)' }}>
          <span>&copy; {new Date().getFullYear()} Healthcompiler, Inc.</span>
          <span style={{ cursor: 'pointer' }}>Privacy Policy</span>
          <span style={{ cursor: 'pointer' }}>Terms of Service</span>
          <a
            href="https://intercom.help/health-compiler-inc/en"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--hc-text-muted)', textDecoration: 'none' }}
          >
            Help
          </a>
        </div>

        {/* Right: Powered by HealthCompiler */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
          <span>Powered by</span>
          <span style={{ color: 'var(--hc-brand)', fontWeight: 800, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: '2px' }}>
            <span>&lt;~&gt;</span> HealthCompiler
          </span>
        </div>
      </div>
    </footer>
  );
};
