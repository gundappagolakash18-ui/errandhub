import { Loader2 } from 'lucide-react';

interface GoogleButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
}

const GoogleButton = ({ onClick, loading = false, label = 'Continue with Google' }: GoogleButtonProps) => (
  <button type="button" onClick={onClick} disabled={loading} className="btn btn-google w-full py-3">
    {loading ? (
      <Loader2 className="h-5 w-5 animate-spin" />
    ) : (
      <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.82h5.38a4.6 4.6 0 0 1-2 3.02v2.48h3.24c1.9-1.75 2.98-4.32 2.98-7.3Z" />
        <path fill="#34A853" d="M12 22c2.7 0 4.98-.9 6.63-2.43l-3.24-2.48c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.05v2.56A10 10 0 0 0 12 22Z" />
        <path fill="#FBBC05" d="M6.39 13.92A6.02 6.02 0 0 1 6.07 12c0-.67.12-1.32.31-1.92V7.52H3.05A10 10 0 0 0 2 12c0 1.61.39 3.14 1.05 4.48l3.34-2.56Z" />
        <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.51 3.83 1.5l2.87-2.87A9.63 9.63 0 0 0 12 2a10 10 0 0 0-8.95 5.52l3.34 2.56C7.18 7.71 9.39 5.95 12 5.95Z" />
      </svg>
    )}
    <span>{loading ? 'Connecting…' : label}</span>
  </button>
);

export default GoogleButton;
