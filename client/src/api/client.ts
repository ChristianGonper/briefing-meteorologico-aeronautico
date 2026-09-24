/**
 * AeroLab SkyBrief - Frontend API client
 */

export interface AirportHeader {
  oaci: string;
  nombre: string;
  ciudad?: string;
  pais?: string;
  iso_pais?: string;
  latitud: number;
  longitud: number;
  elevacion_ft?: number;
  tipo?: string;
  pistas?: RunwayDefinition[];
}

export interface RunwayHeading {
  identificador: string;
  orientacion_verdadera_grados: number;
}

export interface RunwayDefinition {
  identificador: string;
  cabeceras: RunwayHeading[];
}

export interface MeteorologicalGroup {
  codigo: string;
  titulo: string;
  lectura: string;
}

export interface MetarParsed {
  tipo?: string;
  estado: string;
  sintesis: string;
  grupos: MeteorologicalGroup[];
  original?: string;
  observado_en?: string;
  cambios: string[];
}

export interface TafParsed {
  tipo?: string;
  estado: string;
  sintesis: string;
  grupos: MeteorologicalGroup[];
  original?: string;
  emitido_en?: string;
  valido_desde?: string;
  valido_hasta?: string;
  cambios: string[];
}

export interface RunwayEvaluation {
  identificador: string;
  orientacion_verdadera_grados: number;
  viento_de_cara_kt: number;
  viento_cruzado_kt: number;
  lado_cruzado: string;
  racha_de_cara_kt?: number | null;
  racha_cruzado_kt?: number | null;
}

export interface RunwayRecommendation {
  estado: string;
  titulo: string;
  motivo: string;
  fuente?: string;
  hora?: string;
  direccion_grados?: number;
  direccion_texto?: string;
  velocidad_kt?: number;
  racha_kt?: number | null;
  cabeceras: RunwayEvaluation[];
  destacadas: string[];
}

export interface AirportWeatherReport {
  aeropuerto: AirportHeader;
  metar: MetarParsed;
  taf: TafParsed;
  pista: RunwayRecommendation;
  alcance_pista?: string;
  aviso?: string;
  consultado_en?: string;
  origen_consulta?: string;
}

export interface EpisodeSummary {
  fecha: string;
  estado: string;
  horas_utc: number[];
  variables_ausentes: string[];
  motivo?: string;
}

export interface LayerProduct {
  id: string;
  familia: string;
  titulo: string;
  lectura: string;
  base: string;
  nivel_hpa?: number;
  vectores?: boolean;
  contornos?: string[];
  advertencia?: string;
}

export interface ProductsResponse {
  niveles_hpa: number[];
  accesos_directos_hpa: number[];
  presets: LayerProduct[];
  variables_explorador: string[];
}

export interface GridFieldResponse {
  variable: string;
  fecha: string;
  hora: number;
  nivel?: number;
  unidad?: string;
  filas: number;
  columnas: number;
  latitud_norte: number;
  latitud_paso: number;
  longitud_oeste: number;
  longitud_paso: number;
  minimo: number;
  maximo: number;
  valores_b64: string;
  componente_u_b64?: string;
  componente_v_b64?: string;
}

export interface RouteWaypoint {
  nombre: string;
  latitud: number;
  longitud: number;
  distancia_origen_nm: number;
  altitud_pies: number;
  presion_hpa?: number | null;
  nivel_vuelo?: string;
  hora_simulada_utc: string;
  temperatura_c?: number;
  viento_nudos?: number;
  viento_direccion_grados?: number;
  viento_cabeza_kt?: number;
  viento_cruzado_kt?: number;
  cizalladura_vertical?: number;
  riesgo_engelamiento?: string;
  indice_cat?: number;
  elevacion_terreno_pies?: number;
}

export interface RouteCurtainPoint {
  distancia_nm: number;
  presion_hpa?: number | null;
  altitud_pies: number;
  valor?: number | null;
  es_subterreno: boolean;
}

export interface MuestraRuta {
  distancia_km: number;
  latitud: number;
  longitud: number;
  instante: string;
  hora_campo: string;
  fase: string;
  altitud_presion_ft: number;
  altura_m?: number | null;
  presion_hpa?: number | null;
  presion_evaluada_hpa?: number | null;
  presion_recortada_superficie?: boolean;
  temperatura_c?: number | null;
  viento_mps?: number | null;
  direccion_grados?: number | null;
  ellrod1?: { estado: string; valor?: number | null; unidad?: string | null; motivo?: string | null };
  cizalladura?: { estado: string; valor?: number | null; unidad?: string | null; motivo?: string | null };
  engelamiento?: { estado: string; valor?: number | null; unidad?: string | null; motivo?: string | null };
}

export interface RouteResponse {
  episodio?: string;
  origen: AirportHeader;
  destino: AirportHeader;
  salida?: string;
  fecha?: string;
  hora_salida_utc?: number;
  distancia_km: number;
  distancia_total_nm: number;
  duracion_minutos: number;
  velocidad_crucero_kt: number;
  altitud_crucero_pies: number;
  fl?: number;
  muestras?: MuestraRuta[];
  puntos: RouteWaypoint[];
  perfil_vertical: {
    variable: string;
    unidad: string;
    presiones_hpa: number[];
    muestras: RouteCurtainPoint[];
  };
  advertencias?: string[];
  lecturas?: string[];
  tramos?: any[];
}

export interface TechnicalDetail {
  texto: string;
  metodo: Record<string, Record<string, string>>;
  episodios: EpisodeSummary[];
  atribucion: string[];
}

