import { useEffect, useMemo, useState } from "react";
import { calcularRuta, obtenerCampo, type Episodio, type Malla, type Ruta } from "../api";
import { SelectorAeropuerto } from "../componentes/SelectorAeropuerto";
import { Lienzo } from "../mapa/Lienzo";

export function RutaVista({ origen, destino, episodio, salida, fl, episodios, onCambio }: {
  origen: string;
  destino: string;
  episodio: string;
  salida: string;
  fl: number;
  episodios: Episodio[];
  onCambio: (cambios: Record<string, string | number>) => void;
}) {
  const [ruta, setRuta] = useState<Ruta | null>(null);
  const [error, setError] = useState("");
  const [campo, setCampo] = useState<Malla | null>(null);
  const [fraccion, setFraccion] = useState(0);
  const [reproduciendo, setReproduciendo] = useState(false);
  const reducido = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  function calcular() {
    setError("");
    calcularRuta({ episodio, origen, destino, salida: `${episodio}T${salida}:00Z`, fl })
      .then((respuesta) => { setRuta(respuesta); setFraccion(0); })
      .catch((motivo: Error) => { setRuta(null); setError(motivo.message); });
  }

  const muestra = ruta ? ruta.muestras[Math.min(ruta.muestras.length - 1, Math.round(fraccion * (ruta.muestras.length - 1)))] : null;
  const horaCampo = muestra ? new Date(muestra.hora_campo).getUTCHours() : 12;

  useEffect(() => {
    if (!muestra) return;
    obtenerCampo(episodio, horaCampo, "velocidad_viento", 250).then(setCampo).catch(() => setCampo(null));
  }, [episodio, horaCampo, Boolean(muestra)]);

  useEffect(() => {
    if (!reproduciendo || reducido || !ruta) return;
    let marco = 0;
    let anterior = performance.now();
    const duracionMs = ruta.duracion_minutos * 60 * 1000;
    const paso = (ahora: number) => {
      const avance = (ahora - anterior) / duracionMs * 120;
      anterior = ahora;
      setFraccion((valor) => {
        const siguiente = valor + avance;
        if (siguiente >= 1) { setReproduciendo(false); return 1; }
        return siguiente;
      });
      marco = requestAnimationFrame(paso);
    };
    marco = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(marco);
  }, [reproduciendo, reducido, ruta]);

  return (
    <section className="con-mapa">
      <aside>
        <SelectorAeropuerto etiqueta="Origen" valor={origen} onCambio={(codigo) => onCambio({ origen: codigo })} />
        <SelectorAeropuerto etiqueta="Destino" valor={destino} onCambio={(codigo) => onCambio({ destino: codigo })} />
        <label>Episodio
          <select value={episodio} onChange={(evento) => onCambio({ episodio: evento.target.value })}>
            {episodios.map((item) => <option key={item.fecha} value={item.fecha}>{item.fecha}</option>)}
          </select>
        </label>
        <label>Salida UTC
          <input type="time" value={salida} onChange={(evento) => onCambio({ salida: evento.target.value })} />
        </label>
        <button type="button" onClick={calcular}>Calcular ruta</button>
        <details>
          <summary>Crucero, ahora FL{fl}</summary>
          <label>Nivel de crucero
            <input type="range" min={200} max={360} step={10} value={fl} onChange={(evento) => onCambio({ fl: Number(evento.target.value) })} />
          </label>
        </details>
        {error && <p className="aviso" role="alert">{error}</p>}
        {ruta && (
          <>
            <p>{ruta.distancia_km} km · {ruta.velocidad_kmh} km/h · {ruta.duracion_minutos} min</p>
            <p className="nota">Salida {ruta.salida.slice(11, 16)} UTC, llegada {ruta.llegada.slice(11, 16)} UTC. Ventana de {ruta.primera_salida.slice(11, 16)} a {ruta.ultima_salida.slice(11, 16)}.</p>
            {ruta.nota_perfil && <p>{ruta.nota_perfil}</p>}
            <ul>{ruta.lecturas.map((linea) => <li key={linea}>{linea}</li>)}</ul>
            <Pista titulo="Origen" seleccion={ruta.pista_origen} />
            <Pista titulo="Destino" seleccion={ruta.pista_destino} />
            <details>
              <summary>Método</summary>
              {Object.entries(ruta.metodo).map(([clave, texto]) => (
                <p key={clave}><strong>{texto.nombre}</strong> {texto.expresion} {texto.ambito} {texto.cortes} {texto.limite}</p>
              ))}
            </details>
          </>
        )}
      </aside>
      <div className="escena">
        <Lienzo
          base={campo}
          vectores={campo}
          contorno={campo}
          ruta={ruta?.muestras ?? []}
          avion={muestra}
        />
        <p className="nota">
          {muestra
            ? `Hora simulada ${muestra.instante.slice(11, 16)} UTC · campo ${muestra.hora_campo.slice(11, 16)} UTC · ${muestra.fase} · ${Math.round(muestra.altitud_presion_ft)} ft · viento a 250 hPa`
            : "La ruta todavía no está calculada."}
        </p>
        {campo?.nota && <p className="nota">{campo.nota} Este mapa de viento no es el indicador de turbulencia.</p>}
        <div className="reproductor">
          <button type="button" onClick={() => reducido ? setFraccion((valor) => Math.min(1, valor + 1 / 60)) : setReproduciendo((valor) => !valor)} disabled={!ruta}>
            {reproduciendo ? "Pausar" : reducido ? "Avanzar un minuto" : "Reproducir"}
          </button>
          <label className="crece">Posición
            <input type="range" min={0} max={1000} value={Math.round(fraccion * 1000)} disabled={!ruta}
              onChange={(evento) => { setReproduciendo(false); setFraccion(Number(evento.target.value) / 1000); }}
              aria-valuetext={muestra ? muestra.instante.slice(11, 16) : "sin ruta"} />
          </label>
        </div>
        {ruta && <Perfil ruta={ruta} fraccion={fraccion} />}
      </div>
    </section>
  );
}

