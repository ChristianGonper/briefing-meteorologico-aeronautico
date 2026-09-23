type Props = {
  onIr: (vista: string, cambios?: Record<string, string | number>) => void;
  catalogo: string;
  episodios: { fecha: string; estado: string; motivo: string }[];
};

export function Entrada({ onIr, catalogo, episodios }: Props) {
  return (
    <section className="entrada">
      <p className="lead">
        Tres consultas distintas: el parte actual de un aeropuerto, el mapa de un episodio ya preparado
        y la geodésica entre dos aeropuertos con su perfil. La hora de hoy no se mezcla con la del episodio.
      </p>
      <div className="tarjetas">
        <article>
          <h2>Aeropuerto actual</h2>
          <p>METAR y TAF más recientes, en síntesis, desglose y texto original.</p>
          <button type="button" onClick={() => onIr("actual", { origen: "LELN" })}>Abrir León</button>
        </article>
        <article>
          <h2>Mapa sinóptico</h2>
          <p>La situación europea de un episodio, sin necesidad de elegir una ruta.</p>
          <button type="button" onClick={() => onIr("sinoptico", { episodio: "2023-11-02", hora: 12 })}>Ver el viento del 2 de noviembre</button>
        </article>
        <article>
          <h2>Ruta del episodio</h2>
          <p>Distancia, duración a 700 km/h, perfil y tres indicadores recalculados.</p>
          <button type="button" onClick={() => onIr("ruta", { origen: "LEBL", destino: "LEMD", episodio: "2024-03-01" })}>Barcelona–Madrid</button>
        </article>
      </div>
      <p className="nota">{catalogo}</p>
      <ul className="notas">
        {episodios.map((episodio) => (
          <li key={episodio.fecha}><strong>{fechaLarga(episodio.fecha)}</strong> — {episodio.estado === "concurso" ? "jornada preparada" : episodio.motivo}</li>
        ))}
      </ul>
    </section>
  );
}

function fechaLarga(fecha: string) {
  return new Date(`${fecha}T00:00:00Z`).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
