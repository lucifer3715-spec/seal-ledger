import { useId, useMemo } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import type { CategoryBreakdownItem } from '../types';
import { formatYuan } from '../lib/format';
import { CategoryIcon } from '../lib/icons';

interface RoseChartProps {
  items: CategoryBreakdownItem[];
  totalCents: number;
  selectedId: string | null;
  onSelect: (categoryId: string | null) => void;
}

function polarToCartesian(r: number, angle: number): [number, number] {
  return [r * Math.cos(angle), r * Math.sin(angle)];
}

function fmt(n: number): string {
  return n.toFixed(2);
}

/**
 * Builds an annular sector path with smooth rounded corners on all 4 vertices
 * and a parallel gap between adjacent petals.
 */
function buildRoundedPetalPath(rIn: number, rOut: number, a0: number, a1: number): string {
  const gapPx = 3.2;
  const a0In = a0 + gapPx / (2 * rIn);
  const a1In = a1 - gapPx / (2 * rIn);
  const a0Out = a0 + gapPx / (2 * rOut);
  const a1Out = a1 - gapPx / (2 * rOut);

  const rcOut = Math.min(9, (rOut - rIn) * 0.3, (a1Out - a0Out) * rOut * 0.3);
  const rcIn = Math.min(4.5, (rOut - rIn) * 0.18, (a1In - a0In) * rIn * 0.28);

  const dAOut = rcOut / rOut;
  const dAIn = rcIn / rIn;

  const [pOutStartCornerX, pOutStartCornerY] = polarToCartesian(rOut, a0Out);
  const [pOutEndCornerX, pOutEndCornerY] = polarToCartesian(rOut, a1Out);
  const [pInEndCornerX, pInEndCornerY] = polarToCartesian(rIn, a1In);
  const [pInStartCornerX, pInStartCornerY] = polarToCartesian(rIn, a0In);

  const [p1x, p1y] = polarToCartesian(rOut - rcOut, a0Out);
  const [p2x, p2y] = polarToCartesian(rOut, a0Out + dAOut);
  const [p3x, p3y] = polarToCartesian(rOut, a1Out - dAOut);
  const [p4x, p4y] = polarToCartesian(rOut - rcOut, a1Out);
  const [p5x, p5y] = polarToCartesian(rIn + rcIn, a1In);
  const [p6x, p6y] = polarToCartesian(rIn, a1In - dAIn);
  const [p7x, p7y] = polarToCartesian(rIn, a0In + dAIn);
  const [p8x, p8y] = polarToCartesian(rIn + rcIn, a0In);

  const largeArc = a1Out - a0Out - 2 * dAOut > Math.PI ? 1 : 0;

  return [
    `M ${fmt(p1x)} ${fmt(p1y)}`,
    `Q ${fmt(pOutStartCornerX)} ${fmt(pOutStartCornerY)} ${fmt(p2x)} ${fmt(p2y)}`,
    `A ${fmt(rOut)} ${fmt(rOut)} 0 ${largeArc} 1 ${fmt(p3x)} ${fmt(p3y)}`,
    `Q ${fmt(pOutEndCornerX)} ${fmt(pOutEndCornerY)} ${fmt(p4x)} ${fmt(p4y)}`,
    `L ${fmt(p5x)} ${fmt(p5y)}`,
    `Q ${fmt(pInEndCornerX)} ${fmt(pInEndCornerY)} ${fmt(p6x)} ${fmt(p6y)}`,
    `A ${fmt(rIn)} ${fmt(rIn)} 0 ${largeArc} 0 ${fmt(p7x)} ${fmt(p7y)}`,
    `Q ${fmt(pInStartCornerX)} ${fmt(pInStartCornerY)} ${fmt(p8x)} ${fmt(p8y)}`,
    'Z',
  ].join(' ');
}

