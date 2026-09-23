import { useEffect, useState } from "react";
import { obtenerDetalle, obtenerSalud, type Episodio } from "./api";
import { Actual } from "./vistas/Actual";
import { Entrada } from "./vistas/Entrada";
import { RutaVista } from "./vistas/RutaVista";
import { Sinoptico } from "./vistas/Sinoptico";

type Estado = {
  vista: string;
  origen: string;
  destino: string;
  episodio: string;
  hora: number;
  salida: string;
  fl: number;
};

const INICIAL: Estado = {
  vista: "entrada", origen: "LEBL", destino: "LEMD", episodio: "2023-11-02", hora: 12, salida: "12:00", fl: 300,
};

export function App() {
  const [estado, setEstado] = useState<Estado>(() => {
    const guardado = localStorage.getItem("skybrief-estado");
    return guardado ? { ...INICIAL, ...JSON.parse(guardado), vista: ubicacion() } : { ...INICIAL, vista: ubicacion() };
  });
  const [episodios, setEpisodios] = useState<Episodio[]>([]);
  const [catalogo, setCatalogo] = useState("Cargando el catálogo…");
  const [detalle, setDetalle] = useState("");
  const [atribucion, setAtribucion] = useState<string[]>([]);

  useEffect(() => {
    localStorage.setItem("skybrief-estado", JSON.stringify({ ...estado, vista: undefined }));
  }, [estado]);

  useEffect(() => {
    obtenerSalud().then((salud) => {
      setEpisodios(salud.episodios);
      setCatalogo(`${salud.catalogo.total} aeropuertos en estado «${salud.catalogo.estado}». ${salud.catalogo.motivo}`);
    }).catch(() => setCatalogo("El servicio local no responde. Arranca la API en el puerto 8000."));
    obtenerDetalle().then((datos) => { setDetalle(datos.texto); setAtribucion(datos.atribucion); }).catch(() => undefined);
    const alCambiar = () => setEstado((actual) => ({ ...actual, vista: ubicacion() }));
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  function ir(vista: string, cambios: Record<string, string | number> = {}) {
    window.location.hash = vista === "entrada" ? "" : `#/${vista}`;
    setEstado((actual) => ({ ...actual, ...cambios, vista }));
  }

  return (
    <>
      <a className="salto" href="#contenido">Saltar al contenido</a>
      <header>
        <p className="marca">AeroLab</p>
        <p className="aplicacion">SkyBrief</p>
        <nav aria-label="Tareas">
          <a href="#/" aria-current={estado.vista === "entrada" ? "page" : undefined}>Inicio</a>
          <a href="#/actual" aria-current={estado.vista === "actual" ? "page" : undefined}>Aeropuerto</a>
          <a href="#/sinoptico" aria-current={estado.vista === "sinoptico" ? "page" : undefined}>Mapa</a>
          <a href="#/ruta" aria-current={estado.vista === "ruta" ? "page" : undefined}>Ruta</a>
        </nav>
      </header>
      <main id="contenido">
        {estado.vista === "entrada" && <Entrada onIr={ir} catalogo={catalogo} episodios={episodios} />}
        {estado.vista === "actual" && <Actual oaci={estado.origen} onOaci={(origen) => setEstado({ ...estado, origen })} />}
        {estado.vista === "sinoptico" && (
          <Sinoptico episodio={estado.episodio} hora={estado.hora} episodios={episodios}
            onEpisodio={(episodio) => setEstado({ ...estado, episodio })} onHora={(hora) => setEstado({ ...estado, hora })} />
        )}
        {estado.vista === "ruta" && (
          <RutaVista {...estado} episodios={episodios} onCambio={(cambios) => setEstado({ ...estado, ...cambios })} />
        )}
      </main>
      <footer>
        <details>
          <summary>Fuentes y alcance</summary>
          <p>{detalle}</p>
          <ul>{atribucion.map((linea) => <li key={linea}>{linea}</li>)}</ul>
        </details>
      </footer>
    </>
  );
}

function ubicacion() {
  const vista = window.location.hash.replace("#/", "");
  return ["actual", "sinoptico", "ruta"].includes(vista) ? vista : "entrada";
}
