export type Aeropuerto = {
  oaci: string;
  nombre: string;
  ciudad: string | null;
  pais: string;
  latitud: number;
  longitud: number;
  elevacion_ft: number;
  elevacion_m: number;
  pistas?: { identificador: string; cabeceras: { identificador: string; orientacion_verdadera_grados: number }[] }[];
};

export type Episodio = {
  fecha: string;
  estado: "concurso" | "piloto" | "no_preparado";
  horas_utc: string[];
  variables_ausentes: string[];
  motivo: string;
};

export type Salud = {
  servicio: string;
  version: string;
  catalogo: { estado: string; total: number; motivo: string };
  episodios: Episodio[];
};

export type Malla = {
  estado: string;
  titulo: string;
  unidad: string | null;
  nivel: string;
  hora: string | null;
  nota: string | null;
  variable: string;
  filas: number;
  columnas: number;
  latitud_norte: number | null;
  latitud_paso: number | null;
  longitud_oeste: number | null;
  longitud_paso: number | null;
  minimo: number | null;
  maximo: number | null;
  escala_min: number | null;
  escala_max: number | null;
  contornos: number[];
  valores_b64: string | null;
  componente_u_b64: string | null;
  componente_v_b64: string | null;
};

export type Producto = {
  id: string;
  familia: string;
  titulo: string;
  lectura: string;
  base: string;
  nivel_hpa: number | null;
  contornos: string[];
  vectores: boolean;
  advertencia: string | null;
};

export type Parte = {
  tipo: string;
  estado: string;
  sintesis: string;
  grupos: { codigo: string; titulo: string; lectura: string }[];
  original: string | null;
  observado_en: string | null;
  emitido_en: string | null;
  valido_desde: string | null;
  valido_hasta: string | null;
  cambios: string[];
};

export type Seleccion = {
  estado: string;
  titulo: string;
  motivo: string;
  fuente: string;
  hora: string | null;
  direccion_texto: string;
  velocidad_kt: number | null;
  racha_kt: number | null;
  cabeceras: {
    identificador: string;
    orientacion_verdadera_grados: number;
    viento_de_cara_kt: number;
    viento_cruzado_kt: number;
    lado_cruzado: string;
    racha_de_cara_kt: number | null;
    racha_cruzado_kt: number | null;
  }[];
  destacadas: string[];
};

export type Ficha = {
  aeropuerto: Aeropuerto;
  consultado_en: string | null;
  origen_consulta: string;
  aviso: string | null;
  metar: Parte;
  taf: Parte;
  pista: Seleccion;
  alcance_pista: string;
};

export type Muestra = {
  distancia_km: number;
  latitud: number;
  longitud: number;
  instante: string;
  hora_campo: string;
  fase: string;
  altitud_presion_ft: number;
  temperatura_c: number | null;
  viento_mps: number | null;
  ellrod1: Indicador;
  cizalladura: Indicador;
  engelamiento: Indicador;
};

export type Indicador = {
  estado: string;
  valor: number | null;
  unidad: string | null;
  variables: Record<string, number | null>;
  motivo: string | null;
};

export type Ruta = {
  episodio: string;
  uso_episodio: string;
  origen: Aeropuerto;
  destino: Aeropuerto;
  distancia_km: number;
  velocidad_kmh: number;
  duracion_minutos: number;
  salida: string;
  llegada: string;
  primera_salida: string;
  ultima_salida: string;
  fl: number;
  altitud_maxima_ft: number;
  hay_crucero: boolean;
  nota_perfil: string | null;
  lecturas: string[];
  muestras: Muestra[];
  tramos: { indicador: string; fase: string; estado: string; desde_km: number; hasta_km: number; maximo: number | null; unidad: string | null }[];
  pista_origen: Seleccion;
  pista_destino: Seleccion;
  metodo: Record<string, Record<string, string>>;
};

async function pedir<T>(ruta: string, init?: RequestInit): Promise<T> {
  const respuesta = await fetch(ruta, init);
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => ({}));
    throw new Error(cuerpo.detail || "El servicio no ha podido responder.");
  }
  return respuesta.json();
}

export const obtenerSalud = () => pedir<Salud>("/api/salud");
export const buscarAeropuertos = (q: string) => pedir<{ aeropuertos: Aeropuerto[]; total: number; estado: string; motivo: string }>(`/api/catalogo?q=${encodeURIComponent(q)}`);
export const obtenerProductos = () => pedir<{ presets: Producto[]; niveles_hpa: number[]; variables_explorador: string[] }>("/api/productos");
export const obtenerCampo = (fecha: string, hora: number, variable: string, nivel?: number | null) => {
  const params = new URLSearchParams({ hora: String(hora), variable });
  if (nivel) params.set("nivel", String(nivel));
  return pedir<Malla>(`/api/episodios/${fecha}/campo?${params}`);
};
export const obtenerFicha = (oaci: string, forzar = false) => pedir<Ficha>(`/api/partes/${oaci}?forzar=${forzar}`);
export const calcularRuta = (cuerpo: { episodio: string; origen: string; destino: string; salida: string; fl: number }) =>
  pedir<Ruta>("/api/rutas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
export const obtenerDetalle = () => pedir<{ texto: string; atribucion: string[]; metodo: Ruta["metodo"] }>("/api/detalle");

export function decodificar(b64: string | null): Float32Array | null {
  if (!b64) return null;
  const binario = atob(b64);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}

export function horaLegible(iso: string | null): string {
  if (!iso) return "sin hora";
  const fecha = new Date(iso);
  return `${fecha.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}
