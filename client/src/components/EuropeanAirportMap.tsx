import React, { useState, useMemo, useRef, useEffect } from 'react';
import earthData from '../data/earth.json';
import airportsData from '../data/airports.json';
import { Search, Layers, X, Plus, Minus, LocateFixed, Maximize2, Minimize2 } from 'lucide-react';

interface EuropeanAirportMapProps {
  onSelectAirport: (icao: string) => void;
  selectedIcao?: string;
  className?: string;
}

interface AirportItem {
  oaci: string;
  nombre: string;
  ciudad?: string;
  pais?: string;
  iso_pais?: string;
  latitud: number;
  longitud: number;
  elevacion_ft?: number;
  tipo?: string;
}

// Bounding box for Europe projection
const BOUNDS = {
  north: 72,
  south: 28,
  west: -25,
  east: 46,
};

export const EuropeanAirportMap: React.FC<EuropeanAirportMapProps> = ({
  onSelectAirport,
  selectedIcao,
  className = '',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('ALL');
  const [activeAirport, setActiveAirport] = useState<AirportItem | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  // Cast candidate airports
  const allAirports: AirportItem[] = useMemo(() => {
    const list = (airportsData as any).aeropuertos || [];
    return list;
  }, []);

  // Filtered list
  const filteredAirports = useMemo(() => {
    return allAirports.filter((apt) => {
      if (selectedCountry !== 'ALL' && apt.pais !== selectedCountry) {
        return false;
      }
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        apt.oaci.toLowerCase().includes(q) ||
        apt.nombre.toLowerCase().includes(q) ||
        (apt.ciudad && apt.ciudad.toLowerCase().includes(q))
      );
    });
  }, [allAirports, searchQuery, selectedCountry]);

  // Countries for filter pills
  const countries = useMemo(() => {
    const set = new Set<string>();
    allAirports.forEach((a) => {
      if (a.pais) set.add(a.pais);
    });
    return Array.from(set).sort();
  }, [allAirports]);

  // Map coordinates projection: Equirectangular within Europe bounds
  const project = (lat: number, lon: number, width: number, height: number) => {
    const x = ((lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west)) * width;
    const y = ((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south)) * height;
    return { x, y };
  };

  // Convert Earth GeoJSON to SVG paths
  const coastlinePaths = useMemo(() => {
    const paths: string[] = [];
    const width = 1000;
    const height = 700;

    for (const feature of (earthData as any).features || []) {
      const geom = feature.geometry;
      const polygons = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      for (const poly of polygons) {
        const ring = poly[0];
        let d = '';
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          const { x, y } = project(lat, lon, width, height);
          if (d === '') d += `M ${x.toFixed(1)} ${y.toFixed(1)}`;
          else d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
        }
        if (d) paths.push(`${d} Z`);
      }
    }
    return paths;
  }, []);

  const zoomAt = (nextZoom: number, clientX?: number, clientY?: number) => {
    const svg = svgRef.current;
    const bounded = Math.max(1, Math.min(8, nextZoom));
    if (!svg || bounded === zoom) return;
    const rect = svg.getBoundingClientRect();
    const px = clientX === undefined ? rect.width / 2 : clientX - rect.left;
    const py = clientY === undefined ? rect.height / 2 : clientY - rect.top;
    const sx = (px / rect.width) * 1000;
    const sy = (py / rect.height) * 700;
    const ratio = bounded / zoom;
    setPan({
      x: sx - 500 - (sx - 500 - pan.x) * ratio,
      y: sy - 350 - (sy - 350 - pan.y) * ratio,
    });
    setZoom(bounded);
  };

  const resetMap = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  useEffect(() => {
    if (expanded) {
      previousFocus.current = document.activeElement as HTMLElement | null;
      svgRef.current?.focus();
    } else if (previousFocus.current) {
      previousFocus.current.focus();
      previousFocus.current = null;
    }
  }, [expanded]);

  const handleExpandedKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setExpanded(false);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
    )).filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleMapKeyDown = (event: React.KeyboardEvent<SVGSVGElement>) => {
    const step = 42 / zoom;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomAt(zoom * 1.25); }
    else if (event.key === '-') { event.preventDefault(); zoomAt(zoom / 1.25); }
    else if (event.key === '0' || event.key === 'Home') { event.preventDefault(); resetMap(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); setPan((p) => ({ ...p, x: p.x + step })); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); setPan((p) => ({ ...p, x: p.x - step })); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setPan((p) => ({ ...p, y: p.y + step })); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); setPan((p) => ({ ...p, y: p.y - step })); }
  };

  return (
    <div
      ref={containerRef}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? 'Mapa europeo ampliado' : undefined}
      onKeyDown={expanded ? handleExpandedKeyDown : undefined}
      className={`${expanded ? 'fixed inset-0 z-[100] h-dvh w-screen rounded-none' : 'relative h-[min(78vh,780px)] min-h-[480px] rounded-2xl'} w-full bg-[#dce9eb] border border-[#b9ccd0] overflow-hidden flex flex-col shadow-sm ${className}`}
    >
      {/* Search & Filter Toolbar Header */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Search Input Box */}
        <div className="relative flex items-center gap-2 bg-white/95 px-3 py-2 rounded-xl border border-[#c9d8e7] shadow-sm pointer-events-auto w-full sm:w-80">
          <Search className="w-4 h-4 text-[#5D6F8A]" />
          <input
            type="text"
            aria-label="Buscar aeropuertos por OACI, ciudad o nombre"
            placeholder="Buscar por OACI, ciudad o nombre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs text-[#10284E] bg-transparent outline-none placeholder:text-[#5D6F8A]"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              aria-label="Borrar búsqueda"
              className="text-xs text-[#5D6F8A] hover:text-[#10284E]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {searchQuery.trim() && (
            <div className="absolute top-full left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-xl border border-[#c9d8e7] bg-white shadow-lg" role="status">
              {filteredAirports.length ? filteredAirports.slice(0, 30).map((apt) => (
                <button key={apt.oaci} type="button" onClick={() => { onSelectAirport(apt.oaci); setSearchQuery(''); }} className="flex w-full items-center gap-2 border-b border-[#edf2f7] px-3 py-2 text-left text-xs text-[#10284E] hover:bg-[#edf4fa] focus-visible:bg-[#edf4fa]">
                  <strong className="font-mono-aero">{apt.oaci}</strong><span className="truncate">{apt.nombre}</span>
                </button>
              )) : <p className="px-3 py-2 text-xs text-[#5D6F8A]">Sin coincidencias en el catálogo.</p>}
              {filteredAirports.length > 30 && <p className="px-3 py-2 text-[11px] text-[#5D6F8A]">Mostrando 30 de {filteredAirports.length}; concreta la búsqueda.</p>}
            </div>
          )}
        </div>

        {/* Airport counter and Country selector */}
        <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl border border-[#D9E3F0] shadow-sm pointer-events-auto">
          <Layers className="w-3.5 h-3.5 text-[#255EA8]" />
          <span className="text-xs font-semibold text-[#10284E]">
            {filteredAirports.length} {filteredAirports.length === 1 ? 'aeropuerto' : 'aeropuertos'}
          </span>
          <span className="text-[#D9E3F0]">|</span>
          <select
            aria-label="Filtrar por país"
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
            className="text-xs text-[#10284E] bg-transparent outline-none font-medium cursor-pointer"
          >
            <option value="ALL">Toda Europa</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <button
        type="button"
        onClick={() => { setExpanded((value) => !value); }}
        aria-label={expanded ? 'Salir del mapa grande' : 'Ver mapa grande'}
        title={expanded ? 'Salir del mapa grande (Esc)' : 'Ver mapa grande'}
        className="absolute right-3 top-[4.6rem] z-20 flex h-10 items-center gap-2 rounded-xl border border-[#b9ccd0] bg-white/95 px-3 text-xs font-semibold text-[#173b4c] shadow-md hover:bg-[#edf4f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#255EA8]"
      >
        {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        <span>{expanded ? 'Salir de mapa grande' : 'Ver mapa grande'}</span>
      </button>

      {/* Interactive Map SVG */}
      <div className="relative w-full h-full">
        <svg
          ref={svgRef}
          viewBox="0 0 1000 700"
          className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
          role="application"
          tabIndex={0}
          aria-label={`Mapa interactivo de aeropuertos europeos; ${filteredAirports.length} coinciden con los filtros. Usa las flechas para desplazarte, más y menos para cambiar el zoom y cero para restablecer.`}
          onKeyDown={handleMapKeyDown}
          onWheel={(e) => { e.preventDefault(); zoomAt(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); }}
          onPointerDown={(e) => { if (e.button !== 0 || (e.target as Element).closest('[data-airport-marker]')) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }; }}
          onPointerMove={(e) => { if (drag.current) { const rect = e.currentTarget.getBoundingClientRect(); setPan({ x: drag.current.panX + ((e.clientX - drag.current.x) / rect.width) * 1000, y: drag.current.panY + ((e.clientY - drag.current.y) / rect.height) * 700 }); } }}
          onPointerUp={() => { drag.current = null; }}
          onClick={(e) => { if (!(e.target as Element).closest('[data-airport-marker]')) setActiveAirport(null); }}
        >
          <defs>
            <linearGradient id="seaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EBF3FB" />
              <stop offset="100%" stopColor="#E2EDF8" />
            </linearGradient>
          </defs>

          {/* Sea background */}
          <rect width="1000" height="700" fill="#dce9eb" />

          <g transform={`translate(${pan.x} ${pan.y}) translate(500 350) scale(${zoom}) translate(-500 -350)`}>

            {/* Subtle grid lines (parallels & meridians) */}
            {[35, 45, 55, 65].map((lat) => {
              const { y } = project(lat, 0, 1000, 700);
              return (
                <line
                  key={`lat-${lat}`}
                  x1="0"
                  y1={y}
                  x2="1000"
                  y2={y}
                  stroke="#b9ced0"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
              );
            })}
            {[-20, -10, 0, 10, 20, 30].map((lon) => {
              const { x } = project(50, lon, 1000, 700);
              return (
                <line
                  key={`lon-${lon}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="700"
                  stroke="#b9ced0"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
              );
            })}

            {/* Land polygons / coastlines */}
            {coastlinePaths.map((d, i) => (
              <path
                key={i}
                d={d}
                fill="#f1f0e8"
                stroke="#9db4ae"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            ))}

            {/* Regular Airport Pins */}
            {filteredAirports.map((apt) => {
              const { x, y } = project(apt.latitud, apt.longitud, 1000, 700);
              if (x < 0 || x > 1000 || y < 0 || y > 700) return null;

              const isSelected = selectedIcao === apt.oaci;
              return (
                <g
                  key={apt.oaci}
                  data-airport-marker
                  className="cursor-pointer"
                  onClick={(event) => { event.stopPropagation(); setActiveAirport(apt); }}
                >
                  <circle cx={x} cy={y} r={11 / zoom} fill="transparent" />
                  <circle cx={x} cy={y} r={(isSelected ? 8 : 3.7) / zoom} fill={isSelected ? '#bf5b37' : '#1c5870'} stroke="#fff" strokeWidth={isSelected ? 2 : 0.8} opacity={isSelected ? 1 : 0.78} className="pointer-events-none" />
                  <title>{`${apt.oaci} · ${apt.nombre}${apt.ciudad ? `, ${apt.ciudad}` : ''}`}</title>
                </g>
              );
            })}
          </g>
        </svg>

        <div className="absolute right-3 top-28 z-20 flex flex-col overflow-hidden rounded-xl border border-[#b9ccd0] bg-white/95 shadow-md" aria-label="Controles del mapa">
          <button type="button" onClick={() => zoomAt(zoom * 1.3)} aria-label="Ampliar mapa" title="Ampliar (+)" className="grid h-10 w-10 place-items-center text-[#173b4c] hover:bg-[#edf4f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#255EA8]"><Plus size={18} /></button>
          <button type="button" onClick={() => zoomAt(zoom / 1.3)} aria-label="Reducir mapa" title="Reducir (−)" className="grid h-10 w-10 place-items-center border-t border-[#d5e0de] text-[#173b4c] hover:bg-[#edf4f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#255EA8]"><Minus size={18} /></button>
          <button type="button" onClick={resetMap} aria-label="Restablecer mapa" title="Restablecer vista (0)" className="grid h-10 w-10 place-items-center border-t border-[#d5e0de] text-[#173b4c] hover:bg-[#edf4f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#255EA8]"><LocateFixed size={17} /></button>
        </div>

        {/* Stable selection card: a marker click opens it, then the button opens the ficha. */}
        {activeAirport && (
          <div
            className="absolute z-30 left-3 bottom-14 max-w-[calc(100%-1.5rem)]"
          >
            <div className="w-64 max-w-full bg-white/95 backdrop-blur-md border border-[#D9E3F0] rounded-xl p-3 shadow-lg flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="overflow-hidden">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-aero font-bold text-sm text-[#10284E]">
                      {activeAirport.oaci}
                    </span>
                  </div>
                  <div className="text-xs text-[#5D6F8A] font-medium truncate">
                    {activeAirport.ciudad ? `${activeAirport.ciudad}, ` : ''}
                    {activeAirport.pais}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 text-[11px] pt-1 border-t border-[#D9E3F0]">
                <div>
                  <span className="text-[#5D6F8A]">Elevación:</span>{' '}
                  <span className="font-mono-aero font-semibold text-[#10284E]">
                    {activeAirport.elevacion_ft ?? '--'} ft
                  </span>
                </div>
                <div>
                  <span className="text-[#5D6F8A]">Pistas catalogadas:</span>{' '}
                  <span className="font-mono-aero font-semibold text-[#10284E]">
                    {(activeAirport as any).pistas?.length ?? '--'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => onSelectAirport(activeAirport.oaci)}
                className="w-full mt-1 py-1.5 px-2 bg-[#255EA8] hover:bg-[#10284E] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-xs"
              >
                <span>Ver aeropuerto</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Hint */}
      <div className="absolute bottom-2 left-3 right-3 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#405b76] bg-white/95 px-3 py-1.5 rounded-lg border border-[#c9d8e7]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#245a82]" aria-hidden="true" />
          <span>Aeropuertos del catálogo</span>
          <span className="w-2 h-2 rounded-full bg-[#cb6732]" aria-hidden="true" />
          <span>Seleccionado</span>
        </div>
      </div>
    </div>
  );
};
