import { useEffect, useMemo, useRef, useState } from "react";
import tierra from "./tierra.json";
import { decodificar, type Malla } from "../api";
import { colorDe } from "./colores";
import { isolineas } from "./contornos";

type Punto = { latitud: number; longitud: number };
type Tierra = { features: { geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };

const COSTA = tierra as Tierra;

type Props = {
  base: Malla | null;
  vectores: Malla | null;
  contorno: Malla | null;
  ruta?: Punto[];
  avion?: Punto | null;
  onLectura?: (texto: string) => void;
};

export function Lienzo({ base, vectores, contorno, ruta = [], avion = null, onLectura }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState({ columna: 0.5, fila: 0.5 });
  const extension = extensionDe(base ?? vectores ?? contorno);

  const costa = useMemo(() => recortarCosta(extension), [extension.norte, extension.sur, extension.oeste, extension.este]);

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    const dibujar = () => pintar(canvas, extension, costa, base, vectores, contorno, ruta, avion, cursor);
    dibujar();
    const observador = new ResizeObserver(dibujar);
    observador.observe(canvas);
    return () => observador.disconnect();
  }, [base, vectores, contorno, ruta, avion, cursor, costa, extension]);

  function informar(fraccionX: number, fraccionY: number) {
    const longitud = extension.oeste + fraccionX * (extension.este - extension.oeste);
    const latitud = extension.norte + fraccionY * (extension.sur - extension.norte);
    const lecturas = [base, vectores, contorno]
      .filter((malla): malla is Malla => Boolean(malla && malla.estado === "disponible"))
      .map((malla) => `${malla.titulo}: ${muestrear(malla, latitud, longitud)} ${malla.unidad ?? ""} (${malla.nivel}, ${malla.hora?.slice(11, 16) ?? "sin hora"} UTC)`);
    onLectura?.(`${latitud.toFixed(2)}° N, ${longitud.toFixed(2)}° E. ${lecturas.join(" ")}` || "Sin campo en este punto.");
  }

  return (
    <canvas
      ref={lienzo}
      className="lienzo"
      tabIndex={0}
      aria-label="Mapa del episodio. Las flechas mueven el punto de inspección."
      onClick={(evento) => {
        const rect = evento.currentTarget.getBoundingClientRect();
        const x = (evento.clientX - rect.left) / rect.width;
        const y = (evento.clientY - rect.top) / rect.height;
        setCursor({ columna: x, fila: y });
        informar(x, y);
      }}
      onKeyDown={(evento) => {
        const paso = evento.shiftKey ? 0.04 : 0.01;
        const siguiente = { ...cursor };
        if (evento.key === "ArrowLeft") siguiente.columna -= paso;
        else if (evento.key === "ArrowRight") siguiente.columna += paso;
        else if (evento.key === "ArrowUp") siguiente.fila -= paso;
        else if (evento.key === "ArrowDown") siguiente.fila += paso;
        else return;
        evento.preventDefault();
        siguiente.columna = Math.min(1, Math.max(0, siguiente.columna));
        siguiente.fila = Math.min(1, Math.max(0, siguiente.fila));
        setCursor(siguiente);
        informar(siguiente.columna, siguiente.fila);
      }}
    />
  );
}

function extensionDe(malla: Malla | null) {
  if (malla?.latitud_norte != null && malla.latitud_paso != null && malla.longitud_oeste != null && malla.longitud_paso != null && malla.filas > 1) {
    return {
      norte: malla.latitud_norte,
      sur: malla.latitud_norte + malla.latitud_paso * (malla.filas - 1),
      oeste: malla.longitud_oeste,
      este: malla.longitud_oeste + malla.longitud_paso * (malla.columnas - 1),
    };
  }
  return { norte: 72, sur: 30, oeste: -25, este: 45 };
}

function recortarCosta(extension: ReturnType<typeof extensionDe>) {
  const anillos: number[][][] = [];
  for (const feature of COSTA.features) {
    const geometria = feature.geometry;
    const poligonos = geometria.type === "Polygon" ? [geometria.coordinates as number[][][]] : (geometria.coordinates as number[][][][]);
    for (const poligono of poligonos) {
      const anillo = poligono[0];
      if (anillo.some(([lon, lat]) => lon >= extension.oeste - 5 && lon <= extension.este + 5 && lat <= extension.norte + 5 && lat >= extension.sur - 5)) {
        anillos.push(anillo);
      }
    }
  }
  return anillos;
}

