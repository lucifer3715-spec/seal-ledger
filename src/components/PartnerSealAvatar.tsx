import type { AvatarVariant } from '../types';

export const AVATAR_VARIANTS: Array<{ id: AvatarVariant; label: string }> = [
  { id: 'butler', label: '豹管家' },
  { id: 'beret', label: '贝雷豹' },
  { id: 'glasses', label: '学霸豹' },
  { id: 'scarf', label: '围巾豹' },
];

export function PartnerSealAvatar({
  variant = 'butler',
  accentColor = '#007AFF',
  size = 36,
  className = '',
}: {
  variant?: AvatarVariant;
  accentColor?: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden shadow-xs border border-black/[0.06] dark:border-white/[0.12] ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: `${accentColor}1E`,
      }}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        {/* Round mochi seal head */}
        <circle cx="32" cy="36" r="21" fill="#FAF6F0" stroke="#E0D6C9" strokeWidth="1.5" />

        {/* Variant hats/accessories */}
        {variant === 'butler' && (
          <>
            <path d="M16 23 C14 14, 24 10, 32 12 C39 9, 50 13, 49 22 C49 25, 44 26, 39 25 C31 24, 21 25, 16 23 Z" fill="#5D626B" />
            <path d="M18 22 C26 19, 39 19, 47 22" fill="none" stroke="#3F444C" strokeWidth="1.5" strokeLinecap="round" />
          </>
        )}

        {variant === 'beret' && (
          <>
            <path d="M17 22 C16 14, 27 11, 37 13 C45 14, 48 18, 45 23 C36 21, 25 22, 17 22 Z" fill={accentColor} />
            <circle cx="33" cy="11" r="2.2" fill={accentColor} />
          </>
        )}

        {variant === 'scarf' && (
          <path
            d="M14 48 C22 53, 42 53, 50 48 L48 56 C40 59, 24 59, 16 56 Z"
            fill={accentColor}
            opacity="0.92"
          />
        )}

        {/* Grey omega muzzle */}
        <path
          d="M23 39 C23 34, 28 32.5, 32 33.8 C36 32.5, 41 34, 41 39 C41 43, 37 44.5, 33.5 43 C32 42.3, 32 42.3, 30.5 43 C27 44.5, 23 43, 23 39 Z"
          fill="#8A919E"
        />
        <ellipse cx="32" cy="34.5" rx="2.6" ry="1.6" fill="#3D424A" />

        {/* Cheeks */}
        <circle cx="20" cy="39" r="3.2" fill="#FF9AA2" opacity="0.45" />
        <circle cx="44" cy="39" r="3.2" fill="#FF9AA2" opacity="0.45" />

        {/* Eyes */}
        {variant === 'butler' ? (
          <>
            <path d="M21 31 L26 31.5" stroke="#22252A" strokeWidth="2" strokeLinecap="round" />
            <path d="M38 31.5 L43 31" stroke="#22252A" strokeWidth="2" strokeLinecap="round" />
            <circle cx="40.5" cy="31.5" r="5" fill="none" stroke="#1D1D1F" strokeWidth="1.9" />
          </>
        ) : variant === 'glasses' ? (
          <>
            <circle cx="24" cy="31.5" r="4.6" fill="#FFFFFF" fillOpacity="0.35" stroke="#1D1D1F" strokeWidth="1.8" />
            <circle cx="40" cy="31.5" r="4.6" fill="#FFFFFF" fillOpacity="0.35" stroke="#1D1D1F" strokeWidth="1.8" />
            <path d="M28.6 31.5 L35.4 31.5" stroke="#1D1D1F" strokeWidth="1.6" />
            <circle cx="24" cy="31.5" r="1.4" fill="#1D1D1F" />
            <circle cx="40" cy="31.5" r="1.4" fill="#1D1D1F" />
          </>
        ) : (
          <>
            <circle cx="23.5" cy="31.5" r="2" fill="#22252A" />
            <circle cx="40.5" cy="31.5" r="2" fill="#22252A" />
            <circle cx="24.2" cy="30.8" r="0.7" fill="#FFFFFF" />
            <circle cx="41.2" cy="30.8" r="0.7" fill="#FFFFFF" />
          </>
        )}
      </svg>
    </div>
  );
}
