import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import type { GridFieldResponse, RouteWaypoint } from '../api/client';
import { decodeBase64Float32 } from '../api/client';
import earthData from '../data/earth.json';
import { ColorScale } from './ColorScale';

interface SynopticCanvasProps {
  field: GridFieldResponse | null;
  contourField?: GridFieldResponse | null;
  uComponent?: GridFieldResponse | null;
  vComponent?: GridFieldResponse | null;
  showBaseColor?: boolean;
  showVectors?: boolean;
  showContours?: boolean;
  waypoints?: RouteWaypoint[];
  flightProgressRatio?: number;
  onPointInspected?: (info: { lat: number; lon: number; value: number | null; dirDeg: number | null }) => void;
  className?: string;
}

// Fixed color stops matching AeroLab specification
const COLOR_STOPS: Record<string, [number, number, number][]> = {
  velocidad_viento: [[54, 144, 220], [57, 198, 205], [92, 207, 120], [249, 218, 65], [246, 139, 48], [190, 35, 52]],
  viento_10m: [[54, 144, 220], [57, 198, 205], [92, 207, 120], [249, 218, 65], [246, 139, 48]],
  temperatura: [[37, 94, 168], [245, 248, 252], [180, 35, 24]],
  temperatura_2m: [[37, 94, 168], [245, 248, 252], [180, 35, 24]],
  humedad: [[245, 248, 252], [160, 215, 210], [0, 127, 122]],
  geopotencial: [[245, 248, 252], [100, 140, 190], [16, 40, 78]],
  nubosidad: [[255, 255, 255], [180, 195, 215], [93, 111, 138]],
  precipitacion: [[245, 248, 252], [37, 94, 168], [16, 40, 78]],
  msl: [[245, 248, 252], [200, 215, 235], [16, 40, 78]],
};

function sampleColor(variable: string, ratio: number): [number, number, number] {
  const stops = COLOR_STOPS[variable] || COLOR_STOPS.velocidad_viento;
  const t = Math.max(0, Math.min(1, ratio));
  const segment = (stops.length - 1) * t;
  const idx = Math.min(stops.length - 2, Math.floor(segment));
  const local = segment - idx;
  const c1 = stops[idx];
  const c2 = stops[idx + 1];
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * local),
    Math.round(c1[1] + (c2[1] - c1[1]) * local),
    Math.round(c1[2] + (c2[2] - c1[2]) * local),
  ];
}

