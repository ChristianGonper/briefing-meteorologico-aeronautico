import { useEffect, useState } from "react";
import { obtenerCampo, obtenerProductos, type Episodio, type Malla, type Producto } from "../api";
import { Lienzo } from "../mapa/Lienzo";

const SUPERFICIE = new Set(["msl", "temperatura_2m", "nubosidad", "precipitacion", "viento_10m"]);

export function Sinoptico({ episodio, hora, episodios, onEpisodio, onHora }: {
  episodio: string;
  hora: number;
  episodios: Episodio[];
  onEpisodio: (fecha: string) => void;
  onHora: (hora: number) => void;
}) {
  const [presets, setPresets] = useState<Producto[]>([]);
  const [niveles, setNiveles] = useState<number[]>([]);
  const [variables, setVariables] = useState<string[]>([]);
  const [preset, setPreset] = useState("chorro250");
  const [baseId, setBaseId] = useState("velocidad_viento");
  const [nivel, setNivel] = useState(250);
  const [verVectores, setVerVectores] = useState(true);
  const [verContornos, setVerContornos] = useState(true);
  const [base, setBase] = useState<Malla | null>(null);
  const [vectores, setVectores] = useState<Malla | null>(null);
  const [contorno, setContorno] = useState<Malla | null>(null);
  const [lectura, setLectura] = useState("Pulsa el mapa o muévelo con las flechas para leer un punto.");
  const [error, setError] = useState("");
  const actual = episodios.find((item) => item.fecha === episodio);
  const elegido = presets.find((item) => item.id === preset);

  useEffect(() => {
    obtenerProductos().then((datos) => {
      setPresets(datos.presets);
      setNiveles(datos.niveles_hpa);
      setVariables(datos.variables_explorador);
    }).catch((motivo: Error) => setError(motivo.message));
  }, []);

  useEffect(() => {
    if (!elegido) return;
    setBaseId(elegido.base);
    if (elegido.nivel_hpa) setNivel(elegido.nivel_hpa);
    setVerVectores(elegido.vectores);
    setVerContornos(elegido.contornos.length > 0);
  }, [preset]);

  useEffect(() => {
    let vigente = true;
    setError("");
    const nivelBase = SUPERFICIE.has(baseId) ? null : nivel;
    obtenerCampo(episodio, hora, baseId, nivelBase).then((malla) => {
      if (vigente) setBase(malla);
    }).catch((motivo: Error) => vigente && setError(motivo.message));
    if (verVectores) {
      const variable = SUPERFICIE.has(baseId) ? "viento_10m" : "velocidad_viento";
      const nivelViento = variable === "viento_10m" ? null : nivel;
      obtenerCampo(episodio, hora, variable, nivelViento).then((malla) => vigente && setVectores(malla)).catch(() => vigente && setVectores(null));
    } else setVectores(null);
    const contornoId = elegido?.contornos[0];
    if (verContornos && contornoId && contornoId !== baseId) {
      const nivelContorno = SUPERFICIE.has(contornoId) ? null : nivel;
      obtenerCampo(episodio, hora, contornoId, nivelContorno).then((malla) => vigente && setContorno(malla)).catch(() => vigente && setContorno(null));
    } else setContorno(null);
    return () => { vigente = false; };
  }, [episodio, hora, baseId, nivel, verVectores, verContornos, elegido]);

  const familias = [...new Set(presets.map((item) => item.familia))];
  return (
    <section className="con-mapa">
      <aside>
        <label>Episodio
          <select value={episodio} onChange={(evento) => onEpisodio(evento.target.value)}>
            {episodios.map((item) => <option key={item.fecha} value={item.fecha}>{item.fecha}</option>)}
          </select>
        </label>
        <label>Hora UTC
          <input type="range" min={0} max={23} value={hora} onChange={(evento) => onHora(Number(evento.target.value))} aria-valuetext={`${hora}:00 UTC`} />
        </label>
        <p className="nota">{hora.toString().padStart(2, "0")}:00 UTC · {actual?.motivo}</p>
        {familias.map((familia) => (
          <div key={familia}>
            <h2>{familia}</h2>
            {presets.filter((item) => item.familia === familia).map((item) => (
              <button key={item.id} type="button" className={item.id === preset ? "elegido" : ""} onClick={() => setPreset(item.id)}>{item.titulo}</button>
            ))}
          </div>
        ))}
        <details>
          <summary>Explorar otro nivel</summary>
          <label>Base
            <select value={baseId} onChange={(evento) => setBaseId(evento.target.value)}>
              {variables.map((variable) => <option key={variable} value={variable}>{variable.replaceAll("_", " ")}</option>)}
              <option value="msl">presión al nivel del mar</option>
              <option value="temperatura_2m">temperatura a 2 m</option>
              <option value="nubosidad">nubosidad</option>
              <option value="precipitacion">precipitación</option>
            </select>
          </label>
          {!SUPERFICIE.has(baseId) && (
            <label>Nivel
              <select value={nivel} onChange={(evento) => setNivel(Number(evento.target.value))}>
                {niveles.map((item) => <option key={item} value={item}>{item} hPa</option>)}
              </select>
            </label>
          )}
          <label className="check"><input type="checkbox" checked={verVectores} onChange={(evento) => setVerVectores(evento.target.checked)} /> Vectores de viento del mismo nivel</label>
          <label className="check"><input type="checkbox" checked={verContornos} onChange={(evento) => setVerContornos(evento.target.checked)} /> Contornos</label>
        </details>
        {elegido?.advertencia && <p className="aviso">{elegido.advertencia}</p>}
        {base?.nota && <p className="nota">{base.nota}</p>}
        {base?.estado === "sin_dato" && <p className="aviso">Esta capa no está disponible: {base.nota}</p>}
        {error && <p className="aviso" role="alert">{error}</p>}
      </aside>
      <div className="escena">
        <Lienzo base={base} vectores={verVectores ? vectores ?? base : null} contorno={verContornos ? contorno ?? base : null} onLectura={setLectura} />
        <Leyenda malla={base} />
        <p className="lectura" aria-live="polite">{lectura}</p>
      </div>
    </section>
  );
}

function Leyenda({ malla }: { malla: Malla | null }) {
  if (!malla || malla.estado !== "disponible") return <p className="leyenda">Sin escala: la capa no tiene datos.</p>;
  const minimo = malla.escala_min ?? malla.minimo;
  const maximo = malla.escala_max ?? malla.maximo;
  return (
    <p className="leyenda">
      {malla.titulo}, {malla.nivel}. Escala de {minimo?.toFixed(0)} a {maximo?.toFixed(0)} {malla.unidad}. El color no es el único dato: la inspección muestra el número.
    </p>
  );
}
