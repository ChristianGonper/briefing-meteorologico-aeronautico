import React, { useState, useEffect, useMemo } from 'react';
import type { AirportWeatherReport, RouteResponse } from '../api/client';
import { getAirportReport, calculateRoute } from '../api/client';
import { VerticalProfileCurtain } from '../components/VerticalProfileCurtain';
import earthData from '../data/earth.json';
import {
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  ArrowRight,
  Calendar,
  Info,
} from 'lucide-react';

const EPISODE_DATE = '2023-11-02';

const cardinalDirections = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];

const plainWindReading = (text: string): string => {
  const match = text.match(/\bviento\s+(?:de|del)\s+(\d{1,3})\s*°\s+a\s+(\d+(?:[.,]\d+)?)\s*kt\b/i);
  if (!match) return text;
  const degrees = Number(match[1]);
  const knots = Number(match[2].replace(',', '.'));
  if (degrees > 360 || !Number.isFinite(knots)) return text;
  const cardinal = cardinalDirections[Math.round((degrees % 360) / 45) % 8];
  const speedKmh = Math.round(knots * 1.852);
  const windPhrase = `${match.index === 0 ? 'Viento' : 'viento'} del ${cardinal} a ${speedKmh} km/h`;
  return text.replace(match[0], windPhrase).replace(/rachas?\s+(?:de\s+)?(\d+(?:[.,]\d+)?)\s*kt\b/i,
    (_gustText, gustKnots: string) => `rachas de ${Math.round(Number(gustKnots.replace(',', '.')) * 1.852)} km/h`);
};

const plainTafEvolution = (text: string): string => {
  const readable = plainWindReading(text);
  const period = readable.match(/^Temporalmente(?: y con probabilidad del (\d+) %)? entre las (\d\d:\d\d) UTC del día (\d+) y las (\d\d:\d\d) UTC del día (\d+): (.+)$/i);
  if (!period) return readable;
  const [, probability, start, startDay, end, endDay, conditions] = period;
  const when = `Entre ${start} y ${end} UTC${startDay === endDay ? ` del día ${startDay}` : ` de los días ${startDay}–${endDay}`}`;
  return `${when}${probability ? `, probabilidad del ${probability} %` : ', temporalmente'}: ${conditions}`;
};

