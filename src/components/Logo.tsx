import { Link } from 'react-router-dom';

type LogoProps = {
  size?: number;
  wordmark?: boolean;
  light?: boolean;
  to?: string | null;
  className?: string;
};

export function Logo({ size = 40, wordmark = true, light = false, to = '/', className = '' }: LogoProps) {
  const emblem = (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-white ${light ? 'ring-1 ring-white/30' : ''}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/brand/rence-logo.jpg"
        alt="Rence Homes Limited emblem"
        width={size}
        height={size}
        className="h-full w-full rounded-full object-cover"
        loading="eager"
      />
    </span>
  );

  const words = wordmark ? (
    <span className="ml-2.5 flex flex-col leading-none">
      <span
        className={`font-display font-extrabold tracking-wide ${light ? 'text-white' : 'text-navy'}`}
        style={{ fontSize: size * 0.4 }}
      >
        RENCE HOMES
      </span>
      <span
        className={`mt-0.5 font-sans ${light ? 'text-white/70' : 'text-ink-muted'}`}
        style={{ fontSize: Math.max(9, size * 0.25) }}
      >
        Real Estate Redefined
      </span>
    </span>
  ) : null;

  const content = (
    <>
      {emblem}
      {words}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={`inline-flex items-center ${className}`} aria-label="Rence Homes home">
        {content}
      </Link>
    );
  }
  return <span className={`inline-flex items-center ${className}`}>{content}</span>;
}
