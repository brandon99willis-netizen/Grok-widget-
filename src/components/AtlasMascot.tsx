import React, {useState} from 'react';

interface AtlasMascotProps {
  alt?: string;
  className?: string;
  interactive?: boolean;
  onTap?: () => void;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<AtlasMascotProps['size']>, string> = {
  xs: 'h-9 w-9',
  sm: 'h-12 w-12',
  md: 'h-24 w-24',
  lg: 'h-44 w-44',
};

export const AtlasMascot: React.FC<AtlasMascotProps> = ({
  alt = 'Atlas mascot',
  className = '',
  interactive = true,
  onTap,
  size = 'lg',
}) => {
  const [hopping, setHopping] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleClick = () => {
    if (interactive) {
      setHopping(false);
      window.requestAnimationFrame(() => setHopping(true));
    }
    onTap?.();
  };

  if (imgError) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} ${hopping ? 'atlas-hop' : 'atlas-breathe'} flex items-center justify-center ${className}`}
        aria-label={alt}
        onAnimationEnd={() => setHopping(false)}
      >
        <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
          <path
            d="M44 16 C64 12, 102 42, 108 72 C112 96, 84 110, 50 108 C16 106, 6 88, 12 62 C18 36, 26 20, 44 16 Z"
            fill="#ff2e43"
          />
          <ellipse cx="47" cy="36" rx="8" ry="6.5" fill="#f3f1ec" transform="rotate(-12 47 36)" />
          <ellipse cx="70" cy="33" rx="7.5" ry="5" fill="#f3f1ec" transform="rotate(24 70 33)" />
        </svg>
      </div>
    );
  }

  const content = (
    <img
      src="/atlas-mascot.png"
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      onAnimationEnd={() => setHopping(false)}
      draggable={false}
      className={`${SIZE_CLASSES[size]} select-none object-contain ${
        hopping ? 'atlas-hop' : 'atlas-breathe'
      } ${className}`}
    />
  );

  if (!onTap && !interactive) {
    return content;
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={onTap ? `Open chat with ${alt}` : `Poke ${alt}`}
      className="group inline-flex items-center justify-center rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3f1ec]"
    >
      {content}
    </button>
  );
};
