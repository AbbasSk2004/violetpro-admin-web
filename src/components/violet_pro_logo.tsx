interface VioletProLogoProps {
  /** Height of the logo mark in px. */
  size?: number;
  /** Text wordmark beside the mark ("Violet" navy + "Pro" blue). */
  showWordmark?: boolean;
  /** Official tagline underneath ("Designed To Last"). */
  showTagline?: boolean;
  /** Light renders for dark surfaces (white "Violet" + gold "Pro"). */
  variant?: 'dark' | 'light';
  className?: string;
}

/**
 * Official VioletPro brand lockup: the legacy cube/grid logo mark,
 * "Violet" in deep navy + "Pro" in brand blue, and the
 * "Designed To Last" tagline.
 */
export function VioletProLogo({
  size = 34,
  showWordmark = false,
  showTagline = false,
  variant = 'dark',
  className,
}: VioletProLogoProps) {
  const violetColor = variant === 'light' ? '#FFFFFF' : '#1B1E3B';
  const proColor = variant === 'light' ? '#F5C832' : '#2B429A';

  return (
    <span
      className={className}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}
    >
      <img
        src="/assets/legacy/logo.png"
        alt="VioletPro logo"
        style={{ height: size, width: 'auto', display: 'block' }}
        draggable={false}
      />
      {(showWordmark || showTagline) && (
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
          {showWordmark && (
            <span style={{ fontWeight: 800, fontSize: size * 0.52, letterSpacing: 0.3 }}>
              <span style={{ color: violetColor }}>Violet</span>
              <span style={{ color: proColor }}>Pro</span>
            </span>
          )}
          {showTagline && (
            <span
              style={{
                color: variant === 'light' ? '#94A3B8' : '#64748B',
                fontSize: Math.max(9, size * 0.26),
                letterSpacing: 1.5,
                textTransform: 'uppercase',
                marginTop: 3,
              }}
            >
              Designed To Last
            </span>
          )}
        </span>
      )}
    </span>
  );
}
