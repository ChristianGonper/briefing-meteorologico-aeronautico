"""Rutas HTTP. El navegador no consulta Copernicus ni Aviation Weather Center directamente."""

from __future__ import annotations

import base64
from datetime import datetime, timezone

import numpy as np
from fastapi import APIRouter, HTTPException, Query, Request

from skybrief.constantes import (
    FUENTE_ERA5,
    FUENTE_OURAIRPORTS,
    METODO,
    NIVELES_ACCESO_DIRECTO,
    NIVELES_HPA,
)
from skybrief.episodios import EpisodioNoPreparado
from skybrief.esquemas import (
    CampoMalla,
    DetalleTecnico,
    EpisodioResumen,
    ProductoCapa,
    Productos,
    Salud,
    SolicitudRuta,
)
from skybrief.ruta import RutaRechazada, calcular

router = APIRouter(prefix="/api")

_PRESETS = [
    ProductoCapa(id="presion-viento", familia="Superficie", titulo="Presión y viento",
                 lectura="Presión media al nivel del mar, isobaras y viento a 10 m.",
                 base="msl", vectores=True, contornos=["msl"]),
    ProductoCapa(id="presion-nubosidad", familia="Superficie", titulo="Presión y nubosidad",
                 lectura="Isobaras sobre la nubosidad total.", base="nubosidad", contornos=["msl"]),
    ProductoCapa(id="temperatura-superficie", familia="Superficie", titulo="Temperatura a 2 m",
                 lectura="Temperatura del aire junto al suelo.", base="temperatura_2m"),
    ProductoCapa(id="precipitacion", familia="Superficie", titulo="Precipitación de la última hora",
                 lectura="Agua acumulada durante la hora que termina a la hora seleccionada.",
                 base="precipitacion", advertencia="Es una acumulación horaria, no una intensidad instantánea."),
    ProductoCapa(id="t850", familia="Atmósfera baja y media", titulo="Temperatura y viento a 850 hPa",
                 lectura="Temperatura con vectores de viento en el mismo nivel y hora.",
                 base="temperatura", nivel_hpa=850, vectores=True),
    ProductoCapa(id="rh700", familia="Atmósfera baja y media", titulo="Humedad y viento a 700 hPa",
                 lectura="Humedad relativa con viento del mismo nivel.", base="humedad", nivel_hpa=700, vectores=True),
    ProductoCapa(id="z500", familia="Atmósfera baja y media", titulo="Geopotencial a 500 hPa",
                 lectura="Altura geopotencial; se puede añadir temperatura o viento del mismo nivel.",
                 base="geopotencial", nivel_hpa=500, contornos=["geopotencial"]),
    ProductoCapa(id="viento350", familia="Atmósfera alta", titulo="Viento y temperatura a 350 hPa",
                 lectura="Viento en altura con la temperatura del mismo nivel.",
                 base="velocidad_viento", nivel_hpa=350, vectores=True, contornos=["temperatura"]),
    ProductoCapa(id="chorro300", familia="Atmósfera alta", titulo="Viento a 300 hPa",
                 lectura="Velocidad y dirección del viento. El contorno marca viento intenso, no turbulencia.",
                 base="velocidad_viento", nivel_hpa=300, vectores=True, contornos=["velocidad_viento"],
                 advertencia="La corriente en chorro se lee como viento. No es una categoría de turbulencia."),
    ProductoCapa(id="chorro250", familia="Atmósfera alta", titulo="Viento a 250 hPa",
                 lectura="Velocidad y dirección del viento para reconocer el chorro.",
                 base="velocidad_viento", nivel_hpa=250, vectores=True, contornos=["velocidad_viento"],
                 advertencia="La corriente en chorro se lee como viento. No es una categoría de turbulencia."),
    ProductoCapa(id="chorro200", familia="Atmósfera alta", titulo="Viento a 200 hPa",
                 lectura="Velocidad y dirección del viento en el nivel más alto preparado.",
                 base="velocidad_viento", nivel_hpa=200, vectores=True, contornos=["velocidad_viento"],
                 advertencia="La corriente en chorro se lee como viento. No es una categoría de turbulencia."),
]


def _resumenes(request: Request) -> list[EpisodioResumen]:
    almacen = request.app.state.almacen
    resumenes = []
    for fecha, episodio in almacen._episodios.items():
        resumenes.append(EpisodioResumen(
            fecha=fecha,
            estado=episodio.uso if episodio.preparado else "no_preparado",
            horas_utc=episodio.horas(),
            variables_ausentes=episodio.variables_ausentes() if episodio.preparado else [],
            motivo=episodio.resumen_motivo(),
        ))
    return resumenes


@router.get("/salud", response_model=Salud)
def salud(request: Request) -> Salud:
    catalogo = request.app.state.catalogo.respuesta(limite=0)
    return Salud(servicio="skybrief", version=request.app.version, catalogo=catalogo, episodios=_resumenes(request))


