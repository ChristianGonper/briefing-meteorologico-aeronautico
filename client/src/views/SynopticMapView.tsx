import React, { useState, useEffect, useMemo } from 'react';
import type { GridFieldResponse, RouteResponse } from '../api/client';
import { getGridField, getEpisodes, calculateRoute } from '../api/client';
import { SynopticCanvas } from '../components/SynopticCanvas';
import { VerticalProfileCurtain } from '../components/VerticalProfileCurtain';
import {
  Calendar,
  Clock,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Sliders,
  Plane,
  Info,
} from 'lucide-react';


interface SynopticMapViewProps {
  originIcao: string;
  destinationIcao: string;
}

const ALL_23_LEVELS = [
  1000, 975, 950, 925, 900, 875, 850, 825, 800, 775, 750,
  700, 650, 600, 550, 500, 450, 400, 350, 300, 250, 225, 200,
];

const DIRECT_LEVELS = [850, 700, 500, 350, 300, 250, 200];

interface PresetItem {
  id: string;
  familia: 'Superficie' | 'Atmósfera baja y media' | 'Atmósfera alta';
  titulo: string;
  variable: string;
  nivel?: number;
  lectura: string;
  advertencia?: string;
  supportsVectors: boolean;
}

const PRESETS: PresetItem[] = [
  // Superficie
  {
    id: 'presion-viento',
    familia: 'Superficie',
    titulo: 'Presión y viento (10 m)',
    variable: 'msl',
    lectura: 'Presión media al nivel del mar con isobaras y vectores de viento a 10 m.',
    supportsVectors: true,
  },
  {
    id: 'presion-nubosidad',
    familia: 'Superficie',
    titulo: 'Presión y nubosidad',
    variable: 'nubosidad',
    lectura: 'Nubosidad total con isobaras de presión al nivel del mar.',
    supportsVectors: false,
  },
  {
    id: 'temperatura-superficie',
    familia: 'Superficie',
    titulo: 'Temperatura a 2 m',
    variable: 'temperatura_2m',
    lectura: 'Temperatura del aire junto al suelo.',
    supportsVectors: false,
  },
  {
    id: 'precipitacion',
    familia: 'Superficie',
    titulo: 'Precipitación de la última hora',
    variable: 'precipitacion',
    lectura: 'Agua acumulada durante la última hora.',
    advertencia: 'Es una acumulación horaria (mm), no una intensidad instantánea.',
    supportsVectors: false,
  },
  // Atmósfera baja y media
  {
    id: 't850',
    familia: 'Atmósfera baja y media',
    titulo: 'Temperatura · 850 hPa',
    variable: 'temperatura',
    nivel: 850,
    lectura: 'Masa de aire bajo (~1.500 m) con vectores de viento.',
    supportsVectors: true,
  },
  {
    id: 'rh700',
    familia: 'Atmósfera baja y media',
    titulo: 'Humedad relativa · 700 hPa',
    variable: 'humedad',
    nivel: 700,
    lectura: 'Humedad en nivel medio (~3.000 m) con vectores de viento.',
    supportsVectors: true,
  },
  {
    id: 'z500',
    familia: 'Atmósfera baja y media',
    titulo: 'Geopotencial · 500 hPa',
    variable: 'geopotencial',
    nivel: 500,
    lectura: 'Altura geopotencial y sus isolíneas para leer dorsales y vaguadas.',
    supportsVectors: false,
  },
  // Atmósfera alta
  {
    id: 'viento350',
    familia: 'Atmósfera alta',
    titulo: 'Viento · 350 hPa',
    variable: 'velocidad_viento',
    nivel: 350,
    lectura: 'Viento en altura con vectores y gradiente de velocidad.',
    supportsVectors: true,
  },
  {
    id: 'chorro300',
    familia: 'Atmósfera alta',
    titulo: 'Viento y chorro · 300 hPa',
    variable: 'velocidad_viento',
    nivel: 300,
    lectura: 'Corriente en chorro en niveles de crucero superior.',
    advertencia: 'La corriente en chorro se lee como viento; no equivale a turbulencia.',
    supportsVectors: true,
  },
  {
    id: 'chorro250',
    familia: 'Atmósfera alta',
    titulo: 'Viento y chorro · 250 hPa',
    variable: 'velocidad_viento',
    nivel: 250,
    lectura: 'Eje principal de corriente en chorro invernal.',
    advertencia: 'La corriente en chorro se lee como viento; no equivale a turbulencia.',
    supportsVectors: true,
  },
  {
    id: 'chorro200',
    familia: 'Atmósfera alta',
    titulo: 'Viento · 200 hPa',
    variable: 'velocidad_viento',
    nivel: 200,
    lectura: 'Viento en proximidades de la tropopausa.',
    advertencia: 'La corriente en chorro se lee como viento; no equivale a turbulencia.',
    supportsVectors: true,
  },
];

