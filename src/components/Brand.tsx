import logo from '@/assets/logo.svg';
import { cn } from '@/lib/utils';

interface BrandProps {
  className?: string;
  /** Show the logo alone on small screens, where the header has little room. */
  compact?: boolean;
}

/** Logo of Orakel Trading Academy, followed by the name of this app: its journal. */
const Brand = ({ className, compact }: BrandProps) => (
  <span className={cn('flex items-center gap-3 min-w-0', className)}>
    <img src={logo} alt="Orakel Trading Academy" width={259} height={71} className="h-8 sm:h-9 w-auto min-w-0 object-contain object-left" />
    <span className={cn('border-l border-border pl-3 text-lg font-semibold', compact && 'sr-only md:not-sr-only md:border-l md:pl-3')}>
      Journal
    </span>
  </span>
);

export default Brand;