function buildHitWedgePath(rIn: number, rOut: number, a0: number, a1: number): string {
  const [x1, y1] = polarToCartesian(rOut, a0);
  const [x2, y2] = polarToCartesian(rOut, a1);
  const [x3, y3] = polarToCartesian(rIn, a1);
  const [x4, y4] = polarToCartesian(rIn, a0);
  const largeArc = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${fmt(x1)} ${fmt(y1)}`,
    `A ${fmt(rOut)} ${fmt(rOut)} 0 ${largeArc} 1 ${fmt(x2)} ${fmt(y2)}`,
    `L ${fmt(x3)} ${fmt(y3)}`,
    `A ${fmt(rIn)} ${fmt(rIn)} 0 ${largeArc} 0 ${fmt(x4)} ${fmt(y4)}`,
    'Z',
  ].join(' ');
}

export function RoseChart({ items, totalCents, selectedId, onSelect }: RoseChartProps) {
  const uid = useId().replace(/:/g, '');
  const rIn = 35;

  const petals = useMemo(() => {
    if (items.length <= 9) return items;
    const head = items.slice(0, 8);
    const tail = items.slice(8);
    const tailCents = tail.reduce((acc, item) => acc + item.amountCents, 0);
    const tailCount = tail.reduce((acc, item) => acc + item.count, 0);
    const tailPct = totalCents > 0 ? Math.round((tailCents / totalCents) * 1000) / 10 : 0;
    return [
      ...head,
      {
        categoryId: '__other__',
        name: '其余分类',
        icon: 'tag',
        color: '#8E8E93',
        amountCents: tailCents,
        count: tailCount,
        percent: tailPct,
      },
    ];
  }, [items, totalCents]);

  const maxCents = useMemo(
    () => Math.max(...petals.map((p) => p.amountCents), 1),
    [petals],
  );

  const selectedPetal = useMemo(
    () => petals.find((p) => p.categoryId === selectedId) ?? null,
    [petals, selectedId],
  );

  const n = petals.length;
  const step = n > 0 ? (Math.PI * 2) / n : 0;

  return (
    <div className="mt-2 flex flex-col items-center">
      <div className="w-[276px] h-[276px] sm:w-[300px] sm:h-[300px] mx-auto select-none touch-manipulation">
        <svg viewBox="-142 -142 284 284" className="w-full h-full overflow-visible">
          <defs>
            {petals.map((petal, idx) => (
              <radialGradient
                key={petal.categoryId}
                id={`${uid}-grad-${idx}`}
                cx="0"
                cy="0"
                r="108"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="28%" stopColor={petal.color} stopOpacity="0.78" />
                <stop offset="100%" stopColor={petal.color} stopOpacity="1" />
              </radialGradient>
            ))}
          </defs>

          {/* Subtle polar guide rings */}
          {[56, 78, 100].map((r) => (
            <circle
              key={r}
              cx="0"
              cy="0"
              r={r}
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="3 3"
              className="text-black/[0.055] dark:text-white/[0.08] pointer-events-none"
            />
          ))}

          {/* Single category full bloom */}
          {n === 1 && (() => {
            const p = petals[0];
            const isSelected = selectedId === p.categoryId;
            const rOut = isSelected ? 96 : 90;
            const dTop = buildRoundedPetalPath(rIn, rOut, -Math.PI / 2, Math.PI / 2);
            const dBot = buildRoundedPetalPath(rIn, rOut, Math.PI / 2, (Math.PI * 3) / 2);
            return (
              <motion.g
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                onClick={() => onSelect(isSelected ? null : p.categoryId)}
                className="cursor-pointer"
              >
                <circle cx="0" cy="0" r="134" fill="transparent" />
                <path
                  d={dTop}
                  fill={`url(#${uid}-grad-0)`}
                  className="stroke-white/70 dark:stroke-[#1C1C1E]/75"
                  strokeWidth="1"
                />
                <path
                  d={dBot}
                  fill={`url(#${uid}-grad-0)`}
                  className="stroke-white/70 dark:stroke-[#1C1C1E]/75"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y={-(rOut + 15)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-[#1D1D1F] dark:fill-[#F5F5F7] text-[11px] font-semibold"
                >
                  {p.name.slice(0, 4)} · {Math.round(p.percent)}%
                </text>
              </motion.g>
            );
          })()}

          {/* Multi-category Nightingale Rose Petals */}
          {n >= 2 &&
            petals.map((petal, idx) => {
              const a0 = -Math.PI / 2 + idx * step;
              const a1 = a0 + step;
              const aMid = (a0 + a1) / 2;
              const isSelected = selectedId === petal.categoryId;
              const dimmed = selectedId !== null && !isSelected;

              const ratio = petal.amountCents / maxCents;
              const rBase = rIn + (98 - rIn) * (0.3 + 0.7 * Math.sqrt(ratio));
              const rOut = isSelected ? rBase + 7 : rBase;

              const petalPath = buildRoundedPetalPath(rIn, rOut, a0, a1);
              const hitPath = buildHitWedgePath(rIn, 134, a0 + 0.002, a1 - 0.002);
              const [lx, ly] = polarToCartesian(rOut + 16, aMid);
              const shortName = petal.name.length > 2 ? petal.name.slice(0, 2) : petal.name;

              return (
                <motion.g
                  key={petal.categoryId}
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: dimmed ? 0.38 : 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                  onClick={() => onSelect(isSelected ? null : petal.categoryId)}
                  className="cursor-pointer"
                  style={
                    isSelected
                      ? { filter: `drop-shadow(0 6px 14px ${petal.color}55)` }
                      : undefined
                  }
                >
                  {/* Generous full-wedge invisible touch target for effortless mobile tapping */}
                  <path d={hitPath} fill="transparent" />

                  <path
                    d={petalPath}
                    fill={`url(#${uid}-grad-${idx})`}
                    strokeWidth={isSelected ? 1.5 : 1}
                    className="stroke-white/75 dark:stroke-[#1C1C1E]/80 transition-all duration-200"
                  />

                  <text
                    x={lx}
                    y={ly - 4.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={`text-[10.5px] font-semibold pointer-events-none ${
                      isSelected
                        ? 'fill-[#1D1D1F] dark:fill-white'
                        : 'fill-[#48484A] dark:fill-[#D1D1D6]'
                    }`}
                  >
                    {shortName}
                  </text>
                  <text
                    x={lx}
                    y={ly + 6.5}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-[#86868B] dark:fill-[#98989D] text-[9.5px] font-medium tabular-nums pointer-events-none"
                  >
                    {Math.round(petal.percent)}%
                  </text>
                </motion.g>
              );
            })}

          {/* Interactive Center Medallion */}
          <g
            onClick={() => onSelect(null)}
            className="cursor-pointer"
            role="button"
            aria-label="重置选中分类"
          >
            <circle
              cx="0"
              cy="0"
              r="31"
              strokeWidth="1"
              className="fill-white dark:fill-[#2C2C2E] stroke-black/[0.05] dark:stroke-white/[0.1] shadow-sm"
            />
            <text
              x="0"
              y={selectedPetal ? -10 : -7}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#86868B] dark:fill-[#98989D] text-[9.5px] font-medium"
            >
              {selectedPetal ? selectedPetal.name.slice(0, 4) : '总计'}
            </text>
            <text
              x="0"
              y={selectedPetal ? 2 : 6}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-[#1D1D1F] dark:fill-[#F5F5F7] text-[13px] font-bold tabular-nums"
            >
              {formatYuan(selectedPetal ? selectedPetal.amountCents : totalCents, {
                compact: true,
              })}
            </text>
            {selectedPetal && (
              <text
                x="0"
                y="14"
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-[#007AFF] dark:fill-[#409CFF] text-[9.5px] font-semibold tabular-nums"
              >
                {selectedPetal.percent}%
              </text>
            )}
          </g>
        </svg>
      </div>

      {/* Selected Petal Feedback Pill */}
      {selectedPetal ? (
        <div className="mt-2 w-full px-3.5 py-2.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/85 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${selectedPetal.color}22` }}
            >
              <CategoryIcon
                name={selectedPetal.icon}
                className="w-4 h-4"
                color={selectedPetal.color}
              />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold truncate text-[#1D1D1F] dark:text-[#F5F5F7]">
                {selectedPetal.name}
              </div>
              <div className="text-[11px] text-[#86868B] tabular-nums">
                {selectedPetal.count}笔 · 占比 {selectedPetal.percent}%
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-[15px] font-bold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
              {formatYuan(selectedPetal.amountCents)}
            </span>
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#3A3A3C] text-[11px] font-medium text-[#007AFF] dark:text-[#409CFF] shadow-2xs cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>还原总览</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-1 text-[11px] text-[#86868B] dark:text-[#98989D]">
          轻点任意花瓣可查看该分类详情
        </p>
      )}
    </div>
  );
}
