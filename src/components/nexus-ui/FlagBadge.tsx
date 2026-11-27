import React from 'react';
import { normalizeFlags } from '../../utils/flags';

const flagStyles: Record<string, string> = {
  backend: 'text-nexus-blue border-nexus-blue/30 bg-nexus-blue/10',
  mobile: 'text-nexus-purple border-nexus-purple/30 bg-nexus-purple/10',
  frontend: 'text-nexus-cyan border-nexus-cyan/30 bg-nexus-cyan/10',
  infra: 'text-nexus-orange border-nexus-orange/30 bg-nexus-orange/10',
  infrastructure: 'text-nexus-orange border-nexus-orange/30 bg-nexus-orange/10',
  design: 'text-nexus-yellow border-nexus-yellow/30 bg-nexus-yellow/10',
  qa: 'text-nexus-green border-nexus-green/30 bg-nexus-green/10',
};

const fallbackStyle = 'text-txt-secondary border-brd-medium bg-surface-secondary';

interface Props {
  flags?: string[] | null;
  className?: string;
}

const FlagChips: React.FC<Props> = ({ flags, className = '' }) => {
  const normalized = normalizeFlags(flags);
  if (normalized.length === 0) return null;

  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`} data-testid="flag-chips">
      {normalized.map(flag => (
        <span
          key={flag.toLowerCase()}
          title={`Flag: ${flag}`}
          className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[9px] font-mono font-semibold uppercase tracking-wider ${
            flagStyles[flag.toLowerCase()] || fallbackStyle
          }`}
        >
          {flag}
        </span>
      ))}
    </div>
  );
};

export default FlagChips;