export const SynopticMapView: React.FC<SynopticMapViewProps> = ({
  originIcao,
  destinationIcao,
}) => {
  const [selectedDate, setSelectedDate] = useState('2023-11-02');
  const [departureHour, setDepartureHour] = useState(12);
  const [selectedHour, setSelectedHour] = useState(12);
  const [isPlaying, setIsPlaying] = useState(false);

  // Mode: Presets vs Explorer
  const [activeMode, setActiveMode] = useState<'presets' | 'explorador'>('presets');
  const [selectedPresetId, setSelectedPresetId] = useState('chorro300');

  // Explorer custom selection
  const [explorerVariable, setExplorerVariable] = useState('velocidad_viento');
  const [explorerLevel, setExplorerLevel] = useState<number>(300);

  // Route overlay toggle (allows 100% independent synoptic navigation)
  const routeEndpointsValid = /^[A-Z]{4}$/i.test(originIcao) && /^[A-Z]{4}$/i.test(destinationIcao) && originIcao.toUpperCase() !== destinationIcao.toUpperCase();
  const [showRouteOverlay, setShowRouteOverlay] = useState(routeEndpointsValid);
  useEffect(() => setShowRouteOverlay(routeEndpointsValid), [routeEndpointsValid]);

  // Layer toggles
  const [showBaseColor, setShowBaseColor] = useState(true);
  const [showVectors, setShowVectors] = useState(true);
  const [showContours, setShowContours] = useState(true);

  // Field data
  const [fieldResponse, setFieldResponse] = useState<{ key: string; data: GridFieldResponse } | null>(null);
  const [fieldError, setFieldError] = useState(false);
  const [vectorResponse, setVectorResponse] = useState<{ key: string; data: GridFieldResponse } | null>(null);
  const [contourResponse, setContourResponse] = useState<{ key: string; data: GridFieldResponse } | null>(null);
  const [contourError, setContourError] = useState(false);
  const [contourChoice, setContourChoice] = useState<'auto' | 'same' | 'msl' | 'temperatura' | 'geopotencial'>('auto');

  // Route & cross section data
  const [routeData, setRouteData] = useState<RouteResponse | null>(null);
  const [flightProgress, setFlightProgress] = useState(0.5);
  const [flightElapsedMinutes, setFlightElapsedMinutes] = useState(0);

  // Reticle inspection
  const [inspectedPoint, setInspectedPoint] = useState<{
    lat: number;
    lon: number;
    value: number | null;
    dirDeg: number | null;
  } | null>(null);

  // Active product definition
  const currentPreset = useMemo(
    () => PRESETS.find((p) => p.id === selectedPresetId) || PRESETS[8],
    [selectedPresetId]
  );

  const isSurfaceVariable = useMemo(() => {
    const v = activeMode === 'presets' ? currentPreset.variable : explorerVariable;
    return ['msl', 'temperatura_2m', 'viento_10m', 'nubosidad', 'precipitacion'].includes(v);
  }, [activeMode, currentPreset, explorerVariable]);

  const activeVariable = activeMode === 'presets' ? currentPreset.variable : explorerVariable;
  const activeLevel = isSurfaceVariable
    ? undefined
    : activeMode === 'presets'
      ? currentPreset.nivel ?? 300
      : explorerLevel;

  const autoContourVariable = isSurfaceVariable
    ? 'msl'
    : activeVariable === 'geopotencial' ? 'temperatura' : 'geopotencial';
  const contourChoices = isSurfaceVariable
    ? ['same', 'msl'] as const
    : ['same', 'temperatura', 'geopotencial'] as const;
  const selectedContourVariable = contourChoice === 'auto' || !contourChoices.includes(contourChoice as never)
    ? autoContourVariable : contourChoice === 'same' ? activeVariable : contourChoice;
  const baseRequestKey = `${selectedDate}|${selectedHour}|${activeVariable}|${activeLevel ?? 'sfc'}`;
  const contourRequestKey = `${selectedDate}|${selectedHour}|${selectedContourVariable}|${activeLevel ?? 'sfc'}`;
  const fieldData = fieldResponse?.key === baseRequestKey ? fieldResponse.data : null;
  const vectorField = vectorResponse?.key === baseRequestKey ? vectorResponse.data : null;
  const contourField = selectedContourVariable === activeVariable
    ? fieldData
    : contourResponse?.key === contourRequestKey ? contourResponse.data : null;

  const supportsVectors = useMemo(() => {
    if (activeMode === 'presets') return currentPreset.supportsVectors;
    return activeVariable === 'velocidad_viento' || activeVariable === 'viento_10m';
  }, [activeMode, currentPreset, activeVariable]);

  const activeWarning = useMemo(() => {
    if (activeMode === 'presets') return currentPreset.advertencia;
    if (activeVariable === 'velocidad_viento' && (activeLevel ?? 0) <= 350) {
      return 'La corriente en chorro se lee como viento; no equivale a turbulencia.';
    }
    if (activeVariable === 'precipitacion') {
      return 'Es una acumulación horaria (mm), no una intensidad instantánea.';
    }
    return undefined;
  }, [activeMode, currentPreset, activeVariable, activeLevel]);

  // Derived departure hour
  const routeDepartureHour = useMemo(() => {
    if (routeData?.salida) {
      const d = new Date(routeData.salida);
      if (!isNaN(d.getTime())) return d.getUTCHours();
    }
    if (routeData?.hora_salida_utc !== undefined) {
      return routeData.hora_salida_utc;
    }
    return departureHour;
  }, [routeData?.salida, routeData?.hora_salida_utc, departureHour]);

  // Fetch episodes on mount
  useEffect(() => {
    getEpisodes()
      .then((eps) => {
        if (eps.length > 0 && !eps.some((e) => e.fecha === selectedDate)) {
          setSelectedDate(eps[0].fecha);
        }
      })
      .catch((err) => console.error('Failed loading episodes:', err));
  }, [selectedDate]);

  // Fetch route when needed
  useEffect(() => {
    if (!showRouteOverlay || !routeEndpointsValid) {
      setRouteData(null);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setRouteData(null);

    calculateRoute({
      origen: originIcao,
      destino: destinationIcao,
      fecha: selectedDate,
      hora_salida_utc: departureHour,
      altitud_crucero_pies: 30000,
      signal: controller.signal,
    })
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          setRouteData(data);
          setFlightElapsedMinutes(0);
          setFlightProgress(0);
        }
      })
      .catch((err) => {
        if (!cancelled && !controller.signal.aborted && err.name !== 'AbortError') {
          console.error('Failed calculating route:', err);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [showRouteOverlay, routeEndpointsValid, originIcao, destinationIcao, selectedDate, departureHour]);

  // Fetch meteorological grid field
  useEffect(() => {
    let cancelled = false;
    setFieldResponse(null);
    setFieldError(false);
    setInspectedPoint(null);
    async function loadField() {
      try {
        const data = await getGridField(selectedDate, activeVariable, selectedHour, activeLevel);
        if (!cancelled) {
          setFieldResponse({ key: baseRequestKey, data });
        }

        // If preset is presion-viento, fetch surface wind 10m for vectors
        if (selectedPresetId === 'presion-viento' && activeMode === 'presets') {
          const windData = await getGridField(selectedDate, 'viento_10m', selectedHour, undefined);
          if (!cancelled) {
            setVectorResponse({ key: baseRequestKey, data: windData });
          }
        } else {
          setVectorResponse(null);
        }
      } catch (err) {
        if (!cancelled) {
          setFieldError(true);
          setVectorResponse(null);
        }
        console.error('Failed loading grid field:', err);
      }
    }
    loadField();
    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedHour, activeVariable, activeLevel, selectedPresetId, activeMode, baseRequestKey]);

  useEffect(() => {
    if (!showContours || selectedContourVariable === activeVariable) return;
    let cancelled = false;
    setContourResponse(null);
    setContourError(false);
    getGridField(selectedDate, selectedContourVariable, selectedHour, activeLevel)
      .then((data) => { if (!cancelled) setContourResponse({ key: contourRequestKey, data }); })
      .catch((err) => {
        if (!cancelled) setContourError(true);
        console.error('Failed loading contour field:', err);
      });
    return () => { cancelled = true; };
  }, [showContours, selectedDate, selectedHour, activeLevel, activeVariable, selectedContourVariable, contourRequestKey]);

  // Playback loop sincronizado según la duración calculada
  useEffect(() => {
    if (!isPlaying) return;
    if (!showRouteOverlay || !routeData) {
      const interval = setInterval(() => setSelectedHour((hour) => (hour + 1) % 24), 1200);
      return () => clearInterval(interval);
    }
    const duracion = routeData?.duracion_minutos || 60;
    const baseHour = routeDepartureHour;
    const interval = setInterval(() => {
      setFlightElapsedMinutes((prevMin) => {
        const nextMin = prevMin + 4;
        const boundedMin = nextMin >= duracion ? 0 : nextMin;
        const progress = boundedMin / duracion;
        setFlightProgress(progress);

        // Hora simulada del avión y salto a la hora entera del campo ERA5
        const horaSimulada = baseHour + boundedMin / 60;
        const horaCampo = Math.floor(horaSimulada) % 24;
        setSelectedHour((currentHour) => (currentHour !== horaCampo ? horaCampo : currentHour));

        return boundedMin;
      });
    }, 400);
    return () => clearInterval(interval);
  }, [isPlaying, showRouteOverlay, routeData, routeDepartureHour]);

  // Handle direct level buttons
  const handleSelectDirectLevel = (hpa: number) => {
    if (activeMode === 'presets') {
      // Find suitable preset or switch to explorer
      const matching = PRESETS.find((p) => p.nivel === hpa);
      if (matching) {
        setSelectedPresetId(matching.id);
      } else {
        setActiveMode('explorador');
        setExplorerVariable('velocidad_viento');
        setExplorerLevel(hpa);
      }
    } else {
      setExplorerLevel(hpa);
    }
  };

  return (
    <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT SIDEBAR: Controls (3 cols) */}
      <div className="lg:col-span-3 bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex flex-col gap-4">
        <div>
          <h1 className="text-lg font-bold text-[#10284E]">Mapa sinóptico</h1>
          <p className="text-xs text-[#5D6F8A] mt-0.5">
            Campos ERA5 horarios sobre Europa.
          </p>
        </div>

        {/* Episodio Histórico selector */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="episodio-selector" className="text-xs font-bold text-[#10284E] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#255EA8]" />
            <span>Episodio histórico</span>
          </label>
          <select
            id="episodio-selector"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full text-xs font-semibold text-[#10284E] bg-[#F5F8FC] border border-[#D9E3F0] rounded-lg px-3 py-2 outline-none focus:border-[#255EA8] cursor-pointer"
          >
            <option value="2023-11-02">2 nov 2023 (Borrasca Ciarán / Chorro intenso)</option>
            <option value="2024-03-01">1 mar 2024 (Episodio de contraste / Concurso)</option>
          </select>
        </div>

        {/* Hora UTC y Reproducción */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#10284E] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#255EA8]" />
              <span>Hora del campo ERA5</span>
            </span>
            {routeData && showRouteOverlay && (
              <span className="text-[10px] font-mono-aero text-[#255EA8]">
                Avión: {String(Math.floor((routeDepartureHour + flightElapsedMinutes / 60) % 24)).padStart(2, '0')}:
                {String(Math.floor(flightElapsedMinutes % 60)).padStart(2, '0')}Z
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-[#F5F8FC] border border-[#D9E3F0] rounded-lg px-3 py-1.5 font-mono-aero font-bold text-xs text-[#10284E] flex items-center justify-between">
              <span>{String(selectedHour).padStart(2, '0')}:00 UTC</span>
              <span className="text-[10px] font-normal text-[#5D6F8A]">Campo</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isPlaying) return;
                const nextHour = Math.max(0, selectedHour - 1);
                setDepartureHour(nextHour);
                setSelectedHour(nextHour);
                setFlightElapsedMinutes(0);
                setFlightProgress(0);
              }}
              className="p-2 rounded-lg border border-[#D9E3F0] bg-white text-[#10284E] hover:bg-[#F5F8FC] transition-colors focus:ring-2 focus:ring-[#255EA8]"
              title="Hora anterior"
              aria-label="Hora anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-2 rounded-lg bg-[#255EA8] text-white hover:bg-[#10284E] shadow-xs transition-colors focus:ring-2 focus:ring-[#255EA8]"
              title={isPlaying ? 'Pausar reproducción' : 'Reproducir'}
              aria-label={isPlaying ? 'Pausar avance horario' : 'Reproducir avance horario'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (isPlaying) return;
                const nextHour = Math.min(23, selectedHour + 1);
                setDepartureHour(nextHour);
                setSelectedHour(nextHour);
                setFlightElapsedMinutes(0);
                setFlightProgress(0);
              }}
              className="p-2 rounded-lg border border-[#D9E3F0] bg-white text-[#10284E] hover:bg-[#F5F8FC] transition-colors focus:ring-2 focus:ring-[#255EA8]"
              title="Hora siguiente"
              aria-label="Hora siguiente"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Accesos directos a niveles estándar */}
        <div className="flex flex-col gap-1.5 pt-2 border-t border-[#D9E3F0]">
          <span className="text-[11px] font-bold text-[#10284E] uppercase tracking-wider flex items-center justify-between">
            <span>Accesos directos (hPa)</span>
            <span className="text-[10px] text-[#5D6F8A] font-normal">7 niveles clave</span>
          </span>
          <div className="grid grid-cols-4 gap-1">
            {DIRECT_LEVELS.map((lvl) => {
              const isSelected = activeLevel === lvl;
              return (
                <button
                  type="button"
                  key={lvl}
                  onClick={() => handleSelectDirectLevel(lvl)}
                  className={`py-1 px-1.5 text-xs font-mono-aero font-semibold rounded-md border text-center transition-all ${isSelected
                      ? 'bg-[#255EA8] border-[#255EA8] text-white shadow-xs'
                      : 'bg-[#F5F8FC] border-[#D9E3F0] text-[#10284E] hover:bg-blue-50'
                    }`}
                  title={`Seleccionar nivel ${lvl} hPa`}
                  aria-label={`Nivel ${lvl} hectopascales`}
                >
                  {lvl}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setActiveMode('presets');
                setSelectedPresetId('presion-viento');
              }}
              className={`py-1 px-1.5 text-xs font-semibold rounded-md border text-center transition-all ${isSurfaceVariable
                  ? 'bg-[#255EA8] border-[#255EA8] text-white shadow-xs'
                  : 'bg-[#F5F8FC] border-[#D9E3F0] text-[#10284E] hover:bg-blue-50'
                }`}
              title="Seleccionar nivel de superficie"
              aria-label="Superficie"
            >
              Sfc
            </button>
          </div>
        </div>

        {/* Selector de modo: Preajustes vs Explorador */}
        <div className="flex flex-col gap-2 pt-2 border-t border-[#D9E3F0]">
          <div className="flex bg-[#F5F8FC] p-0.5 rounded-lg border border-[#D9E3F0]" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'presets'}
              onClick={() => setActiveMode('presets')}
              className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md text-center transition-all ${activeMode === 'presets'
                  ? 'bg-white text-[#10284E] shadow-xs'
                  : 'text-[#5D6F8A] hover:text-[#10284E]'
                }`}
            >
              Preajustes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'explorador'}
              onClick={() => setActiveMode('explorador')}
              className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md text-center transition-all flex items-center justify-center gap-1 ${activeMode === 'explorador'
                  ? 'bg-white text-[#10284E] shadow-xs'
                  : 'text-[#5D6F8A] hover:text-[#10284E]'
                }`}
            >
              <Sliders className="w-3 h-3" />
              <span>23 Niveles</span>
            </button>
          </div>

          {activeMode === 'presets' ? (
            /* Presets agrupados por familia */
            <div className="flex flex-col gap-3 text-xs max-h-[320px] overflow-y-auto pr-1">
              {(['Superficie', 'Atmósfera baja y media', 'Atmósfera alta'] as const).map((fam) => (
                <div key={fam} className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-[#5D6F8A] uppercase tracking-wider">
                    {fam}
                  </span>
                  {PRESETS.filter((p) => p.familia === fam).map((p) => {
                    const active = selectedPresetId === p.id;
                    return (
                      <button
                        type="button"
                        key={p.id}
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedPresetId(p.id)}
                        className={`w-full text-left flex items-start gap-2 p-2 rounded-xl border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#255EA8] ${active
                            ? 'bg-blue-50/80 border-[#255EA8] text-[#10284E] font-semibold'
                            : 'border-transparent hover:bg-[#F5F8FC] text-[#5D6F8A]'
                          }`}
                      >
                        <input
                          type="radio"
                          checked={active}
                          readOnly
                          tabIndex={-1}
                          aria-hidden="true"
                          className="accent-[#255EA8] mt-0.5 pointer-events-none"
                        />
                        <div className="flex-1 min-w-0">
                          <div className={`truncate ${active ? 'text-[#10284E] font-semibold' : 'text-[#10284E]'}`}>
                            {p.titulo}
                          </div>
                          <div className="text-[10px] text-[#5D6F8A] truncate">{p.lectura}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            /* Explorador de los 23 niveles */
            <div className="flex flex-col gap-3 pt-1">
              <div className="flex flex-col gap-1">
                <label htmlFor="explorer-var" className="text-xs font-semibold text-[#10284E]">
                  Variable atmosférica
                </label>
                <select
                  id="explorer-var"
                  value={explorerVariable}
                  onChange={(e) => setExplorerVariable(e.target.value)}
                  className="w-full text-xs font-semibold text-[#10284E] bg-[#F5F8FC] border border-[#D9E3F0] rounded-lg px-2.5 py-1.5 outline-none focus:border-[#255EA8]"
                >
                  <optgroup label="Variables en niveles de presión">
                    <option value="velocidad_viento">Velocidad y vectores de viento (kt)</option>
                    <option value="temperatura">Temperatura (°C)</option>
                    <option value="humedad">Humedad relativa (%)</option>
                    <option value="geopotencial">Altura geopotencial (gpm)</option>
                    <option value="agua_liquida">Agua líquida nubosa (g/kg)</option>
                  </optgroup>
                  <optgroup label="Variables en superficie">
                    <option value="msl">Presión al nivel del mar (hPa)</option>
                    <option value="temperatura_2m">Temperatura a 2 m (°C)</option>
                    <option value="viento_10m">Viento a 10 m (kt)</option>
                    <option value="nubosidad">Nubosidad total (%)</option>
                    <option value="precipitacion">Precipitación horaria (mm)</option>
                  </optgroup>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="explorer-level" className="text-xs font-semibold text-[#10284E] flex items-center justify-between">
                  <span>Nivel de presión</span>
                  <span className="text-[10px] font-normal text-[#5D6F8A]">
                    {isSurfaceVariable ? 'Fijado en suelo' : '23 niveles disponibles'}
                  </span>
                </label>
                <select
                  id="explorer-level"
                  disabled={isSurfaceVariable}
                  value={explorerLevel}
                  onChange={(e) => setExplorerLevel(Number(e.target.value))}
                  className={`w-full text-xs font-semibold bg-[#F5F8FC] border border-[#D9E3F0] rounded-lg px-2.5 py-1.5 outline-none focus:border-[#255EA8] ${isSurfaceVariable ? 'opacity-50 cursor-not-allowed text-[#5D6F8A]' : 'text-[#10284E] cursor-pointer'
                    }`}
                >
                  {isSurfaceVariable ? (
                    <option value="">Superficie (sin niveles verticales)</option>
                  ) : (
                    ALL_23_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl} hPa {lvl === 850 ? '· 850 hPa (~1.5 km)' : lvl === 500 ? '· 500 hPa (~5.5 km)' : lvl === 300 ? '· 300 hPa (~9 km / Chorro)' : lvl === 250 ? '· 250 hPa (~10.5 km)' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Advertencia metodológica contextual */}
        {activeWarning && (
          <div className="bg-[#F5F8FC] border border-blue-200 rounded-xl p-2.5 text-[11px] text-[#255EA8] flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{activeWarning}</span>
          </div>
        )}

        {/* Capas y compatibilidad */}
        <div className="flex flex-col gap-2 pt-2 border-t border-[#D9E3F0]">
          <span className="text-xs font-bold text-[#10284E] uppercase tracking-wider">
            Capas y compatibilidad
          </span>

          <div className="flex flex-col gap-1.5 text-xs text-[#10284E]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showBaseColor}
                onChange={(e) => setShowBaseColor(e.target.checked)}
                className="rounded accent-[#255EA8] w-4 h-4"
              />
              <span>Color base (magnitud)</span>
            </label>

            <label
              className={`flex items-center gap-2 ${supportsVectors ? 'cursor-pointer text-[#10284E]' : 'cursor-not-allowed text-[#5D6F8A]'
                }`}
            >
              <input
                type="checkbox"
                disabled={!supportsVectors}
                checked={supportsVectors && showVectors}
                onChange={(e) => setShowVectors(e.target.checked)}
                className="rounded accent-[#255EA8] w-4 h-4 disabled:opacity-40"
              />
              <span className="flex-1">Vectores de viento</span>
              {!supportsVectors && (
                <span className="text-[10px] text-[#5D6F8A] italic">No aplicable</span>
              )}
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showContours}
                onChange={(e) => setShowContours(e.target.checked)}
                className="rounded accent-[#255EA8] w-4 h-4"
              />
              <span>Contornos</span>
            </label>
            {showContours && (
              <div className="pl-6">
                <label htmlFor="contour-variable" className="mb-1 block text-[11px] font-semibold text-[#5D6F8A]">Variable de contorno</label>
                <select
                  id="contour-variable"
                  value={contourChoice}
                  onChange={(event) => setContourChoice(event.target.value as typeof contourChoice)}
                  className="min-h-10 w-full rounded-lg border border-[#B9C9DD] bg-white px-2 text-xs text-[#10284E] focus-visible:outline-2 focus-visible:outline-[#255EA8]"
                >
                  <option value="auto">Recomendada · {autoContourVariable === 'msl' ? 'presión MSL' : autoContourVariable}</option>
                  <option value="same">Mismo campo base</option>
                  {contourChoices.includes('msl' as never) && <option value="msl">Presión MSL · isobaras</option>}
                  {contourChoices.includes('temperatura' as never) && <option value="temperatura">Temperatura · mismo nivel</option>}
                  {contourChoices.includes('geopotencial' as never) && <option value="geopotencial">Geopotencial · mismo nivel</option>}
                </select>
                <p role="status" className="mt-1 text-[10px] text-[#5D6F8A]">
                  {contourField
                    ? `${selectedContourVariable.replaceAll('_', ' ')} · ${contourField.unidad || 'sin unidad'} · ${selectedHour}:00 UTC${activeLevel ? ` · ${activeLevel} hPa` : ' · superficie'}`
                    : contourError ? 'No se pudieron cargar los contornos.' : 'Cargando contornos…'}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Superponer ruta (navegación independiente) */}
        <div className="flex flex-col gap-2 pt-2 border-t border-[#D9E3F0]">
          <span className="text-xs font-bold text-[#10284E] uppercase tracking-wider flex items-center justify-between">
            <span>Ruta en el mapa</span>
            <Plane className="w-3.5 h-3.5 text-[#255EA8]" />
          </span>
          <label className={`flex items-center gap-2 text-xs text-[#10284E] ${routeEndpointsValid ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
            <input
              type="checkbox"
              checked={showRouteOverlay && routeEndpointsValid}
              disabled={!routeEndpointsValid}
              onChange={(e) => setShowRouteOverlay(e.target.checked)}
              className="rounded accent-[#255EA8] w-4 h-4"
            />
            <span>Superponer vuelo ({originIcao} → {destinationIcao})</span>
          </label>
          {!routeEndpointsValid ? (
            <p className="text-[10px] text-[#5D6F8A]">Selecciona dos aeropuertos distintos para mostrar una ruta.</p>
          ) : !showRouteOverlay && (
            <p className="text-[10px] text-[#5D6F8A]">
              El campo y la hora se exploran sin calcular ninguna ruta.
            </p>
          )}
        </div>
      </div>

      {/* MAIN AREA: Synoptic Canvas, Inspector & Vertical Profile (9 cols) */}
      <div className="lg:col-span-9 flex flex-col gap-4">
        {/* Main Synoptic Canvas */}
        <SynopticCanvas
          field={fieldData}
          contourField={contourField}
          uComponent={vectorField}
          vComponent={vectorField}
          showBaseColor={showBaseColor}
          showVectors={supportsVectors && showVectors}
          showContours={showContours}
          waypoints={showRouteOverlay ? routeData?.puntos || [] : []}
          flightProgressRatio={showRouteOverlay ? flightProgress : 0}
          onPointInspected={setInspectedPoint}
        />
        {!fieldData && <p role="status" className="text-xs text-[#405b76]">{fieldError ? 'No se pudo cargar este campo ERA5. Prueba otro producto u hora.' : 'Cargando campo ERA5…'}</p>}

        {/* Punto Seleccionado Inspector Card */}
        <div className="bg-white border border-[#D9E3F0] rounded-2xl p-4 shadow-xs flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5F8FC] border border-[#D9E3F0] flex items-center justify-center text-[#255EA8]">
              <Crosshair className="w-5 h-5" />
            </div>

            <div>
              <div className="text-xs font-bold text-[#10284E] uppercase tracking-wider">
                Punto seleccionado
              </div>
              <div className="flex items-center gap-3 text-xs font-mono-aero text-[#10284E] mt-0.5">
                <span>
                  Lat: <strong>{inspectedPoint ? `${Math.abs(inspectedPoint.lat).toFixed(2)}° ${inspectedPoint.lat >= 0 ? 'N' : 'S'}` : '—'}</strong>
                </span>
                <span>•</span>
                <span>
                  Lon: <strong>{inspectedPoint ? `${Math.abs(inspectedPoint.lon).toFixed(2)}° ${inspectedPoint.lon >= 0 ? 'E' : 'O'}` : '—'}</strong>
                </span>
                <span>•</span>
                <span>
                  Nivel: <strong>{activeLevel ? `${activeLevel} hPa` : 'Superficie'}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-[10px] text-[#5D6F8A] uppercase font-bold">Valor en celda ERA5</div>
              <div className="font-mono-aero font-bold text-base text-[#10284E]">
                {inspectedPoint?.value != null ? (
                  `${inspectedPoint.value.toFixed(1)} ${fieldData?.unidad || ''}`
                ) : (
                  <span className="text-[#5D6F8A] font-normal text-xs">Haz clic en el mapa</span>
                )}
              </div>
            </div>

            {inspectedPoint?.dirDeg != null && (
              <div className="text-right">
                <div className="text-[10px] text-[#5D6F8A] uppercase font-bold">Dirección</div>
                <div className="font-mono-aero font-bold text-base text-[#255EA8]">
                  {inspectedPoint.dirDeg}°
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 2D Vertical Profile Curtain (shown only when route overlay is enabled) */}
        {showRouteOverlay && routeData && (
          <VerticalProfileCurtain
            routeData={routeData}
            progressRatio={flightProgress}
            variableName="Perfil vertical a lo largo de la ruta de vuelo"
          />
        )}
      </div>
    </div>
  );
};