@router.get("/catalogo")
def catalogo(request: Request, q: str = "", limite: int = Query(20, ge=1, le=50)):
    return request.app.state.catalogo.respuesta(q, limite)


@router.get("/aeropuertos/{oaci}")
def aeropuerto(oaci: str, request: Request):
    encontrado = request.app.state.catalogo.obtener(oaci)
    if encontrado is None:
        raise HTTPException(404, "Ese código no está en el catálogo cargado.")
    return encontrado


@router.get("/episodios", response_model=list[EpisodioResumen])
def episodios(request: Request) -> list[EpisodioResumen]:
    return _resumenes(request)


@router.get("/productos", response_model=Productos)
def productos() -> Productos:
    return Productos(
        niveles_hpa=list(NIVELES_HPA),
        accesos_directos_hpa=list(NIVELES_ACCESO_DIRECTO),
        presets=_PRESETS,
        variables_explorador=["velocidad_viento", "temperatura", "humedad", "geopotencial", "agua_liquida"],
    )


@router.get("/episodios/{fecha}/campo", response_model=CampoMalla)
def campo(
    fecha: str,
    request: Request,
    variable: str,
    hora: int = Query(ge=0, le=23),
    nivel: int | None = None,
) -> CampoMalla:
    if variable not in {
        "velocidad_viento", "temperatura", "humedad", "geopotencial", "agua_liquida",
        "msl", "temperatura_2m", "nubosidad", "precipitacion", "viento_10m",
    }:
        raise HTTPException(422, "Esa variable no forma parte de los productos de esta versión.")
    try:
        episodio = request.app.state.almacen.requerir(fecha)
    except KeyError as error:
        raise HTTPException(404, "Ese episodio no forma parte de esta versión.") from error
    except EpisodioNoPreparado as error:
        raise HTTPException(409, error.mensaje) from error
    momento = datetime.fromisoformat(f"{fecha}T{hora:02d}:00:00+00:00")
    crudo = episodio.malla(momento, variable, None if nivel is None else float(nivel))
    valores = crudo.pop("valores", None)
    componente_u = crudo.pop("componente_u", None)
    componente_v = crudo.pop("componente_v", None)
    return CampoMalla(
        **crudo,
        valores_b64=_b64(valores),
        componente_u_b64=_b64(componente_u),
        componente_v_b64=_b64(componente_v),
    )


@router.post("/rutas")
def rutas(solicitud: SolicitudRuta, request: Request):
    try:
        return calcular(request.app.state.almacen, request.app.state.catalogo, solicitud)
    except RutaRechazada as error:
        raise HTTPException(error.codigo, error.mensaje) from error


@router.get("/partes/{oaci}")
def partes(oaci: str, request: Request, forzar: bool = False):
    try:
        return request.app.state.partes.ficha(request.app.state.catalogo, oaci, forzar=forzar)
    except KeyError as error:
        raise HTTPException(404, "Ese código no está en el catálogo cargado.") from error


@router.get("/detalle", response_model=DetalleTecnico)
def detalle(request: Request) -> DetalleTecnico:
    return DetalleTecnico(
        texto=(
            "Los episodios son reanálisis ERA5. "
            "La ruta es la geodésica WGS84 entre los dos aeropuertos, recorrida a 700 km/h. "
            "El perfil usa la altitud de presión y la sitúa en el campo con la presión estándar y el geopotencial de ERA5. "
            "No se interpolan horas: el mapa, el perfil y los indicadores cambian de campo al llegar la hora siguiente. "
            "Los niveles cuya presión no es menor que la presión superficial de los nodos vecinos se excluyen. "
            "Cuando la presión ISA de la altitud solicitada queda bajo la superficie modelada, se evalúa en la presión superficial y se muestran ambas presiones. "
            "La capa superficial usa viento a 10 m y temperatura a 2 m; carece de humedad, agua líquida y deformación propias. "
            "Los indicadores que necesitan esas variables quedan sin dato en la interpolación con esa capa. "
            "Fuera de la malla no se extrapola."
        ),
        metodo=METODO,
        episodios=_resumenes(request),
        atribucion=[
            f"Campos atmosféricos: {FUENTE_ERA5}. Copernicus Climate Change Service.",
            f"Aeropuertos y pistas: {FUENTE_OURAIRPORTS}, dominio público.",
            "Partes actuales: Aviation Weather Center Data API.",
            "Costa del mapa: Natural Earth, dominio público, escala 1:110 millones.",
        ],
    )


def _b64(malla: np.ndarray | None) -> str | None:
    if malla is None:
        return None
    datos = np.ascontiguousarray(malla, dtype="<f4")
    return base64.b64encode(datos.tobytes()).decode("ascii")


def ahora_utc() -> datetime:
    return datetime.now(timezone.utc)