function pintar(
  canvas: HTMLCanvasElement,
  extension: ReturnType<typeof extensionDe>,
  costa: number[][][],
  base: Malla | null,
  vectores: Malla | null,
  contorno: Malla | null,
  ruta: Punto[],
  avion: Punto | null,
  cursor: { columna: number; fila: number },
) {
  const rect = canvas.getBoundingClientRect();
  const ancho = Math.max(1, Math.floor(rect.width));
  const alto = Math.max(1, Math.floor(rect.height));
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(ancho * ratio);
  canvas.height = Math.floor(alto * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = "#e7eef6";
  ctx.fillRect(0, 0, ancho, alto);
  if (base?.valores_b64 && base.filas > 1 && base.columnas > 1) {
    const valores = decodificar(base.valores_b64);
    if (valores) ctx.drawImage(imagen(base, valores), 0, 0, ancho, alto);
  }
  ctx.strokeStyle = "#10284e";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const anillo of costa) {
    anillo.forEach(([lon, lat], indice) => {
      const [x, y] = proyectar(lon, lat, extension, ancho, alto);
      if (indice === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
  }
  ctx.stroke();
  dibujarContorno(ctx, contorno ?? base, extension, ancho, alto);
  dibujarVectores(ctx, vectores, extension, ancho, alto);
  if (ruta.length > 1) {
    ctx.beginPath();
    ruta.forEach((punto, indice) => {
      const [x, y] = proyectar(punto.longitud, punto.latitud, extension, ancho, alto);
      if (indice === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#10284e";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  if (avion) {
    const [x, y] = proyectar(avion.longitud, avion.latitud, extension, ancho, alto);
    ctx.fillStyle = "#b42318";
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = "#10284e";
  ctx.strokeRect(cursor.columna * ancho - 6, cursor.fila * alto - 6, 12, 12);
}

function imagen(malla: Malla, valores: Float32Array) {
  const minimo = malla.escala_min ?? malla.minimo ?? 0;
  const maximo = malla.escala_max ?? malla.maximo ?? 1;
  const pixeles = new Uint8ClampedArray(malla.columnas * malla.filas * 4);
  for (let i = 0; i < valores.length; i += 1) {
    const valor = valores[i];
    const color = Number.isFinite(valor) ? colorDe(malla.variable, (valor - minimo) / (maximo - minimo || 1)) : [0, 0, 0, 0];
    pixeles.set(color, i * 4);
  }
  const mapa = new ImageData(pixeles, malla.columnas, malla.filas);
  const auxiliar = document.createElement("canvas");
  auxiliar.width = malla.columnas;
  auxiliar.height = malla.filas;
  auxiliar.getContext("2d")?.putImageData(mapa, 0, 0);
  return auxiliar;
}

function dibujarContorno(
  ctx: CanvasRenderingContext2D,
  malla: Malla | null,
  extension: ReturnType<typeof extensionDe>,
  ancho: number,
  alto: number,
) {
  if (!malla?.valores_b64 || !malla.contornos.length) return;
  const valores = decodificar(malla.valores_b64);
  if (!valores) return;
  ctx.strokeStyle = "#10284e";
  ctx.lineWidth = 1.25;
  for (const nivel of malla.contornos) {
    ctx.beginPath();
    for (const [c0, f0, c1, f1] of isolineas(valores, malla.filas, malla.columnas, nivel)) {
      const [x0, y0] = desdeMalla(malla, c0, f0, extension, ancho, alto);
      const [x1, y1] = desdeMalla(malla, c1, f1, extension, ancho, alto);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }
}

function dibujarVectores(
  ctx: CanvasRenderingContext2D,
  malla: Malla | null,
  extension: ReturnType<typeof extensionDe>,
  ancho: number,
  alto: number,
) {
  if (!malla?.componente_u_b64 || !malla.componente_v_b64) return;
  const u = decodificar(malla.componente_u_b64);
  const v = decodificar(malla.componente_v_b64);
  if (!u || !v) return;
  const paso = Math.max(6, Math.round(malla.columnas / 28));
  ctx.strokeStyle = "#10284e";
  ctx.lineWidth = 1.2;
  for (let fila = paso; fila < malla.filas; fila += paso) {
    for (let columna = paso; columna < malla.columnas; columna += paso) {
      const indice = fila * malla.columnas + columna;
      const este = u[indice];
      const norte = v[indice];
      if (!Number.isFinite(este) || !Number.isFinite(norte)) continue;
      const modulo = Math.hypot(este, norte) || 1;
      const [x, y] = desdeMalla(malla, columna, fila, extension, ancho, alto);
      const dx = (este / modulo) * 12;
      const dy = (-norte / modulo) * 12;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }
  }
}

function desdeMalla(malla: Malla, columna: number, fila: number, extension: ReturnType<typeof extensionDe>, ancho: number, alto: number) {
  const lon = (malla.longitud_oeste ?? extension.oeste) + columna * (malla.longitud_paso ?? 0);
  const lat = (malla.latitud_norte ?? extension.norte) + fila * (malla.latitud_paso ?? 0);
  return proyectar(lon, lat, extension, ancho, alto);
}

function proyectar(lon: number, lat: number, extension: ReturnType<typeof extensionDe>, ancho: number, alto: number) {
  const x = ((lon - extension.oeste) / (extension.este - extension.oeste)) * ancho;
  const y = ((extension.norte - lat) / (extension.norte - extension.sur)) * alto;
  return [x, y];
}

function muestrear(malla: Malla, latitud: number, longitud: number) {
  const valores = decodificar(malla.valores_b64);
  if (!valores || malla.latitud_norte == null || malla.latitud_paso == null || malla.longitud_oeste == null || malla.longitud_paso == null) return "sin dato";
  const fila = (latitud - malla.latitud_norte) / malla.latitud_paso;
  const columna = (longitud - malla.longitud_oeste) / malla.longitud_paso;
  const f0 = Math.floor(fila);
  const c0 = Math.floor(columna);
  if (f0 < 0 || c0 < 0 || f0 >= malla.filas - 1 || c0 >= malla.columnas - 1) return "fuera de la malla";
  const vf = fila - f0;
  const vc = columna - c0;
  const tomar = (f: number, c: number) => valores[f * malla.columnas + c];
  const valor = tomar(f0, c0) * (1 - vf) * (1 - vc) + tomar(f0, c0 + 1) * (1 - vf) * vc + tomar(f0 + 1, c0) * vf * (1 - vc) + tomar(f0 + 1, c0 + 1) * vf * vc;
  return Number.isFinite(valor) ? valor.toFixed(1) : "sin dato";
}