function Pista({ titulo, seleccion }: { titulo: string; seleccion: Ruta["pista_origen"] }) {
  return (
    <div>
      <h2>Pista en {titulo.toLowerCase()}</h2>
      <p>{seleccion.titulo}. {seleccion.motivo}</p>
    </div>
  );
}

function Perfil({ ruta, fraccion }: { ruta: Ruta; fraccion: number }) {
  const ancho = 640;
  const alto = 220;
  const maximo = Math.max(...ruta.muestras.map((muestra) => muestra.altitud_presion_ft), 1);
  const puntos = ruta.muestras.map((muestra) => {
    const x = (muestra.distancia_km / ruta.distancia_km) * (ancho - 32) + 16;
    const y = alto - 24 - (muestra.altitud_presion_ft / maximo) * (alto - 48);
    return `${x},${y}`;
  }).join(" ");
  const indice = Math.min(ruta.muestras.length - 1, Math.round(fraccion * (ruta.muestras.length - 1)));
  const actual = ruta.muestras[indice];
  const x = (actual.distancia_km / ruta.distancia_km) * (ancho - 32) + 16;
  const y = alto - 24 - (actual.altitud_presion_ft / maximo) * (alto - 48);
  return (
    <figure>
      <figcaption>Perfil de altitud de presión. Máximo {Math.round(ruta.altitud_maxima_ft)} ft. {ruta.hay_crucero ? `Crucero FL${ruta.fl}.` : "Sin tramo de crucero."}</figcaption>
      <svg viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={`Perfil hasta ${Math.round(ruta.altitud_maxima_ft)} pies`}>
        <polyline points={puntos} fill="none" stroke="#255ea8" strokeWidth="3" />
        <circle cx={x} cy={y} r="6" fill="#b42318" />
        <text x="16" y="20" fill="#5d6f8a" fontSize="14">ft de presión</text>
        <text x="16" y={alto - 6} fill="#5d6f8a" fontSize="14">0 km</text>
        <text x={ancho - 80} y={alto - 6} fill="#5d6f8a" fontSize="14">{ruta.distancia_km} km</text>
      </svg>
      {actual.temperatura_c != null && <p className="nota">En el marcador: {actual.temperatura_c} °C, viento {actual.viento_mps ?? "sin dato"} m/s.</p>}
    </figure>
  );
}
