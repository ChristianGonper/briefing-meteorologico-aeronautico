import React from 'react';

interface ColorScaleProps {
  variable: string;
  unit: string;
  min: number;
  max: number;
  className?: string;
  showDistanceBar?: boolean;
}

const GRADIENTS: Record<string, string> = {
  velocidad_viento: 'linear-gradient(to right, #3690dc, #39c6cd, #5ccf78, #f9da41, #f68b30, #be2334)',
  viento_10m: 'linear-gradient(to right, #3690dc, #39c6cd, #5ccf78, #f9da41, #f68b30)',
  temperatura: 'linear-gradient(to right, rgb(37, 94, 168), rgb(245, 248, 252), rgb(180, 35, 24))',
  temperatura_2m: 'linear-gradient(to right, rgb(37, 94, 168), rgb(245, 248, 252), rgb(180, 35, 24))',
  humedad: 'linear-gradient(to right, rgb(245, 248, 252), rgb(160, 215, 210), rgb(0, 127, 122))',
  geopotencial: 'linear-gradient(to right, rgb(245, 248, 252), rgb(100, 140, 190), rgb(16, 40, 78))',
  nubosidad: 'linear-gradient(to right, rgb(255, 255, 255), rgb(180, 195, 215), rgb(93, 111, 138))',
  precipitacion: 'linear-gradient(to right, rgb(245, 248, 252), rgb(37, 94, 168), rgb(16, 40, 78))',
  msl: 'linear-gradient(to right, rgb(245, 248, 252), rgb(200, 215, 235), rgb(16, 40, 78))',
};

export const ColorScale: React.FC<ColorScaleProps> = ({
  variable,
  unit,
  min,
  max,
  className = '',
  showDistanceBar = true,
}) => {
  const gradient = GRADIENTS[variable] || GRADIENTS.velocidad_viento;
  const range = max - min;
  const p25 = (min + range * 0.25).toFixed(0);
  const p50 = (min + range * 0.5).toFixed(0);
  const p75 = (min + range * 0.75).toFixed(0);

  return (
    <div
      className={`w-[min(15rem,calc(100vw-2rem))] max-w-full bg-white/95 backdrop-blur-xs border border-[#B7CBE0] rounded-xl p-2.5 shadow-md text-xs flex flex-col gap-1.5 ${className}`}
    >
      <div className="flex items-center justify-between text-[#10284E] font-semibold">
        <span className="truncate text-[10px] uppercase tracking-wide">{variable.replaceAll('_', ' ')}</span>
        <span className="shrink-0 text-[10px] font-mono-aero">{unit}</span>
      </div>

      {/* Gradient Bar */}
      <div
        className="w-full h-3 rounded-sm border border-[#A9BCD1]"
        style={{ background: gradient }}
      />

      {/* Numerical Ticks */}
      <div className="grid w-full grid-cols-5 text-[9px] font-mono-aero text-[#405673]">
        <span className="text-left">{min.toFixed(0)}</span>
        <span className="text-center">{p25}</span>
        <span className="text-center">{p50}</span>
        <span className="text-center">{p75}</span>
        <span className="text-right">{max.toFixed(0)}</span>
      </div>

      {showDistanceBar && (
        <div className="mt-1 pt-1 border-t border-[#D9E3F0]/60 flex items-center justify-between text-[10px] text-[#5D6F8A]">
          <div className="flex items-center gap-1.5">
            <div className="w-12 h-1 bg-[#10284E] rounded-xs" />
            <span className="font-mono-aero">500 km</span>
          </div>
          <span className="text-[9px] uppercase tracking-wider text-[#5D6F8A]">Escala</span>
        </div>
      )}
    </div>
  );
};
