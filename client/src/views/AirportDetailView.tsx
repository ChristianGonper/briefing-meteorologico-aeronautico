import React, { useState, useEffect } from 'react';
import type { AirportWeatherReport } from '../api/client';
import { getAirportReport } from '../api/client';
import { RunwayGraphic } from '../components/RunwayGraphic';
import {
  ArrowLeft,
  TrendingUp,
  MapPin,
  Compass,
} from 'lucide-react';

interface AirportDetailViewProps {
  icao: string;
  onBackToAirports: () => void;
  onOpenInMap: (icao: string) => void;
}

export const AirportDetailView: React.FC<AirportDetailViewProps> = ({
  icao,
  onBackToAirports,
  onOpenInMap,
}) => {
  const [report, setReport] = useState<AirportWeatherReport | null>(null);
  const [metarTab, setMetarTab] = useState<'resumen' | 'detalle' | 'codigo'>('resumen');
  const [tafTab, setTafTab] = useState<'resumen' | 'detalle' | 'codigo'>('resumen');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function fetchReport() {
      setLoading(true);
      try {
        const data = await getAirportReport(icao);
        if (!cancelled) setReport(data);
      } catch (err) {
        console.error('Failed to load airport report:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchReport();
    return () => {
      cancelled = true;
    };
  }, [icao]);

  if (loading) {
    return (
      <div className="w-full h-96 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-3 border-[#255EA8] border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium text-[#5D6F8A]">
          Cargando partes meteorológicos de {icao}...
        </span>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="w-full p-8 bg-white border border-[#D9E3F0] rounded-2xl flex flex-col items-center gap-4 text-center">
        <div className="text-lg font-bold text-[#10284E]">No se pudo cargar el parte de {icao}</div>
        <button
          onClick={onBackToAirports}
          className="px-4 py-2 bg-[#255EA8] text-white rounded-lg text-sm font-semibold"
        >
          Volver a aeropuertos
        </button>
      </div>
    );
  }

  const { aeropuerto, metar, taf, pista } = report;

  // Extract metric cards from METAR groups
  const formatUtc = (value?: string) => {
    if (!value) return 'Hora no disponible';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Hora no disponible' : date.toLocaleString('es-ES', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' }) + ' UTC';
  };
  const metarUnavailable = metar.estado === 'ausente';
  const tafUnavailable = taf.estado === 'ausente';
  const shortText = (value: string, max = 140) => value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;
  const metarSummary = (() => {
    const groups = (metar.grupos || []).filter((group) => /nub|fenómeno|tiempo|viento|visibilidad/i.test(group.titulo));
    const selected = (groups.length ? groups : (metar.grupos || [])).slice(0, 2).map((group) => group.lectura).filter(Boolean);
    const fallback = (metar.sintesis || '').split(/(?<=\.)\s+/).filter(Boolean)[0] || 'Observación disponible, sin resumen interpretado.';
    return selected.length ? selected.map((fact) => shortText(fact, 100)).join(' · ') : shortText(fallback);
  })();
  const tafSummary = shortText(taf.cambios?.[0] || (taf.sintesis || '').split(/(?<=\.)\s+/).filter(Boolean)[0] || 'Pronóstico disponible, sin resumen interpretado.');

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Back button */}
      <div>
        <button
          onClick={onBackToAirports}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#255EA8] hover:text-[#10284E] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver al explorador de aeropuertos</span>
        </button>
      </div>

      {/* Airport Header Card matching detalle-meteorologico-propuesta.png */}
      <section className="bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold text-[#10284E]">
                {aeropuerto.nombre.replace(' Airport', '').replace(' International', '')}
              </h1>
              <span className="text-lg sm:text-xl font-bold font-mono-aero text-[#255EA8]">
                · {aeropuerto.oaci}
              </span>
            </div>

            <div className="text-xs sm:text-sm text-[#5D6F8A] mt-0.5">
              {aeropuerto.ciudad ? `${aeropuerto.ciudad}, ` : ''}
              {aeropuerto.pais || 'Europa'}
            </div>

            {/* Coordinates and elevation bar */}
            <div className="flex items-center gap-3 mt-2 text-xs font-mono-aero text-[#5D6F8A] flex-wrap">
              <span>
                Lat {aeropuerto.latitud.toFixed(4)}° N
              </span>
              <span>
                Lon {Math.abs(aeropuerto.longitud).toFixed(4)}° {aeropuerto.longitud >= 0 ? 'E' : 'O'}
              </span>
              <span>•</span>
              <span>
                Elevación {aeropuerto.elevacion_ft ?? 0} ft ({((aeropuerto.elevacion_ft ?? 0) * 0.3048).toFixed(0)} m)
              </span>
            </div>
          </div>
        </div>

      </section>

      {/* 3-Column Layout: METAR, TAF, Runway Recommendation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* COLUMN 1: METAR (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base text-[#10284E]">METAR</span>
              <span className="text-xs text-[#5D6F8A]">Observación</span>
            </div>
            <span className="text-[10px] font-mono-aero text-[#5D6F8A]">
              {formatUtc(metar.observado_en)}{metar.estado === 'caducado' ? ' · Observación antigua' : ''}
            </span>
          </div>

          {/* Subtabs: Resumen | Detalle aeronáutico | Código original */}
          <div className="flex bg-[#F5F8FC] p-0.5 rounded-lg border border-[#D9E3F0] text-xs" role="tablist" aria-label="Modo de visualización METAR">
            <button
              type="button"
              role="tab"
              aria-selected={metarTab === 'resumen'}
              onClick={() => setMetarTab('resumen')}
              className={`flex-1 py-1 rounded-md font-semibold text-center transition-all ${
                metarTab === 'resumen' ? 'bg-[#255EA8] text-white shadow-xs' : 'text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              Resumen
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={metarTab === 'detalle'}
              onClick={() => setMetarTab('detalle')}
              className={`flex-1 py-1 rounded-md font-semibold text-center transition-all ${
                metarTab === 'detalle' ? 'bg-[#255EA8] text-white shadow-xs' : 'text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              Detalle aeronáutico
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={metarTab === 'codigo'}
              onClick={() => setMetarTab('codigo')}
              className={`flex-1 py-1 rounded-md font-semibold text-center transition-all ${
                metarTab === 'codigo' ? 'bg-[#255EA8] text-white shadow-xs' : 'text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              Código original
            </button>
          </div>

          {report.origen_consulta === 'cache' && <p className="text-[11px] text-[#5D6F8A]">{report.aviso?.toLowerCase().includes('no se ha podido consultar') ? 'Última información disponible' : 'Dato consultado'}{metar.observado_en ? ` · observado ${formatUtc(metar.observado_en)}` : ''}{report.consultado_en ? ` · consulta ${formatUtc(report.consultado_en)}` : ''}</p>}

          {/* Content based on tab */}
          {metarUnavailable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">No hay una observación METAR disponible para este aeropuerto.</div>
          ) : metarTab === 'codigo' ? (
            <div className="font-mono-aero text-xs bg-[#F5F8FC] p-3 rounded-xl border border-[#D9E3F0] text-[#10284E] leading-relaxed break-all">
              {metar.original || 'METAR no disponible.'}
            </div>
          ) : metarTab === 'resumen' ? (
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
              <p className="text-sm font-semibold text-[#10284E]">{metarSummary}</p>
              {metar.estado === 'caducado' && <p className="mt-2 text-xs text-amber-800">Observación caducada · {formatUtc(metar.observado_en)}</p>}
            </div>
          ) : (
            <>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(metar.grupos || []).map((group, index) => <div key={`${group.codigo}-${index}`} className="rounded-xl border border-[#D9E3F0] bg-[#F8FAFD] p-3">
                  <dt className="text-xs font-semibold text-[#5D6F8A]">{group.titulo}</dt>
                  <dd className="mt-1 text-sm font-medium text-[#10284E]">{group.lectura}</dd>
                  <dd className="mt-1 font-mono-aero text-xs text-[#255EA8]">{group.codigo}</dd>
                </div>)}
                {(!metar.grupos || metar.grupos.length === 0) && <p className="col-span-full text-sm text-[#5D6F8A]">No hay campos interpretados disponibles para esta observación.</p>}
              </dl>

              {/* Trend banner footer */}
              <div className="flex items-center gap-2 pt-1 border-t border-[#D9E3F0] text-xs text-[#5D6F8A]">
                <TrendingUp className="w-4 h-4 text-[#255EA8]" />
                <span>
                  Tendencia en la próxima hora:{' '}
                  <strong className="text-[#10284E] font-medium">
                    {metar.cambios && metar.cambios.length > 0 ? metar.cambios[0] : 'Este parte no declara una tendencia.'}
                  </strong>
                </span>
              </div>
            </>
          )}
        </div>

        {/* COLUMN 2: TAF (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base text-[#10284E]">TAF</span>
              <span className="text-xs text-[#5D6F8A]">Pronóstico terminal</span>
            </div>
            <span className="text-[10px] font-mono-aero text-[#5D6F8A]">
              {taf.valido_desde && taf.valido_hasta
                ? `${formatUtc(taf.valido_desde)} – ${formatUtc(taf.valido_hasta)}`
                : (taf.estado === 'ausente' ? 'TAF no disponible' : 'Periodo no disponible')}
            </span>
          </div>

          {/* Subtabs */}
          <div className="flex bg-[#F5F8FC] p-0.5 rounded-lg border border-[#D9E3F0] text-xs" role="tablist" aria-label="Modo de visualización TAF">
            <button
              type="button"
              role="tab"
              aria-selected={tafTab === 'resumen'}
              onClick={() => setTafTab('resumen')}
              className={`flex-1 py-1 rounded-md font-semibold text-center transition-all ${
                tafTab === 'resumen' ? 'bg-[#255EA8] text-white shadow-xs' : 'text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              Resumen
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tafTab === 'detalle'}
              onClick={() => setTafTab('detalle')}
              className={`flex-1 py-1 rounded-md font-semibold text-center transition-all ${
                tafTab === 'detalle' ? 'bg-[#255EA8] text-white shadow-xs' : 'text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              Detalle aeronáutico
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tafTab === 'codigo'}
              onClick={() => setTafTab('codigo')}
              className={`flex-1 py-1 rounded-md font-semibold text-center transition-all ${
                tafTab === 'codigo' ? 'bg-[#255EA8] text-white shadow-xs' : 'text-[#5D6F8A] hover:text-[#10284E]'
              }`}
            >
              Código original
            </button>
          </div>

          {report.origen_consulta === 'cache' && <p className="text-[11px] text-[#5D6F8A]">{report.aviso?.toLowerCase().includes('no se ha podido consultar') ? 'Última información disponible' : 'Pronóstico consultado'}{taf.emitido_en ? ` · emitido ${formatUtc(taf.emitido_en)}` : ''}{report.consultado_en ? ` · consulta ${formatUtc(report.consultado_en)}` : ''}</p>}

          {tafUnavailable ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">No hay un pronóstico TAF disponible para este aeropuerto.</div>
          ) : tafTab === 'codigo' ? (
            <div className="font-mono-aero text-xs bg-[#F5F8FC] p-3 rounded-xl border border-[#D9E3F0] text-[#10284E] leading-relaxed break-all">
              {taf.original || 'TAF no disponible.'}
            </div>
          ) : tafTab === 'resumen' ? (
            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
              <p className="text-sm font-semibold text-[#10284E]">{tafSummary}</p>
              {taf.estado === 'caducado' && <p className="mt-2 text-xs text-amber-800">Pronóstico caducado</p>}
              <p className="mt-2 text-xs text-[#5D6F8A]">Validez: {taf.valido_desde ? formatUtc(taf.valido_desde) : 'inicio no indicado'} – {taf.valido_hasta ? formatUtc(taf.valido_hasta) : 'fin no indicado'}</p>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5D6F8A]">Periodos y campos interpretados</p>
                {(taf.grupos || []).length > 0 ? <dl className="grid grid-cols-1 gap-2">
                  {taf.grupos.map((group, index) => <div key={`${group.codigo}-${index}`} className="rounded-xl border border-[#D9E3F0] bg-[#F8FAFD] p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <dt className="text-sm font-semibold text-[#10284E]">{group.titulo}</dt>
                      <dd className="font-mono-aero text-xs text-[#255EA8]">{group.codigo}</dd>
                    </div>
                    <dd className="mt-1 text-sm text-[#5D6F8A]">{group.lectura}</dd>
                  </div>)}
                </dl> : <p className="text-sm text-[#5D6F8A]">Este TAF no contiene periodos interpretados por separado.</p>}
                {taf.cambios?.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-[#5D6F8A]">{taf.cambios.map((change, index) => <li key={index}>{change}</li>)}</ul>}
              </div>
            </>
          )}
        </div>

        {/* COLUMN 3: RUNWAY SELECTION & AIRPORT METADATA (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Runway selection according to meteorological criteria */}
          <div className="bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#255EA8]" />
              <h2 className="font-bold text-base text-[#10284E]">Selección de pista</h2>
            </div>

            <RunwayGraphic
              recommendation={pista}
              airportIcao={aeropuerto.oaci}
            />
          </div>

          {/* About Airport Card */}
          <div className="bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#255EA8]" />
                <h3 className="font-bold text-sm text-[#10284E]">Sobre el aeropuerto</h3>
              </div>
              <button
                onClick={() => onOpenInMap(aeropuerto.oaci)}
                className="text-xs font-semibold text-[#255EA8] hover:underline flex items-center gap-1"
              >
                <span>Ver en mapa</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs border-t border-[#D9E3F0] pt-2">
              <div>
                <span className="text-[#5D6F8A]">Ciudad</span>
                <div className="font-semibold text-[#10284E]">{aeropuerto.ciudad || '--'}</div>
              </div>
              <div>
                <span className="text-[#5D6F8A]">País</span>
                <div className="font-semibold text-[#10284E]">{aeropuerto.pais || 'Europa'}</div>
              </div>
              <div>
                <span className="text-[#5D6F8A]">Elevación</span>
                <div className="font-mono-aero font-semibold text-[#10284E]">
                  {aeropuerto.elevacion_ft ?? 0} ft
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