export const SynopticCanvas: React.FC<SynopticCanvasProps> = ({
  field,
  contourField,
  uComponent,
  vComponent,
  showBaseColor = true,
  showVectors = true,
  showContours = true,
  waypoints = [],
  flightProgressRatio = 0,
  onPointInspected,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reticle, setReticle] = useState<{ colRatio: number; rowRatio: number } | null>(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(null);
  const draggedRef = useRef(false);
  const fieldHour = field && typeof field.hora === 'number'
    ? field.hora
    : field && Number.isFinite(Date.parse(String(field.hora)))
      ? new Date(String(field.hora)).getUTCHours()
      : null;

  // Decoded buffers
  const gridValues = useMemo(() => decodeBase64Float32(field?.valores_b64), [field?.valores_b64]);
  const contourValues = useMemo(() => decodeBase64Float32(contourField?.valores_b64), [contourField?.valores_b64]);
  const uValues = useMemo(() => decodeBase64Float32(uComponent?.componente_u_b64 || uComponent?.valores_b64 || field?.componente_u_b64), [uComponent, field]);
  const vValues = useMemo(() => decodeBase64Float32(vComponent?.componente_v_b64 || vComponent?.valores_b64 || field?.componente_v_b64), [vComponent, field]);

  // Bounds
  const bounds = useMemo(() => {
    if (field && field.filas > 1) {
      return {
        north: field.latitud_norte,
        south: field.latitud_norte + field.latitud_paso * (field.filas - 1),
        west: field.longitud_oeste,
        east: field.longitud_oeste + field.longitud_paso * (field.columnas - 1),
      };
    }
    return { north: 72, south: 28, west: -25, east: 42 };
  }, [field]);

  // Coastlines filtered
  const coastRings = useMemo(() => {
    const rings: number[][][] = [];
    for (const feat of (earthData as any).features || []) {
      const g = feat.geometry;
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
      for (const p of polys) {
        const ring = p[0];
        if (ring.some(([lon, lat]: [number, number]) => lon >= bounds.west - 5 && lon <= bounds.east + 5 && lat <= bounds.north + 5 && lat >= bounds.south - 5)) {
          rings.push(ring);
        }
      }
    }
    return rings;
  }, [bounds]);

  // Coordinate projections
  const project = (lat: number, lon: number, width: number, height: number) => {
    const x = ((lon - bounds.west) / (bounds.east - bounds.west)) * width;
    const y = ((bounds.north - lat) / (bounds.north - bounds.south)) * height;
    return { x, y };
  };

  const unproject = (xNorm: number, yNorm: number) => {
    const lon = bounds.west + xNorm * (bounds.east - bounds.west);
    const lat = bounds.north - yNorm * (bounds.north - bounds.south);
    return { lat, lon };
  };

  // Sample grid value at lat/lon
  const sampleGrid = (lat: number, lon: number): number | null => {
    if (!field || !gridValues) return null;
    const { filas, columnas, latitud_norte, latitud_paso, longitud_oeste, longitud_paso } = field;
    const col = (lon - longitud_oeste) / longitud_paso;
    const row = (lat - latitud_norte) / latitud_paso;
    const c0 = Math.floor(col);
    const r0 = Math.floor(row);
    if (c0 < 0 || c0 >= columnas - 1 || r0 < 0 || r0 >= filas - 1) return null;

    const val = gridValues[r0 * columnas + c0];
    return Number.isFinite(val) ? val : null;
  };

  // Sample wind direction
  const sampleWindDir = (lat: number, lon: number): number | null => {
    if (!field || !uValues || !vValues) return null;
    const { filas, columnas, latitud_norte, latitud_paso, longitud_oeste, longitud_paso } = field;
    const c0 = Math.floor((lon - longitud_oeste) / longitud_paso);
    const r0 = Math.floor((lat - latitud_norte) / latitud_paso);
    if (c0 < 0 || c0 >= columnas - 1 || r0 < 0 || r0 >= filas - 1) return null;

    const u = uValues[r0 * columnas + c0];
    const v = vValues[r0 * columnas + c0];
    if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
    const rad = Math.atan2(-u, -v);
    let deg = Math.round((rad * 180) / Math.PI);
    if (deg < 0) deg += 360;
    return deg;
  };

  // Render Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 + view.x, height / 2 + view.y);
    ctx.scale(view.zoom, view.zoom);
    ctx.translate(-width / 2, -height / 2);

    // 1. Base Field Colors
    if (showBaseColor && field && gridValues) {
      const { filas, columnas, minimo, maximo, variable } = field;
      const offscreen = document.createElement('canvas');
      offscreen.width = columnas;
      offscreen.height = filas;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        const imgData = offCtx.createImageData(columnas, filas);
        const data = imgData.data;
        const range = maximo - minimo || 1;

        for (let i = 0; i < gridValues.length; i++) {
          const val = gridValues[i];
          const px = i * 4;
          if (!Number.isFinite(val)) {
            data[px + 3] = 0; // Transparent
            continue;
          }
          const ratio = (val - minimo) / range;
          const [r, g, b] = sampleColor(variable, ratio);
          data[px] = r;
          data[px + 1] = g;
          data[px + 2] = b;
          data[px + 3] = 210; // Semi-transparent overlay
        }
        offCtx.putImageData(imgData, 0, 0);

        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(offscreen, 0, 0, width, height);
      }
    } else {
      // Solid clean background
      ctx.fillStyle = '#EBF3FB';
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Coastline polygons
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#64748B';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';

    for (const ring of coastRings) {
      ctx.beginPath();
      for (let i = 0; i < ring.length; i++) {
        const [lon, lat] = ring[i];
        const { x, y } = project(lat, lon, width, height);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // 3. Isolines of the selected, separately sourced scalar field.
    const sameGrid = field && contourField && field.filas === contourField.filas
      && field.columnas === contourField.columnas
      && field.latitud_norte === contourField.latitud_norte
      && field.latitud_paso === contourField.latitud_paso
      && field.longitud_oeste === contourField.longitud_oeste
      && field.longitud_paso === contourField.longitud_paso;
    if (showContours && sameGrid && contourValues) {
      const { filas, columnas, minimo, maximo } = contourField;
      const range = maximo - minimo;
      if (range > 0 && contourValues.length >= filas * columnas) {
        ctx.strokeStyle = 'rgba(12, 38, 67, 0.30)';
        ctx.lineWidth = 0.7;
        const dx = width / (columnas - 1);
        const dy = height / (filas - 1);
        ctx.beginPath();
        for (let band = 1; band < 6; band++) {
          const threshold = minimo + (range * band) / 6;
          for (let row = 0; row < filas - 1; row++) {
            for (let col = 0; col < columnas - 1; col++) {
              const a = contourValues[row * columnas + col];
              const b = contourValues[row * columnas + col + 1];
              const c = contourValues[(row + 1) * columnas + col + 1];
              const d = contourValues[(row + 1) * columnas + col];
              if (![a, b, c, d].every(Number.isFinite)) continue;
              const x = col * dx;
              const y = row * dy;
              const crossings: Array<[number, number]> = [];
              const edge = (v1: number, v2: number, x1: number, y1: number, x2: number, y2: number) => {
                if ((v1 < threshold) === (v2 < threshold)) return;
                const t = (threshold - v1) / (v2 - v1);
                crossings.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
              };
              edge(a, b, x, y, x + dx, y);
              edge(b, c, x + dx, y, x + dx, y + dy);
              edge(c, d, x + dx, y + dy, x, y + dy);
              edge(d, a, x, y + dy, x, y);
              for (let i = 0; i + 1 < crossings.length; i += 2) {
                ctx.moveTo(...crossings[i]);
                ctx.lineTo(...crossings[i + 1]);
              }
            }
          }
        }
        ctx.stroke();
      }
    }

    // 4. Wind Stream Vectors
    if (showVectors && field && uValues && vValues) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;

      const step = 9; // Legible density over Europe
      for (let r = step; r < field.filas - step; r += step) {
        for (let c = step; c < field.columnas - step; c += step) {
          const idx = r * field.columnas + c;
          const u = uValues[idx];
          const v = vValues[idx];
          if (!Number.isFinite(u) || !Number.isFinite(v)) continue;

          const mag = Math.hypot(u, v);
          if (mag < 2) continue; // Skip calm air

          const lat = field.latitud_norte + r * field.latitud_paso;
          const lon = field.longitud_oeste + c * field.longitud_paso;
          const { x, y } = project(lat, lon, width, height);

          // Draw streamline arrow
          const len = Math.min(18, Math.max(6, mag * 0.4));
          const angle = Math.atan2(-v, u);
          const x2 = x + Math.cos(angle) * len;
          const y2 = y + Math.sin(angle) * len;

          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          // Arrow head
          ctx.beginPath();
          ctx.arc(x2, y2, 1.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 5. Route Overlay
    if (waypoints.length > 0) {
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#255EA8';
      ctx.setLineDash([]);

      waypoints.forEach((wp, idx) => {
        const { x, y } = project(wp.latitud, wp.longitud, width, height);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Only endpoints are named: intermediate points are samples, not aerodromes.
      [waypoints[0], waypoints[waypoints.length - 1]].forEach((wp) => {
        const { x, y } = project(wp.latitud, wp.longitud, width, height);
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#255EA8';
        ctx.stroke();

        ctx.font = 'bold 10px IBM Plex Mono, monospace';
        ctx.fillStyle = '#10284E';
        ctx.fillText(wp.nombre, x + 6, y + 3);
      });

      // Aircraft Marker
      if (waypoints.length > 1 && flightProgressRatio >= 0 && flightProgressRatio <= 1) {
        const position = flightProgressRatio * (waypoints.length - 1);
        const targetIdx = Math.min(waypoints.length - 2, Math.floor(position));
        const fraction = position - targetIdx;
        const start = waypoints[targetIdx];
        const end = waypoints[targetIdx + 1];
        const { x, y } = project(
          start.latitud + (end.latitud - start.latitud) * fraction,
          start.longitud + (end.longitud - start.longitud) * fraction,
          width, height,
        );

        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#10284E';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Little plane icon
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(2, -1);
        ctx.lineTo(6, 0);
        ctx.lineTo(2, 1);
        ctx.lineTo(1, 4);
        ctx.lineTo(0, 4);
        ctx.lineTo(-1, 4);
        ctx.lineTo(-2, 1);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-2, -1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Reticle cursor
    if (reticle) {
      const rx = reticle.colRatio * width;
      const ry = reticle.rowRatio * height;

      ctx.strokeStyle = '#10284E';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);

      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, height);
      ctx.moveTo(0, ry);
      ctx.lineTo(width, ry);
      ctx.stroke();
      ctx.setLineDash([]);

      // Circle target
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();

    // Keep the geographic scale anchored while the map is zoomed or panned.
    // Distance is valid along the 50° N parallel for this equirectangular view.
    const scalePixels = 500 / (111.32 * Math.cos(50 * Math.PI / 180)) * width / (bounds.east - bounds.west) * view.zoom;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fillRect(14, height - 50, scalePixels + 28, 38);
    ctx.fillStyle = '#10284E';
    ctx.font = '12px IBM Plex Mono, monospace';
    ctx.fillText('≈ 500 km · 50° N', 22, height - 31);
    ctx.strokeStyle = '#10284E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, height - 20);
    ctx.lineTo(22 + scalePixels, height - 20);
    ctx.moveTo(22, height - 24);
    ctx.lineTo(22, height - 16);
    ctx.moveTo(22 + scalePixels, height - 24);
    ctx.lineTo(22 + scalePixels, height - 16);
    ctx.stroke();
  }, [
    field,
    gridValues,
    contourField,
    contourValues,
    uValues,
    vValues,
    bounds,
    coastRings,
    showBaseColor,
    showVectors,
    showContours,
    waypoints,
    flightProgressRatio,
    reticle,
    view,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (draggedRef.current) { draggedRef.current = false; return; }
    const screenX = (e.clientX - rect.left) * (canvas.width / rect.width);
    const screenY = (e.clientY - rect.top) * (canvas.height / rect.height);
    const colRatio = (screenX - canvas.width / 2 - view.x) / view.zoom / canvas.width + 0.5;
    const rowRatio = (screenY - canvas.height / 2 - view.y) / view.zoom / canvas.height + 0.5;
    if (colRatio < 0 || colRatio > 1 || rowRatio < 0 || rowRatio > 1) return;

    setReticle({ colRatio, rowRatio });
    const { lat, lon } = unproject(colRatio, rowRatio);
    const value = sampleGrid(lat, lon);
    const dirDeg = sampleWindDir(lat, lon);

    onPointInspected?.({ lat, lon, value, dirDeg });
  };

  return (
    <div className={`relative w-full h-[540px] rounded-2xl overflow-hidden border border-[#C6D6E8] bg-[#EAF3FA] shadow-md ${className}`}>
      {/* Top Floating Badge */}
      <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-xl border border-[#D9E3F0] shadow-sm flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[#255EA8]" />
        <div>
          <div className="text-xs font-bold text-[#10284E]">
            {field ? `${field.fecha.slice(0, 10)} · ${fieldHour === null ? 'hora desconocida' : `${String(fieldHour).padStart(2, '0')}:00 UTC`} · ${field.nivel ? `${String(field.nivel).replace(/\s*hPa$/i, '')} hPa` : 'Superficie'}` : 'Cargando campo ERA5…'}
          </div>
          <div className="text-[11px] text-[#5D6F8A] font-medium">
            {field ? `${field.variable.replaceAll('_', ' ')} (${field.unidad || 'sin unidad'})` : 'Mapa sinóptico europeo'}
          </div>
        </div>
      </div>

      {/* Main HTML5 Canvas */}
      <canvas
        ref={canvasRef}
        width={1000}
        height={650}
        onClick={handleCanvasClick}
        onPointerDown={(event) => { dragRef.current = { x: event.clientX, y: event.clientY, originX: view.x, originY: view.y }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={(event) => { const drag = dragRef.current; if (!drag) return; const dx = event.clientX - drag.x; const dy = event.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) draggedRef.current = true; if (draggedRef.current) { const x = drag.originX + dx * (1000 / event.currentTarget.clientWidth); const y = drag.originY + dy * (650 / event.currentTarget.clientHeight); setView((current) => ({ ...current, x, y })); } }}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerCancel={() => { dragRef.current = null; }}
        onWheel={(event) => { event.preventDefault(); setView((current) => ({ ...current, zoom: Math.max(1, Math.min(4, current.zoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15))) })); }}
        aria-label="Mapa sinóptico europeo. Pulse para inspeccionar el campo en un punto."
        className="w-full h-full touch-none cursor-grab"
      />

      <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-[#B7CBE0] bg-white/95 shadow-md" aria-label="Controles de zoom">
        <button type="button" onClick={() => setView((current) => ({ ...current, zoom: Math.min(4, current.zoom * 1.25) }))} className="p-2.5 text-[#173B70] hover:bg-blue-50" aria-label="Ampliar mapa"><Plus className="h-4 w-4" /></button>
        <button type="button" onClick={() => setView((current) => ({ ...current, zoom: Math.max(1, current.zoom / 1.25) }))} className="border-t border-[#D9E3F0] p-2.5 text-[#173B70] hover:bg-blue-50" aria-label="Reducir mapa"><Minus className="h-4 w-4" /></button>
        <button type="button" onClick={() => setView({ zoom: 1, x: 0, y: 0 })} className="border-t border-[#D9E3F0] p-2.5 text-[#173B70] hover:bg-blue-50" aria-label="Restablecer vista"><Maximize2 className="h-4 w-4" /></button>
      </div>

      {/* Bottom Right Horizontal Color Scale */}
      {field && showBaseColor && <div className="absolute bottom-3 right-3 z-10">
        <ColorScale
          variable={field.variable}
          unit={field.unidad || ''}
          min={field.minimo}
          max={field.maximo}
          showDistanceBar={false}
        />
      </div>}
      {showContours && contourField && <div className="absolute top-3 right-3 z-10 rounded-lg border border-[#D9E3F0] bg-white/95 px-2 py-1 text-[10px] text-[#10284E] shadow-sm">
        Isolíneas: {contourField.variable.replaceAll('_', ' ')} ({contourField.unidad || 'sin unidad'})
      </div>}
    </div>
  );
};
