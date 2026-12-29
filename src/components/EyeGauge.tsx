import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface EyeGaugeProps {
  /** From 0 to 100, or null when there is nothing to measure yet. */
  value: number | null;
  /** What is measured, read by screen readers. */
  label: string;
  children?: ReactNode;
  className?: string;
}

const RADIUS = 47;
const LENGTH = 2 * Math.PI * RADIUS;

/** The eye of the Orakel logo, whose iris fills up with a score. */
const EyeGauge = ({ value, label, children, className }: EyeGaugeProps) => {
  const gradient = useId();
  const share = Math.max(0, Math.min(100, value ?? 0)) / 100;
  return (
    <div className={cn('relative', className)}>
      <svg viewBox="0 0 280 172" role="img" aria-label={value === null ? `${label} : pas encore de mesure` : `${label} : ${Math.round(value)} %`} className="block h-auto w-full">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="hsl(var(--gold-light))" />
            <stop offset="1" stopColor="hsl(var(--gold-dark))" />
          </linearGradient>
        </defs>
        {/* Rays of the logo, above and below */}
        <g fill={`url(#${gradient})`} opacity="0.55">
          <path d="M140 0 154 22Q140 19 126 22Z M100 9 119 27Q109 30 101 35Z M180 9 161 27Q171 30 179 35Z" />
          <path d="M140 172 154 150Q140 153 126 150Z M100 163 119 145Q109 142 101 137Z M180 163 161 145Q171 142 179 137Z" />
        </g>
        <path d="M8 86C52 42 94 28 140 28S228 42 272 86C228 130 186 144 140 144S52 130 8 86Z" fill="hsl(var(--background) / 0.55)" stroke={`url(#${gradient})`} strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx="140" cy="86" r={RADIUS} fill="none" stroke="hsl(var(--border))" strokeWidth="7" />
        {share > 0 && (
          <circle
            cx="140" cy="86" r={RADIUS} fill="none" stroke={`url(#${gradient})`} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={`${LENGTH * share} ${LENGTH}`} transform="rotate(-90 140 86)"
            className="transition-[stroke-dasharray] duration-700 ease-out"
          />
        )}
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">{children}</div>
    </div>
  );
};

export default EyeGauge;
