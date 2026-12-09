import { PackageCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  light?: boolean;
  compact?: boolean;
}

const Logo = ({ to = '/login', light = false, compact = false }: LogoProps) => (
  <Link to={to} className="group inline-flex items-center gap-2.5" aria-label="ErrandHub home">
    <span className={`grid h-10 w-10 place-items-center rounded-2xl shadow-sm transition-transform group-hover:-rotate-3 ${light ? 'bg-white text-primary-700' : 'bg-primary-700 text-white'}`}>
      <PackageCheck className="h-5 w-5" strokeWidth={2.4} />
    </span>
    {!compact && (
      <span className={`text-[1.35rem] font-extrabold tracking-[-0.045em] ${light ? 'text-white' : 'text-primary-950'}`}>
        errand<span className={light ? 'text-mint-200' : 'text-primary-600'}>hub</span>
      </span>
    )}
  </Link>
);

export default Logo;
