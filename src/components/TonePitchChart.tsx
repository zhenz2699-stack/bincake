import React from 'react';

interface TonePitchChartProps {
  expectedContour: number[];
  userContour: number[];
  isRecording: boolean;
}

function pointsToSmoothPath(values: number[], width: number, height: number): string {
  if (values.length === 0) return '';
  const padX = 10;
  const padY = 12;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const coords = values.map((v, i) => {
    const x = padX + (values.length === 1 ? usableW / 2 : (i / (values.length - 1)) * usableW);
    const y = padY + (1 - Math.max(0.05, Math.min(0.95, v))) * usableH;
    return { x, y };
  });

  if (coords.length === 1) {
    return `M ${coords[0].x} ${coords[0].y}`;
  }

  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)}, ${midX} ${((prev.y + curr.y) / 2).toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const TonePitchChart: React.FC<TonePitchChartProps> = ({
  expectedContour,
  userContour,
  isRecording,
}) => {
  const width = 340;
  const height = 108;

  const expectedPath = pointsToSmoothPath(expectedContour, width, height);
  const userPath = pointsToSmoothPath(userContour, width, height);

  return (
    <div className="rounded-3xl bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.05)]">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-xs font-semibold text-[#18181B]">Pitch & Tone Contour</span>
        <div className="flex items-center gap-3 text-[11px] text-[#71717A] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#0284C7] inline-block" />
            Target
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-[#EA580C] inline-block" />
            Yours
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden rounded-2xl bg-[#FAF8F5]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-24 block"
          role="img"
          aria-label="Comparison of target Mandarin tone pitch contour and your recorded vocal pitch"
        >
          {/* Pitch register guide lines (Low / Mid / High) */}
          <line x1="8" y1="22" x2={width - 8} y2="22" stroke="#EFECE6" strokeWidth="1" />
          <line x1="8" y1="54" x2={width - 8} y2="54" stroke="#EFECE6" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="8" y1="86" x2={width - 8} y2="86" stroke="#EFECE6" strokeWidth="1" />

          {expectedPath && (
            <path
              d={expectedPath}
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.2"
              strokeDasharray="5 4"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}

          {userPath && (
            <path
              d={userPath}
              fill="none"
              stroke="#EA580C"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}
        </svg>

        {userContour.length === 0 && !isRecording && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-[#71717A] bg-white/90 px-2.5 py-1 rounded-lg">
              Record your voice to overlay your pitch curve
            </span>
          </div>
        )}

        {isRecording && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-white/60">
            <span className="text-xs font-semibold text-[#EA580C]">Listening to your pitch…</span>
          </div>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#71717A]">
        <span className="text-[#0284C7] font-medium">1ˉ Flat</span>
        <span aria-hidden="true">·</span>
        <span className="text-[#059669] font-medium">2ˊ Rising</span>
        <span aria-hidden="true">·</span>
        <span className="text-[#D97706] font-medium">3ˇ Dipping</span>
        <span aria-hidden="true">·</span>
        <span className="text-[#DC2626] font-medium">4ˋ Falling</span>
      </div>
    </div>
  );
};
