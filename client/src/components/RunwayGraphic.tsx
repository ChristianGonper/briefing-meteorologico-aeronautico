import React from 'react';
import { ArrowDown, ArrowUp, ArrowRight, ArrowLeft, Wind } from 'lucide-react';
import type { RunwayRecommendation } from '../api/client';

interface RunwayGraphicProps {
  recommendation: RunwayRecommendation;
  airportIcao?: string;
}

export const RunwayGraphic: React.FC<RunwayGraphicProps> = ({ recommendation }) => {
  const { estado, motivo, cabeceras, direccion_grados, direccion_texto, velocidad_kt, racha_kt, destacadas } = recommendation;
  const selected = cabeceras.find((heading) => destacadas.includes(heading.identificador)) ?? cabeceras[0];
  const windSpeed = velocidad_kt;
  const isTailwind = selected ? selected.viento_de_cara_kt < 0 : false;
  const isCrossFromLeft = selected?.lado_cruzado === 'izquierda';
  const hasSelection = estado === 'seleccionada' && destacadas.length === 1;
  const isSimilar = estado === 'empate' && destacadas.length > 1;
  const heading = selected?.orientacion_verdadera_grados;
  const wind = direccion_grados;
  const windLabel = windSpeed == null
    ? 'Viento no disponible'
    : windSpeed <= 2
      ? `Viento en calma · ${windSpeed} kt`
      : `${direccion_texto ?? (wind == null ? 'Dirección variable' : `${wind.toFixed(0)}°`)} · ${windSpeed} kt${racha_kt != null ? ` · rachas ${racha_kt} kt` : ''}`;

  const title = hasSelection
    ? `Cabecera ${destacadas[0]}`
    : isSimilar
      ? 'Cabeceras similares con este viento'
      : estado === 'calma'
        ? 'Viento en calma'
        : estado === 'variable'
          ? 'Dirección variable'
          : 'No se puede destacar una cabecera';
  const explanation = hasSelection
    ? 'Es la que recibe mayor componente de viento de cara.'
    : isSimilar
      ? `Alternativas: ${destacadas.join(', ')}.`
      : estado === 'calma'
        ? 'Se muestran las cabeceras disponibles sin preferencia.'
        : estado === 'variable'
          ? 'No se puede comparar la componente de cara.'
          : motivo || 'Faltan datos de viento o pista.';

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5">
        <p className="text-sm font-bold text-[#10284E]">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#35516B]">{explanation}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <span className="flex items-center gap-2 text-[#5D6F8A]"><Wind className="h-4 w-4 text-[#255EA8]" />Viento observado</span>
        <strong className="font-mono-aero text-[#10284E]">{windLabel}</strong>
      </div>

      {selected && windSpeed != null && heading != null && estado !== 'variable' && estado !== 'calma' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label={isSimilar ? `Componentes para la cabecera ${selected.identificador}` : undefined}>
          <div className="flex items-center gap-2.5 rounded-lg border border-[#D9E3F0] bg-[#F5F8FC] p-2.5">
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isTailwind ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
              {isTailwind ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
            </span>
            <div><p className="text-xs text-[#5D6F8A]">{isTailwind ? 'Componente de cola' : 'Componente de cara'}</p><strong className="font-mono-aero text-sm text-[#10284E]">{Math.abs(selected.viento_de_cara_kt).toFixed(0)} kt</strong></div>
          </div>
          <div className="flex items-center gap-2.5 rounded-lg border border-[#D9E3F0] bg-[#F5F8FC] p-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-800">
              {isCrossFromLeft ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
            </span>
            <div><p className="text-xs text-[#5D6F8A]">Componente cruzada</p><strong className="font-mono-aero text-sm text-[#10284E]">{Math.abs(selected.viento_cruzado_kt).toFixed(0)} kt</strong><span className="ml-1 text-xs text-[#5D6F8A]">{selected.lado_cruzado !== 'ninguno' ? `desde la ${selected.lado_cruzado}` : ''}</span></div>
          </div>
        </div>
      )}

      {selected && heading != null && (
        <figure className="rounded-xl border border-[#D9E3F0] bg-[#EDF4FB] p-2">
          <svg viewBox="0 0 440 220" className="h-auto w-full" role="img" aria-label={`Esquema de cabecera ${selected.identificador}${isSimilar ? ' como ejemplo de las alternativas' : ''}, orientada a ${heading.toFixed(0)} grados${wind != null && windSpeed != null && windSpeed > 2 ? ` y viento procedente de ${wind.toFixed(0)} grados` : ''}`}>
            <defs>
              <marker id="skybrief-wind-arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto"><path d="M 1 1 L 10 6 L 1 11" fill="none" stroke="#B42318" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></marker>
            </defs>
            <text x="12" y="24" fill="#5D6F8A" fontSize="12">{isSimilar ? `Ejemplo: ${selected.identificador}` : 'Pista'}</text>
            <text x="292" y="24" fill="#5D6F8A" fontSize="12">Viento</text>
            <g transform={`rotate(${heading} 132 112)`}>
              <rect x="115" y="27" width="34" height="170" rx="5" fill="#1E293B" />
              <line x1="132" y1="54" x2="132" y2="170" stroke="#FACC15" strokeWidth="2" strokeDasharray="9 9" />
              <path d="M119 38h26 M119 43h26 M119 181h26 M119 186h26" stroke="white" strokeWidth="3" />
            </g>
            <circle cx="132" cy="112" r="2" fill="#FACC15" />
            <text x="132" y="211" fill="#10284E" fontSize="13" fontWeight="700" textAnchor="middle">{selected.identificador} · {heading.toFixed(0)}°</text>
            <line x1="234" y1="32" x2="234" y2="193" stroke="#C8D7E8" strokeWidth="1" />
            <circle cx="352" cy="109" r="73" fill="#fff" stroke="#C8D7E8" strokeDasharray="4 4" />
            <text x="352" y="52" textAnchor="middle" fill="#5D6F8A" fontSize="11">N</text>
            {wind != null && windSpeed != null && windSpeed > 2 ? <g transform={`rotate(${wind} 352 109)`}>
              <line x1="352" y1="56" x2="352" y2="150" stroke="#B42318" strokeWidth="5" strokeLinecap="round" markerEnd="url(#skybrief-wind-arrow)" />
            </g> : <text x="352" y="117" textAnchor="middle" fill="#5D6F8A" fontSize="12">Sin dirección</text>}
            <text x="352" y="211" textAnchor="middle" fill="#10284E" fontSize="13" fontWeight="700">{wind != null && windSpeed != null && windSpeed > 2 ? `${wind.toFixed(0)}° · ${windSpeed} kt` : windLabel}</text>
          </svg>
        </figure>
      )}
    </div>
  );
};
