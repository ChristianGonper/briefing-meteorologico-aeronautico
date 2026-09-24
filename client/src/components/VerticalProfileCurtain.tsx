import React, { useMemo } from 'react';
import type { RouteResponse } from '../api/client';

interface VerticalProfileCurtainProps {
  routeData: RouteResponse | null;
  progressRatio?: number; // 0 to 1 along flight duration
  className?: string;
  variableName?: string;
  originIcao?: string;
  destinationIcao?: string;
}

export const VerticalProfileCurtain: React.FC<VerticalProfileCurtainProps> = ({
  routeData,
  progressRatio = 0.5,
  className = '',
  variableName = 'Perfil vertical',
  originIcao = 'LEBL',
  destinationIcao = 'LFPG',
}) => {
  // SVG Dimensions & Margins
  const svgWidth = 800;
  const svgHeight = 220;
  const marginLeft = 65;
  const marginRight = 65;
  const marginTop = 20;
  const marginBottom = 180;
  const plotWidth = svgWidth - marginLeft - marginRight;
  const plotHeight = marginBottom - marginTop;

  const distancia_total_nm = routeData?.distancia_total_nm || 0;
  const originName = routeData?.origen?.oaci || originIcao;
  const destName = routeData?.destino?.oaci || destinationIcao;
  const puntos = routeData?.puntos || [];

  // Scale functions
  const maxAlt = 42000; // ft
  const xFromDist = (distNm: number) => marginLeft + (distNm / (distancia_total_nm || 1)) * plotWidth;
  const yFromAlt = (altFt: number) => marginBottom - (Math.max(0, Math.min(maxAlt, altFt)) / maxAlt) * plotHeight;

  const muestraRecortada = routeData?.muestras?.find((muestra) => muestra.presion_recortada_superficie);

  // Aircraft position marker along actual flight trajectory
  const aircraftPos = useMemo(() => {
    if (puntos.length === 0) {
      return { x: marginLeft, y: marginBottom };
    }
    const targetDistNm = progressRatio * distancia_total_nm;
    // Find closest waypoint sample along flight path
    let closest = puntos[0];
    for (let i = 0; i < puntos.length; i++) {
      if (puntos[i].distancia_origen_nm <= targetDistNm) {
        closest = puntos[i];
      } else {
        break;
      }
    }
    const x = xFromDist(targetDistNm);
    const y = yFromAlt(closest.altitud_pies);
    return { x, y };
  }, [progressRatio, puntos, distancia_total_nm, plotWidth]);

  // Build flight profile curve from calculated route points
  const flightPath = useMemo(() => {
    if (!puntos || puntos.length === 0) return '';
    let d = '';
    puntos.forEach((p, idx) => {
      const x = xFromDist(p.distancia_origen_nm);
      const y = yFromAlt(p.altitud_pies);
      if (idx === 0) d += `M ${x} ${y}`;
      else d += ` L ${x} ${y}`;
    });
    return d;
  }, [puntos, distancia_total_nm]);

  if (!routeData || puntos.length === 0) {
    return (
      <div className={`bg-white border border-[#D9E3F0] rounded-2xl p-6 text-center text-xs text-[#5D6F8A] shadow-xs ${className}`}>
        Cargando perfil vertical de la geodésica WGS84 entre {originIcao} y {destinationIcao}...
      </div>
    );
  }

  return (
    <div className={`bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-2.5 ${className}`}>
      {/* Title & Legend strip */}
      <div className="flex items-center justify-between px-1">
        <h3 className="text-sm font-bold text-[#10284E] flex items-center gap-2">
          <span>{variableName}</span>
        </h3>

        {/* Parámetros de vuelo de la spec */}
        <div className="flex items-center gap-2 text-[10px] font-mono-aero text-[#5D6F8A]">
          <span className="font-semibold text-[#10284E]">Crucero FL{routeData.fl || 300}</span>
          <span>•</span>
          <span>Asc/Desc 1800 ft/min</span>
          <span>•</span>
          <span>{distancia_total_nm.toFixed(0)} NM</span>
        </div>
      </div>

      {/* SVG Canvas for Curtain */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[500px]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="curtainSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EFF6FF" />
              <stop offset="35%" stopColor="#DBEAFE" />
              <stop offset="70%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#F8FAFC" />
            </linearGradient>

          </defs>

          {/* Background atmosphere curtain */}
          <rect
            x={marginLeft}
            y={marginTop}
            width={plotWidth}
            height={plotHeight}
            fill="url(#curtainSky)"
            className="rounded-xs"
          />

          {/* Grid lines for the pressure-altitude flight profile */}
          {[
            { alt: 40000, label: 'FL400' },
            { alt: 30000, label: 'FL300' },
            { alt: 20000, label: 'FL200' },
            { alt: 10000, label: 'FL100' },
            { alt: 0, label: '0 ft' },
          ].map(({ alt, label }) => {
            const y = yFromAlt(alt);
            return (
              <g key={label}>
                <line
                  x1={marginLeft}
                  y1={y}
                  x2={marginLeft + plotWidth}
                  y2={y}
                  stroke="#CBD5E1"
                  strokeWidth="0.8"
                  strokeDasharray="3 3"
                  opacity="0.8"
                />
                {/* Left label: Altitude (FL / Superficie) */}
                <text
                  x={marginLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono"
                  fontWeight={label === '0 ft' ? 'normal' : '600'}
                  fill="#5D6F8A"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Flight Path Curve */}
          <path
            d={flightPath}
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeDasharray="5 3"
            strokeLinecap="round"
          />

          {/* Airplane Position Marker */}
          <g transform={`translate(${aircraftPos.x - 7}, ${aircraftPos.y - 7})`}>
            <circle cx="7" cy="7" r="7" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.5" />
            <path
              d="M7 2 L8.5 5.5 L12 6.5 L12 7.5 L8.5 8 L8.5 10.5 L10 11.5 L10 12.5 L7 12 L4 12.5 L4 11.5 L5.5 10.5 L5.5 8 L2 7.5 L2 6.5 L5.5 5.5 Z"
              fill="#FFFFFF"
            />
          </g>

          {/* Bottom X-Axis Distance markers */}
          <line
            x1={marginLeft}
            y1={marginBottom}
            x2={marginLeft + plotWidth}
            y2={marginBottom}
            stroke="#94A3B8"
            strokeWidth="1.2"
          />

          {/* Left Origin Label: • LEBL */}
          <g>
            <circle cx={marginLeft} cy={marginBottom + 16} r="3.5" fill="#1D4ED8" />
            <text
              x={marginLeft + 7}
              y={marginBottom + 19.5}
              fontSize="11"
              fontWeight="bold"
              fontFamily="IBM Plex Mono"
              fill="#10284E"
            >
              {originName}
            </text>
          </g>

          {/* Distance ticks */}
          {[0.25, 0.5, 0.75].map((ratio) => {
            const dist = (distancia_total_nm * ratio).toFixed(0);
            const x = marginLeft + ratio * plotWidth;
            return (
              <g key={ratio}>
                <line x1={x} y1={marginBottom} x2={x} y2={marginBottom + 4} stroke="#94A3B8" strokeWidth="1" />
                <text
                  x={x}
                  y={marginBottom + 16}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono"
                  fill="#5D6F8A"
                >
                  {dist}
                </text>
              </g>
            );
          })}

          {/* Right Destination Label: LFPG • */}
          <g>
            <text
              x={marginLeft + plotWidth - 7}
              y={marginBottom + 19.5}
              textAnchor="end"
              fontSize="11"
              fontWeight="bold"
              fontFamily="IBM Plex Mono"
              fill="#10284E"
            >
              {destName}
            </text>
            <circle cx={marginLeft + plotWidth} cy={marginBottom + 16} r="3.5" fill="#1D4ED8" />
          </g>
        </svg>
      </div>

      {/* Axis titles */}
      <div className="flex justify-between items-center text-[10px] text-[#5D6F8A] px-2 font-mono-aero">
        <span>Altitud de presión (FL / ft)</span>
        <span>Distancia a lo largo de la ruta (NM)</span>
      </div>
      {muestraRecortada && (
        <div className="text-[11px] text-[#5D6F8A] bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg px-2.5 py-1 font-mono-aero">
          Nota: En tramos cercanos a superficie, la atmósfera estándar queda bajo el terreno y la consulta se evalúa con la presión superficial modelada.
        </div>
      )}
    </div>
  );
};
