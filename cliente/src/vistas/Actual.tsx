import { useEffect, useState } from "react";
import { horaLegible, obtenerFicha, type Ficha, type Parte } from "../api";
import { SelectorAeropuerto } from "../componentes/SelectorAeropuerto";

export function Actual({ oaci, onOaci }: { oaci: string; onOaci: (codigo: string) => void }) {
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  function cargar(forzar = false) {
    setCargando(true);
    setError("");
    obtenerFicha(oaci, forzar).then(setFicha).catch((motivo: Error) => setError(motivo.message)).finally(() => setCargando(false));
  }

  useEffect(() => { cargar(false); }, [oaci]);

  return (
    <section>
      <div className="barra">
        <SelectorAeropuerto etiqueta="Aeropuerto" valor={oaci} onCambio={onOaci} />
        <button type="button" onClick={() => cargar(true)} disabled={cargando}>Actualizar parte</button>
      </div>
      {error && <p className="aviso" role="alert">{error}</p>}
      {ficha && (
        <>
          {ficha.aviso && <p className="aviso">{ficha.aviso}</p>}
          <p className="nota">
            Consulta: {horaLegible(ficha.consultado_en)} · origen de esta respuesta: {ficha.origen_consulta}
          </p>
          <div className="dos">
            <PartePanel parte={ficha.metar} />
            <PartePanel parte={ficha.taf} />
          </div>
          <article className="panel">
            <h2>Selección de pista</h2>
            <p>{ficha.pista.titulo}. Viento {ficha.pista.direccion_texto}{ficha.pista.velocidad_kt != null ? ` a ${ficha.pista.velocidad_kt} kt` : ""}{ficha.pista.racha_kt != null ? `, rachas ${ficha.pista.racha_kt} kt` : ""}.</p>
            <p>{ficha.pista.motivo}</p>
            <ul>
              {ficha.pista.cabeceras.map((cabecera) => (
                <li key={cabecera.identificador}>
                  {ficha.pista.destacadas.includes(cabecera.identificador) ? "Destacada " : ""}
                  {cabecera.identificador} ({cabecera.orientacion_verdadera_grados}°): cara {cabecera.viento_de_cara_kt} kt, cruzado {Math.abs(cabecera.viento_cruzado_kt)} kt por la {cabecera.lado_cruzado}
                  {cabecera.racha_de_cara_kt != null ? `; racha de cara ${cabecera.racha_de_cara_kt} kt` : ""}
                </li>
              ))}
            </ul>
            <p className="nota">{ficha.alcance_pista}</p>
          </article>
        </>
      )}
    </section>
  );
}

function PartePanel({ parte }: { parte: Parte }) {
  const [lectura, setLectura] = useState<"sintesis" | "desglose" | "original">("sintesis");
  const momento = parte.observado_en || parte.emitido_en;
  return (
    <article className="panel">
      <h2>{parte.tipo}</h2>
      <p className="nota">
        {parte.estado === "ausente" ? "Sin parte disponible" : parte.estado === "caducado" ? "Fuera de validez" : "Disponible"}
        {momento ? ` · ${horaLegible(momento)}` : ""}
        {parte.valido_desde ? ` · válido ${horaLegible(parte.valido_desde)} – ${horaLegible(parte.valido_hasta)}` : ""}
      </p>
      <div className="segmento" role="tablist" aria-label={`Lectura del ${parte.tipo}`}>
        {(["sintesis", "desglose", "original"] as const).map((opcion) => (
          <button key={opcion} type="button" role="tab" aria-selected={lectura === opcion} onClick={() => setLectura(opcion)}>
            {opcion === "sintesis" ? "Síntesis" : opcion === "desglose" ? "Desglose" : "Original"}
          </button>
        ))}
      </div>
      {lectura === "sintesis" && <p>{parte.sintesis}</p>}
      {lectura === "desglose" && (
        <ul>{parte.grupos.map((grupo) => <li key={grupo.codigo}><strong>{grupo.titulo}</strong> {grupo.codigo}: {grupo.lectura}</li>)}</ul>
      )}
      {lectura === "original" && <pre>{parte.original || "Sin parte disponible"}</pre>}
    </article>
  );
}