// Helper to decode base64 float32 little endian
export function decodeBase64Float32(b64: string | undefined | null): Float32Array | null {
  if (!b64) return null;
  const binaryString = atob(b64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Float32Array(bytes.buffer);
}

// API functions
export async function getHealth() {
  const res = await fetch('/api/salud');
  if (!res.ok) throw new Error(`Health check failed: ${res.statusText}`);
  return res.json();
}

export async function searchAirports(q: string, limit = 20) {
  const res = await fetch(`/api/catalogo?q=${encodeURIComponent(q)}&limite=${limit}`);
  if (!res.ok) throw new Error(`Search failed: ${res.statusText}`);
  return res.json();
}

export async function getAirport(icao: string): Promise<AirportHeader> {
  const res = await fetch(`/api/aeropuertos/${icao.toUpperCase()}`);
  if (!res.ok) throw new Error(`Airport ${icao} not found`);
  return res.json();
}

export async function getAirportReport(icao: string): Promise<AirportWeatherReport> {
  const res = await fetch(`/api/partes/${icao.toUpperCase()}`);
  if (!res.ok) throw new Error(`Weather report for ${icao} failed`);
  return res.json();
}

export async function getEpisodes(): Promise<EpisodeSummary[]> {
  const res = await fetch('/api/episodios');
  if (!res.ok) throw new Error(`Episodes request failed`);
  return res.json();
}

export async function getProducts(): Promise<ProductsResponse> {
  const res = await fetch('/api/productos');
  if (!res.ok) throw new Error(`Products request failed`);
  return res.json();
}

export async function getGridField(
  fecha: string,
  variable: string,
  hora: number,
  nivel?: number
): Promise<GridFieldResponse> {
  let url = `/api/episodios/${fecha}/campo?variable=${variable}&hora=${hora}`;
  if (nivel !== undefined && nivel !== null) {
    url += `&nivel=${nivel}`;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Grid field fetch failed: ${res.statusText}`);
  return res.json();
}

export async function calculateRoute(payload: {
  episodio?: string;
  origen: string;
  destino: string;
  salida?: string;
  fl?: number;
  fecha?: string;
  hora_salida_utc?: number;
  altitud_crucero_pies?: number;
  signal?: AbortSignal;
}): Promise<RouteResponse> {
  const reqBody = {
    episodio: payload.episodio || payload.fecha || '2023-11-02',
    origen: payload.origen.toUpperCase(),
    destino: payload.destino.toUpperCase(),
    salida:
      payload.salida ||
      (payload.fecha
        ? `${payload.fecha}T${String(payload.hora_salida_utc ?? 12).padStart(2, '0')}:00:00Z`
        : '2023-11-02T12:00:00Z'),
    fl: payload.fl || (payload.altitud_crucero_pies ? Math.round(payload.altitud_crucero_pies / 1000) * 10 : 340),
  };
  const res = await fetch('/api/rutas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reqBody),
    signal: payload.signal,
  });
  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Route calculation failed`);
  }
  const raw = await res.json();
  const distNm = (raw.distancia_km || 800) / 1.852;
  const rawMuestras: MuestraRuta[] = raw.muestras || [];

  const origenElev = raw.origen?.elevacion_ft ?? 0;
  const destinoElev = raw.destino?.elevacion_ft ?? 0;

  const puntos: RouteWaypoint[] = rawMuestras.map((m, idx) => {
    let name = `Pto. ${idx}`;
    if (idx === 0) name = raw.origen?.oaci || payload.origen;
    else if (idx === rawMuestras.length - 1) name = raw.destino?.oaci || payload.destino;

    const distFromOriginNm = m.distancia_km / 1.852;
    // La elevación en extremos corresponde a la documentada en catálogo
    const elevacionExtremo = idx === 0 ? origenElev : idx === rawMuestras.length - 1 ? destinoElev : 0;

    return {
      nombre: name,
      latitud: m.latitud,
      longitud: m.longitud,
      distancia_origen_nm: distFromOriginNm,
      altitud_pies: m.altitud_presion_ft,
      presion_hpa: m.presion_hpa ?? null,
      hora_simulada_utc: m.instante,
      temperatura_c: m.temperatura_c ?? undefined,
      viento_nudos: (m.viento_mps !== null && m.viento_mps !== undefined) ? Math.round(m.viento_mps * 1.94384) : undefined,
      viento_direccion_grados: m.direccion_grados ?? undefined,
      elevacion_terreno_pies: elevacionExtremo,
    };
  });

  return {
    ...raw,
    distancia_total_nm: distNm,
    velocidad_crucero_kt: Math.round((raw.velocidad_kmh || 700) / 1.852),
    altitud_crucero_pies: (raw.fl || 340) * 100,
    puntos,
    perfil_vertical: {
      variable: 'Viento en ruta',
      unidad: 'kt',
      presiones_hpa: [200, 250, 300, 400, 500, 700, 850, 1000],
      muestras: rawMuestras.map((m) => ({
        distancia_nm: m.distancia_km / 1.852,
        presion_hpa: m.presion_hpa ?? null,
        altitud_pies: m.altitud_presion_ft,
        valor: (m.viento_mps !== null && m.viento_mps !== undefined) ? Math.round(m.viento_mps * 1.94384) : null,
        es_subterreno: false,
      })),
    },
  };
}

export async function getTechnicalDetails(): Promise<TechnicalDetail> {
  const res = await fetch('/api/detalle');
  if (!res.ok) throw new Error(`Technical details failed`);
  return res.json();
}
