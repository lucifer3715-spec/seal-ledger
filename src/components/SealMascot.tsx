import { motion } from 'framer-motion';
import type { SealMood } from '../types';

export function getMoodMeta(mood: SealMood): {
  badge: string;
  quote: string;
  pillColor: string;
} {
  switch (mood) {
    case 'chill':
      return {
        badge: '稳健掌账中',
        quote: '预算充裕，本管家正在眯眼晒肚皮～',
        pillColor: 'bg-[#34C759]/12 text-[#248A3D] dark:text-[#30D158]',
      };
    case 'attentive':
      return {
        badge: '推镜留神中',
        quote: '推一下单片眼镜：本月花过六成啦，稍稍留意～',
        pillColor: 'bg-[#007AFF]/12 text-[#0066D6] dark:text-[#409CFF]',
      };
    case 'sweating':
      return {
        badge: '小鱼干告急',
        quote: '预算快见底了，再买要啃空气小鱼干喽！',
        pillColor: 'bg-[#FF9F0A]/15 text-[#B25E00] dark:text-[#FFB340]',
      };
    case 'overbudget':
      return {
        badge: '超支小警报',
        quote: '单片眼镜都吓歪了！本月预算超支啦～',
        pillColor: 'bg-[#FF3B30]/14 text-[#D70015] dark:text-[#FF6961]',
      };
    case 'happy':
      return {
        badge: '贴贴投喂中',
        quote: '收到小鱼干啦！今天也是认真攒幸福的一天 ✨',
        pillColor: 'bg-[#FF9F0A]/16 text-[#B25E00] dark:text-[#FFB340]',
      };
  }
}

