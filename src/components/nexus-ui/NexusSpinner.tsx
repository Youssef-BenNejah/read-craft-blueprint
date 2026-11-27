import React from 'react';
import { Loader2 } from 'lucide-react';

type Props = {
  label?: string;
  size?: number;
  className?: string;
  fullHeight?: boolean;
};

const NexusSpinner: React.FC<Props> = ({
  label = 'Loading',
  size = 28,
  className = '',
  fullHeight = true,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`flex flex-col items-center justify-center gap-3 ${
      fullHeight ? 'min-h-[60vh]' : 'py-10'
    } ${className}`}
  >
    <Loader2 size={size} className="animate-spin text-primary" />
    <p className="font-mono text-xs uppercase tracking-[0.2em] text-txt-muted">{label}</p>
  </div>
);

export default NexusSpinner;
