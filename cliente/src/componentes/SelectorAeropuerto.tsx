import { useEffect, useId, useState } from "react";
import { buscarAeropuertos, type Aeropuerto } from "../api";

type Props = {
  etiqueta: string;
  valor: string;
  onCambio: (oaci: string) => void;
};

export function SelectorAeropuerto({ etiqueta, valor, onCambio }: Props) {
  const listaId = useId();
  const [texto, setTexto] = useState(valor);
  const [opciones, setOpciones] = useState<Aeropuerto[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  useEffect(() => setTexto(valor), [valor]);

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      buscarAeropuertos(texto).then((respuesta) => setOpciones(respuesta.aeropuertos)).catch(() => setOpciones([]));
    }, 200);
    return () => window.clearTimeout(temporizador);
  }, [texto]);

  function elegir(aeropuerto: Aeropuerto) {
    onCambio(aeropuerto.oaci);
    setTexto(aeropuerto.oaci);
    setAbierto(false);
  }

  return (
    <div className="campo">
      <label htmlFor={`${listaId}-entrada`}>{etiqueta}</label>
      <input
        id={`${listaId}-entrada`}
        role="combobox"
        aria-expanded={abierto}
        aria-controls={listaId}
        aria-autocomplete="list"
        value={texto}
        onFocus={() => setAbierto(true)}
        onChange={(evento) => {
          setTexto(evento.target.value.toUpperCase());
          setAbierto(true);
          setActivo(0);
        }}
        onKeyDown={(evento) => {
          if (evento.key === "ArrowDown") {
            evento.preventDefault();
            setActivo((indice) => Math.min(opciones.length - 1, indice + 1));
          } else if (evento.key === "ArrowUp") {
            evento.preventDefault();
            setActivo((indice) => Math.max(0, indice - 1));
          } else if (evento.key === "Enter" && opciones[activo]) {
            evento.preventDefault();
            elegir(opciones[activo]);
          } else if (evento.key === "Escape") setAbierto(false);
        }}
      />
      {abierto && opciones.length > 0 && (
        <ul id={listaId} role="listbox" className="opciones">
          {opciones.map((aeropuerto, indice) => (
            <li key={aeropuerto.oaci} role="option" aria-selected={indice === activo}>
              <button type="button" className={indice === activo ? "activa" : ""} onClick={() => elegir(aeropuerto)}>
                <strong>{aeropuerto.oaci}</strong> {aeropuerto.nombre}
                <span>{[aeropuerto.ciudad, aeropuerto.pais].filter(Boolean).join(", ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