export function SealMascot({
  mood = 'chill',
  size = 128,
  onTap,
  className = '',
}: {
  mood?: SealMood;
  size?: number;
  onTap?: () => void;
  className?: string;
}) {
  const isShocked = mood === 'overbudget';
  const isSweating = mood === 'sweating';
  const isHappy = mood === 'happy';
  const isAttentive = mood === 'attentive';

  return (
    <motion.button
      type="button"
      onClick={onTap}
      whileTap={{ scale: 0.93, y: 2 }}
      whileHover={{ scale: 1.03 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
      aria-label="点一点豹管家"
      className={`relative inline-flex items-center justify-center select-none cursor-pointer focus:outline-none ${className}`}
      style={{ width: size, height: size }}
    >
      <motion.svg
        viewBox="0 0 140 140"
        className="w-full h-full overflow-visible drop-shadow-[0_8px_18px_rgba(0,0,0,0.08)]"
        animate={
          isHappy
            ? { y: [0, -5, 0], rotate: [0, -2, 2, 0] }
            : isShocked
              ? { x: [0, -1.5, 1.5, -1, 0] }
              : { y: [0, -2.5, 0] }
        }
        transition={{
          duration: isHappy ? 1.4 : isShocked ? 1.8 : 3.4,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      >
        <defs>
          <radialGradient id="seal-body-grad" cx="46%" cy="36%" r="62%">
            <stop offset="0%" stopColor="#FFFDF9" />
            <stop offset="68%" stopColor="#F7F1E8" />
            <stop offset="100%" stopColor="#E6DCCE" />
          </radialGradient>
          <linearGradient id="seal-hat-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#777C86" />
            <stop offset="100%" stopColor="#484C54" />
          </linearGradient>
          <linearGradient id="seal-muzzle-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9DA4B0" />
            <stop offset="100%" stopColor="#6D7480" />
          </linearGradient>
          <linearGradient id="dried-fish-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFD27D" />
            <stop offset="100%" stopColor="#FF9F0A" />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="70" cy="127" rx="38" ry="6.5" fill="rgba(15, 23, 42, 0.08)" />

        {/* Left & Right stubby flippers */}
        <motion.g
          animate={
            isShocked
              ? { rotate: [-28, -36, -28], y: -12 }
              : isHappy
                ? { rotate: [-12, -4, -12] }
                : { rotate: 0, y: 0 }
          }
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '30px 92px' }}
        >
          <path
            d="M27 84 C16 90, 15 104, 24 108 C30 110, 36 102, 34 91 Z"
            fill="#F3EDE4"
            stroke="#D9CEBF"
            strokeWidth="1.4"
          />
          <path
            d="M20 103 L22 107.5 M23.5 104 L25.5 108"
            stroke="#787E87"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </motion.g>

        <motion.g
          animate={
            isShocked
              ? { rotate: [28, 36, 28], y: -12 }
              : isAttentive
                ? { rotate: [16, 12, 16], y: -16, x: -4 }
                : isHappy
                  ? { rotate: [12, 4, 12] }
                  : { rotate: 0, y: 0, x: 0 }
          }
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '110px 92px' }}
        >
          <path
            d="M113 84 C124 90, 125 104, 116 108 C110 110, 104 102, 106 91 Z"
            fill="#F3EDE4"
            stroke="#D9CEBF"
            strokeWidth="1.4"
          />
          <path
            d="M120 103 L118 107.5 M116.5 104 L114.5 108"
            stroke="#787E87"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </motion.g>

        {/* Chubby mochi seal body (matching reference plush silhouette) */}
        <path
          d="M25 94 C22 61, 39 36, 70 36 C101 36, 118 61, 115 94 C113 116, 95 126, 70 126 C45 126, 27 116, 25 94 Z"
          fill="url(#seal-body-grad)"
          stroke="#DDD2C4"
          strokeWidth="1.5"
        />

        {/* Soft belly shading */}
        <ellipse cx="70" cy="103" rx="33" ry="18" fill="#FFFDF9" opacity="0.55" />

        {/* Subtle rosy cheeks */}
        <ellipse
          cx="45"
          cy="72"
          rx="8"
          ry="4.5"
          fill="#FF8A80"
          opacity={isHappy ? 0.45 : isShocked ? 0.12 : 0.22}
        />
        <ellipse
          cx="95"
          cy="72"
          rx="8"
          ry="4.5"
          fill="#FF8A80"
          opacity={isHappy ? 0.45 : isShocked ? 0.12 : 0.22}
        />

        {/* Slouchy crumpled dark-grey knit cap */}
        <g transform={isShocked ? 'translate(0, -3) rotate(-4 70 36)' : undefined}>
          <path
            d="M35 45 C31 27, 47 16, 67 19 C81 12, 102 20, 102 39 C106 43, 101 50, 91 49 C77 45, 49 46, 38 50 C33 50, 32 47, 35 45 Z"
            fill="url(#seal-hat-grad)"
          />
          <path
            d="M36 44 C53 38, 81 38, 99 44"
            fill="none"
            stroke="#3B3F47"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M46 31 C59 27, 78 29, 90 26"
            fill="none"
            stroke="#50555F"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M52 22 C63 20, 74 22, 83 20"
            fill="none"
            stroke="#656B76"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>

        {/* Plump grey-spotted omega muzzle */}
        <g>
          <path
            d="M50 72 C50 62, 61 59, 70 61.5 C79 59, 90 62, 90 72 C90 80, 81 83.5, 73.5 80 C71 78.8, 69 78.8, 66.5 80 C59 83.5, 50 80, 50 72 Z"
            fill="url(#seal-muzzle-grad)"
          />
          {/* Subtle center cleft */}
          <path d="M70 66 L70 79" stroke="#535964" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
          {/* Dark grey nose */}
          <ellipse cx="70" cy="63" rx="5" ry="3.1" fill="#3B4048" />
          {/* Whisker dots */}
          <g fill="#424750">
            <circle cx="56.5" cy="69.5" r="1.35" />
            <circle cx="61" cy="72.5" r="1.35" />
            <circle cx="55.5" cy="75" r="1.25" />
            <circle cx="83.5" cy="69.5" r="1.35" />
            <circle cx="79" cy="72.5" r="1.35" />
            <circle cx="84.5" cy="75" r="1.25" />
          </g>
        </g>

        {/* Eyes per mood */}
        {mood === 'chill' && (
          <g stroke="#22252A" strokeWidth="2.9" strokeLinecap="round" fill="none">
            <path d="M46 57.5 Q52 59.5 57.5 57.5" />
            <path d="M82.5 57.5 Q88 59.5 93.5 57.5" />
          </g>
        )}

        {isAttentive && (
          <g>
            <path d="M46 57.5 Q52 59.5 57.5 57.5" stroke="#22252A" strokeWidth="2.9" strokeLinecap="round" fill="none" />
            <circle cx="88" cy="57.5" r="3.4" fill="#1F2328" />
            <circle cx="89" cy="56.3" r="1.15" fill="#FFFFFF" />
          </g>
        )}

        {isSweating && (
          <g>
            <path d="M46 55 L56 58 L46 61" stroke="#22252A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M93 55 L83 58 L93 61" stroke="#22252A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {/* Sweat drop */}
            <path
              d="M107 49 C110 54, 111.5 57, 107 60 C102.5 57, 104 54, 107 49 Z"
              fill="#5AC8FA"
              stroke="#007AFF"
              strokeWidth="0.9"
            />
          </g>
        )}

        {isShocked && (
          <g>
            <circle cx="51.5" cy="57.5" r="4.3" fill="#FFFFFF" stroke="#1D1D1F" strokeWidth="2.1" />
            <circle cx="51.5" cy="57.5" r="1.7" fill="#1D1D1F" />
            <circle cx="88.5" cy="57.5" r="4.3" fill="#FFFFFF" stroke="#1D1D1F" strokeWidth="2.1" />
            <circle cx="88.5" cy="57.5" r="1.7" fill="#1D1D1F" />
            {/* Tiny surprised mouth */}
            <ellipse cx="70" cy="83.5" rx="3.2" ry="2.2" fill="#464B55" />
          </g>
        )}

        {isHappy && (
          <g>
            <path d="M46 59 Q52 53 58 59" stroke="#22252A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <path d="M82 59 Q88 53 94 59" stroke="#22252A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            {/* Golden dried fish snack in front */}
            <g transform="translate(88, 88) rotate(-22)">
              <path
                d="M0 7 C5 1, 14 1, 19 7 C22 4, 25 3, 27 4 C25 7, 25 9, 27 12 C25 13, 22 12, 19 9 C14 15, 5 15, 0 7 Z"
                fill="url(#dried-fish-grad)"
                stroke="#CC7700"
                strokeWidth="1.1"
              />
              <circle cx="5.5" cy="6.8" r="1.1" fill="#5D3500" />
            </g>
            {/* Sparkles */}
            <path d="M24 48 L26 43 L28 48 L33 50 L28 52 L26 57 L24 52 L19 50 Z" fill="#FF9F0A" />
            <path d="M113 42 L114.5 38.5 L116 42 L119.5 43.5 L116 45 L114.5 48.5 L113 45 L109.5 43.5 Z" fill="#FFD60A" />
          </g>
        )}

        {/* Signature black-rimmed monocle (tilts slightly if overbudget!) */}
        <g
          transform={
            isShocked ? 'translate(2, 5) rotate(14 88 58)' : isAttentive ? 'translate(0, -1)' : undefined
          }
        >
          <circle
            cx="88"
            cy="58"
            r="10.5"
            fill="#FFFFFF"
            fillOpacity="0.16"
            stroke="#1D1D1F"
            strokeWidth="3.3"
          />
          <path
            d="M83.5 52.5 A6 6 0 0 1 90.5 51.3"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      </motion.svg>
    </motion.button>
  );
}
