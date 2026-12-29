import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  subtitle?: string;
  className?: string;
}

const StatCard = ({ title, value, icon, trend, subtitle, className }: StatCardProps) => (
  <div className={cn('panel p-4 sm:p-5', className)}>
    <div className="mb-2 flex items-center justify-between gap-2">
      <span className="text-sm text-muted-foreground">{title}</span>
      <span aria-hidden="true" className="text-gold/80 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
    </div>
    <div className="flex flex-wrap items-baseline gap-x-2">
      <span className={cn('text-2xl font-bold tabular-nums', trend === 'up' && 'text-profit', trend === 'down' && 'text-loss')}>{value}</span>
      {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
    </div>
  </div>
);

export default StatCard;