interface SummaryViewProps {
  originIcao: string;
  destinationIcao: string;
  onSwapAirports: () => void;
  onSelectAirportDetail: (icao: string) => void;
  onNavigateToSynoptic: () => void;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  originIcao,
  destinationIcao,
  onSelectAirportDetail,
  onNavigateToSynoptic,
}) => {
  const [originReport, setOriginReport] = useState<AirportWeatherReport | null>(null);
  const [destReport, setDestReport] = useState<AirportWeatherReport | null>(null);
  const [routeData, setRouteData] = useState<RouteResponse | null>(null);
  const [originStatus, setOriginStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [destStatus, setDestStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [routeStatus, setRouteStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  // Fetch weather reports and route calculation
  useEffect(() => {
    let isCancelled = false;
    setOriginReport(null);
    setDestReport(null);
    setRouteData(null);
    setOriginStatus('loading');
    setDestStatus('loading');
    setRouteStatus('loading');
    getAirportReport(originIcao).then(
      (report) => { if (!isCancelled) { setOriginReport(report); setOriginStatus('ready'); } },
      () => { if (!isCancelled) setOriginStatus('error'); },
    );
    getAirportReport(destinationIcao).then(
      (report) => { if (!isCancelled) { setDestReport(report); setDestStatus('ready'); } },
      () => { if (!isCancelled) setDestStatus('error'); },
    );
    calculateRoute({
            origen: originIcao,
            destino: destinationIcao,
            episodio: EPISODE_DATE,
            salida: `${EPISODE_DATE}T12:00:00Z`,
            fl: 300,
    }).then(
      (route) => { if (!isCancelled) { setRouteData(route); setRouteStatus('ready'); } },
      () => { if (!isCancelled) setRouteStatus('error'); },
    );
    return () => {
      isCancelled = true;
    };
  }, [originIcao, destinationIcao]);

  // Helpers para síntesis meteorológica real trazable
  const formatUtcTime = (isoStr?: string | null): string => {
    if (!isoStr) return '--:-- UTC';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return '--:-- UTC';
      return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
    } catch {
      return '--:-- UTC';
    }
  };

  const formatUtcDateTime = (isoStr?: string | null): string => {
    if (!isoStr) return 'Hora no indicada';
    const date = new Date(isoStr);
    return Number.isNaN(date.getTime()) ? 'Hora no indicada' :
      `${date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}, ${formatUtcTime(isoStr)}`;
  };

  const formatTafValidity = (desde?: string | null, hasta?: string | null): string => {
    if (!desde || !hasta) return 'Sin validez declarada';
    try {
      const d1 = new Date(desde);
      const d2 = new Date(hasta);
      if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 'Validez activa';
      const h1 = `${String(d1.getUTCDate()).padStart(2, '0')}/${String(d1.getUTCHours()).padStart(2, '0')}Z`;
      const h2 = `${String(d2.getUTCDate()).padStart(2, '0')}/${String(d2.getUTCHours()).padStart(2, '0')}Z`;
      return `${h1} → ${h2}`;
    } catch {
      return 'Validez activa';
    }
  };

  // Síntesis limpia de METAR basada estrictamente en el informe recibido
  const getMetarSynthesis = (report: AirportWeatherReport | null, status: 'loading' | 'ready' | 'error') => {
    if (status !== 'ready') return {
      headline: status === 'loading' ? 'Cargando METAR…' : 'No se pudo consultar METAR.',
      subtitle: status === 'loading' ? 'Consultando la fuente meteorológica.' : 'El servicio no ha respondido. Puedes volver a intentar desde la ficha.',
      icon: 'cloud' as const, observadoEn: '--:-- UTC', original: null as string | null, disponible: false,
    };
    if (!report || report.metar.estado === 'ausente') {
      return {
        headline: 'Parte METAR no disponible.',
        subtitle: 'No hay una observación disponible para este aeródromo.',
        icon: 'cloud' as const,
        observadoEn: '--:-- UTC',
        original: null as string | null,
        disponible: false,
      };
    }

    const raw = (report.metar.sintesis || '').toLowerCase();
    let icon: 'sun' | 'cloud-sun' | 'cloud' | 'cloud-rain' = 'sun';

    if (raw.includes('cavok')) {
      icon = 'cloud';
    } else if (raw.includes('lluvia') || raw.includes('chubasco') || raw.includes('rain') || raw.includes('shra') || raw.includes('tormenta') || raw.includes('nieve')) {
      icon = 'cloud-rain';
    } else if (raw.includes('poco nuboso') || raw.includes('dispersas') || raw.includes('escasas') || raw.includes('intervalos') || raw.includes('few') || raw.includes('sct')) {
      icon = 'cloud-sun';
    } else if (raw.includes('cubierto') || raw.includes('ovc')) {
      icon = 'cloud';
    } else if (raw.includes('nuboso') || raw.includes('fragmentadas') || raw.includes('bkn')) {
      icon = 'cloud';
    } else if (raw.includes('despejado')) {
      icon = 'sun';
    }

    const frases = (report.metar.sintesis || '').split(/(?<=\.)\s+/).filter(Boolean);
    const preferredGroups = (report.metar.grupos || []).filter((group) => /nub|fenómeno|tiempo|viento|visibilidad/i.test(group.titulo));
    const facts = (preferredGroups.length ? preferredGroups : (report.metar.grupos || [])).slice(0, 2).map((group) => /viento/i.test(group.titulo) ? plainWindReading(group.lectura) : group.lectura).filter(Boolean);
    const conciseFact = (value: string) => value.length > 100 ? `${value.slice(0, 97).trimEnd()}…` : value;
    const headline = facts.length ? facts.map(conciseFact).join(' · ') : conciseFact(frases[0] || 'Observación meteorológica registrada.');
    const staleNote = report.metar.estado === 'caducado' ? 'La observación está caducada. ' : '';
    const subtitle = staleNote;

    return {
      headline,
      subtitle,
      icon,
      observadoEn: formatUtcDateTime(report.metar.observado_en),
      original: report.metar.original || null,
      disponible: true,
    };
  };

  // Síntesis limpia de TAF basada estrictamente en el pronóstico recibido
  const getTafSynthesis = (report: AirportWeatherReport | null, status: 'loading' | 'ready' | 'error') => {
    if (status !== 'ready') return {
      headline: status === 'loading' ? 'Cargando TAF…' : 'No se pudo consultar TAF.',
      subtitle: status === 'loading' ? 'Consultando la fuente meteorológica.' : 'El servicio no ha respondido. Puedes volver a intentar desde la ficha.',
      validez: '—', cambios: [] as string[], disponible: false,
    };
    if (!report || report.taf.estado === 'ausente') {
      return {
        headline: 'Pronóstico TAF no disponible.',
        subtitle: 'No hay un pronóstico disponible para este aeródromo.',
        validez: 'Sin validez',
        cambios: [] as string[],
        disponible: false,
      };
    }

    const frases = (report.taf.sintesis || '').split(/(?<=\.)\s+/).filter(Boolean);
    const cambios = report.taf.cambios || [];
    const staleNote = report.taf.estado === 'caducado' ? 'El pronóstico está caducado. ' : '';
    const headline = plainTafEvolution(cambios[0] || frases[0] || 'Pronóstico terminal disponible.');
    const subtitle = staleNote;

    return {
      headline,
      subtitle,
      validez: formatTafValidity(report.taf.valido_desde, report.taf.valido_hasta),
      cambios,
      disponible: true,
    };
  };

  const originMetar = getMetarSynthesis(originReport, originStatus);
  const originTaf = getTafSynthesis(originReport, originStatus);
  const destMetar = getMetarSynthesis(destReport, destStatus);
  const destTaf = getTafSynthesis(destReport, destStatus);

  // Keep every selected route inside the same projection as the coastline.
  const mapBounds = useMemo(() => {
    const points = routeData?.puntos;
    if (!points?.length) return { west: -14, east: 20, north: 55, south: 36 };
    const latitudes = points.map((point) => point.latitud);
    const longitudes = points.map((point) => point.longitud);
    let lonSpan = Math.max(16, Math.max(...longitudes) - Math.min(...longitudes) + 8);
    let latSpan = Math.max(11, Math.max(...latitudes) - Math.min(...latitudes) + 6);
    const aspect = 700 / 380;
    if (lonSpan / latSpan < aspect) lonSpan = latSpan * aspect;
    else latSpan = lonSpan / aspect;
    const lonCenter = (Math.min(...longitudes) + Math.max(...longitudes)) / 2;
    const latCenter = (Math.min(...latitudes) + Math.max(...latitudes)) / 2;
    return {
      west: lonCenter - lonSpan / 2,
      east: lonCenter + lonSpan / 2,
      north: latCenter + latSpan / 2,
      south: latCenter - latSpan / 2,
    };
  }, [routeData]);

  // Projected Natural Earth coastlines for the selected route
  const summaryCoastlines = useMemo(() => {
    const paths: string[] = [];
    const width = 700;
    const height = 380;
    const bounds = mapBounds;

    for (const feature of (earthData as any).features || []) {
      const geom = feature.geometry;
      const polygons = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      for (const poly of polygons) {
        const ring = poly[0];
        let d = '';
        let hasInBounds = false;
        for (let i = 0; i < ring.length; i++) {
          const lon = ring[i][0];
          const lat = ring[i][1];
          if (lon >= bounds.west - 3 && lon <= bounds.east + 3 && lat >= bounds.south - 3 && lat <= bounds.north + 3) {
            hasInBounds = true;
          }
          const x = ((lon - bounds.west) / (bounds.east - bounds.west)) * width;
          const y = ((bounds.north - lat) / (bounds.north - bounds.south)) * height;
          if (i === 0) d += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
          else d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        if (hasInBounds && d.length > 20) {
          paths.push(d + ' Z');
        }
      }
    }
    return paths;
  }, [mapBounds]);

  // Proyección geodésica WGS84 sobre el mapa europeo basada estrictamente en routeData.puntos
  const projectedRoute = useMemo(() => {
    if (!routeData || !routeData.puntos || routeData.puntos.length === 0) return null;
    const bounds = mapBounds;
    const width = 700;
    const height = 380;

    const project = (lat: number, lon: number) => ({
      x: ((lon - bounds.west) / (bounds.east - bounds.west)) * width,
      y: ((bounds.north - lat) / (bounds.north - bounds.south)) * height,
    });

    const pts = routeData.puntos.map((p, idx) => ({
      ...p,
      isOrigin: idx === 0,
      isDest: idx === routeData.puntos.length - 1,
      ...project(p.latitud, p.longitud),
    }));

    const pathD = pts.reduce((acc, p, idx) => {
      return `${acc} ${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    }, '');

    const keyWaypoints = [pts[0], pts[pts.length - 1]];

    return {
      pathD,
      origin: pts[0],
      destination: pts[pts.length - 1],
      keyWaypoints,
    };
  }, [routeData, mapBounds]);

  // Render weather icon helper
  const renderWeatherIcon = (type: string, isBig = true) => {
    const size = isBig ? 'w-10 h-10' : 'w-4 h-4';
    switch (type) {
      case 'cloud-rain':
        return <CloudRain className={`${size} text-blue-500`} />;
      case 'cloud':
        return <Cloud className={`${size} text-slate-500`} />;
      case 'cloud-sun':
        return <CloudSun className={`${size} text-amber-500`} />;
      case 'sun':
      default:
        return <Sun className={`${size} text-amber-500`} />;
    }
  };

  return (
    <div className="w-full flex flex-col gap-5">
      <section className="w-full bg-white border border-[#D9E3F0] rounded-2xl px-4 py-2.5 shadow-xs flex items-center justify-between flex-wrap gap-2">
        <span className="text-xs font-semibold text-[#10284E]">Ruta {originIcao} → {destinationIcao}</span>
        {/* Route Stats */}
        {routeData && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-aero text-[#5D6F8A]">
            <div>
              <span>Distancia: </span>
              <strong className="text-[#10284E]">{routeData.distancia_total_nm.toFixed(0)} NM</strong>
            </div>
            <span>•</span>
            <div>
              <span>Tiempo: </span>
              <strong className="text-[#10284E]">
                {Math.floor(routeData.duracion_minutos / 60)}h {Math.round(routeData.duracion_minutos % 60)}m
              </strong>
            </div>
            <span>•</span>
            <div>
              <span>Crucero: </span>
              <strong className="text-[#255EA8]">
                {routeData.fl ? `FL${routeData.fl}` : `FL${Math.round(routeData.altitud_crucero_pies / 100)}`}
              </strong>
            </div>
          </div>
        )}
      </section>

      {/* Main 2-Column Split matching resumen-meteorologico-v2.png */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Clean Synthesized Airport Weather Cards (6 cols) */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold text-[#10284E] flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="whitespace-nowrap">Condiciones actuales</span>
              <span className="text-xs font-normal text-[#5D6F8A]">
                Lectura sencilla de las condiciones y su evolución prevista
              </span>
            </h2>
          </div>

          {[
            { icao: originIcao, report: originReport, metar: originMetar, taf: originTaf },
            { icao: destinationIcao, report: destReport, metar: destMetar, taf: destTaf },
          ].map(({ icao, report, metar, taf }) => (
            <article key={icao} className="bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-4">
              <header className="flex items-center justify-between gap-3 border-b border-[#D9E3F0] pb-3">
                <div>
                  <h3 className="font-bold text-[#10284E]">{report?.aeropuerto.nombre || icao}</h3>
                  <p className="text-xs text-[#5D6F8A]">{icao}</p>
                </div>
                <button onClick={() => onSelectAirportDetail(icao)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#255EA8] hover:text-[#10284E]">
                  Ver ficha <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </header>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <section className="flex flex-col gap-2" aria-label={`Observación METAR de ${icao}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#255EA8]">METAR</span>
                    <span className="text-[#5D6F8A]">{metar.observadoEn}</span>
                  </div>
                  {report?.origen_consulta === 'cache' && <p className="text-[11px] text-[#5D6F8A]">{report.aviso?.toLowerCase().includes('no se ha podido consultar') ? 'Última información disponible' : 'Dato consultado'}{report.consultado_en ? ` · consulta ${formatUtcDateTime(report.consultado_en)}` : ''}</p>}
                  <div className="flex items-start gap-3">
                    {metar.disponible && renderWeatherIcon(metar.icon, false)}
                    <div>
                      <p className="text-sm font-semibold text-[#10284E] leading-snug">{metar.headline}</p>
                      {metar.subtitle && <p className="mt-1 text-xs text-[#5D6F8A] leading-relaxed">{metar.subtitle}</p>}
                    </div>
                  </div>
                </section>
                <section className="flex flex-col gap-2 border-t sm:border-t-0 sm:border-l border-[#D9E3F0] sm:pl-4 pt-3 sm:pt-0" aria-label={`Pronóstico TAF de ${icao}`}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#255EA8]">Próximas horas · TAF</span>
                    <span className="text-[#5D6F8A]">{taf.validez}</span>
                  </div>
                  {report?.origen_consulta === 'cache' && <p className="text-[11px] text-[#5D6F8A]">{report.aviso?.toLowerCase().includes('no se ha podido consultar') ? 'Última información disponible' : 'Pronóstico consultado'}{report.taf.emitido_en ? ` · emitido ${formatUtcDateTime(report.taf.emitido_en)}` : ''}{report.consultado_en ? ` · consulta ${formatUtcDateTime(report.consultado_en)}` : ''}</p>}
                  <p className="text-sm font-semibold text-[#10284E] leading-snug">{taf.headline}</p>
                  {taf.subtitle && <p className="text-xs text-[#5D6F8A] leading-relaxed">{taf.subtitle}</p>}
                </section>
              </div>
            </article>
          ))}
        </div>
        {/* RIGHT COLUMN: Dated Episode, High-Fidelity Synoptic Map & 2D Profile Curtain (6 cols) */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#255EA8]" />
              <h2 className="text-base font-bold text-[#10284E]">Episodio fechado</h2>
              <div className="flex items-center gap-1.5 text-xs font-mono-aero font-semibold bg-white border border-[#D9E3F0] px-3 py-1 rounded-xl text-[#10284E] shadow-2xs">
                <span>2 nov 2023 · salida 12:00 UTC</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#255EA8] bg-[#EBF3FB] border border-[#255EA8]/20 px-3 py-1 rounded-full font-medium">
              <Info className="w-3.5 h-3.5" />
              <span>Escenario histórico para análisis</span>
            </div>
          </div>

          {/* Route Map Card with Floating Layer Selectors */}
          <div className="bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#5D6F8A] uppercase tracking-wider">Ruta</span>
                <span className="font-mono-aero text-xs font-bold px-2.5 py-0.5 rounded bg-[#255EA8] text-white">
                  {originIcao}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#5D6F8A]" />
                <span className="font-mono-aero text-xs font-bold px-2.5 py-0.5 rounded bg-[#255EA8] text-white">
                  {destinationIcao}
                </span>
              </div>

              <button
                onClick={onNavigateToSynoptic}
                className="text-xs font-semibold text-[#255EA8] hover:text-[#10284E] flex items-center gap-1"
              >
                <span>Abrir mapa completo</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {/* European Geodesic Route Map Canvas */}
            <div className="relative w-full h-72 bg-[#DDE9F8] rounded-xl border border-[#D9E3F0] overflow-hidden select-none">
              <svg viewBox="0 0 700 380" className="w-full h-full">
                {/* Ocean Backdrop */}
                <rect width="700" height="380" fill="#CCE0F5" />

                {/* Real Natural Earth Coastlines */}
                <g fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" strokeLinejoin="round">
                  {summaryCoastlines.map((pathStr, idx) => (
                    <path key={idx} d={pathStr} />
                  ))}
                </g>

                {/* Geodesic Route & Waypoints calculated dynamically from WGS84 trajectory */}
                {projectedRoute ? (
                  <>
                    <path
                      d={projectedRoute.pathD}
                      stroke="#1D4ED8"
                      strokeWidth="3.5"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {projectedRoute.keyWaypoints.map((wp) => (
                      <g key={`${wp.nombre}-${wp.x}-${wp.y}`}>
                        <circle
                          cx={wp.x}
                          cy={wp.y}
                          r={wp.isOrigin || wp.isDest ? '5' : '3'}
                          fill="#FFFFFF"
                          stroke="#1D4ED8"
                          strokeWidth={wp.isOrigin || wp.isDest ? '2.5' : '1.5'}
                        />
                        <text
                          x={wp.x + 8}
                          y={wp.y + 3.5}
                          fontSize={wp.isOrigin || wp.isDest ? '11' : '8.5'}
                          fontWeight="bold"
                          fontFamily="IBM Plex Mono"
                          fill="#10284E"
                        >
                          {wp.nombre}
                        </text>
                      </g>
                    ))}
                  </>
                ) : (
                  <text x="350" y="190" textAnchor="middle" fill="#5D6F8A" fontSize="12" fontFamily="IBM Plex Mono">
                    {routeStatus === 'loading' ? 'Calculando ruta geodésica WGS84…' : routeStatus === 'error' ? 'No se pudo calcular la ruta del episodio' : 'Ruta no disponible'}
                  </text>
                )}
              </svg>

            </div>

            {/* Vertical Profile Curtain (Bottom) */}
            <VerticalProfileCurtain
              routeData={routeData}
              originIcao={originIcao}
              destinationIcao={destinationIcao}
              progressRatio={0}
              variableName="Perfil vertical"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
