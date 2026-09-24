"""Geodésica, perfil, indicadores y pista de una ruta dentro de un episodio."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone

from skybrief.catalogo import Catalogo, cabeceras_de
from skybrief.constantes import FL_INICIAL, FL_MAX, FL_MIN, FUENTE_ERA5, METODO, VELOCIDAD_KMH
from skybrief.episodios import Almacen, EpisodioNoPreparado
from skybrief.esquemas import (
    IndicadorMuestra,
    MuestraRuta,
    RutaRespuesta,
    SeleccionPista,
    SolicitudRuta,
    TramoIndicador,
)
from skybrief.geodesia import muestras_geodesicas
from skybrief.indicadores import evaluar
from skybrief.perfil import construir_perfil, presion_isa_hpa
from skybrief.pista import direccion_desde_componentes, seleccionar_pista

_INTENSIDAD = {"alto": 3, "medio": 2, "bajo": 1}
_NOMBRE = {
    "ellrod1": "Ellrod1",
    "cizalladura": "Cizalladura vertical",
    "engelamiento": "Potencial de engelamiento",
}


class RutaRechazada(Exception):
    def __init__(self, mensaje: str, codigo: int = 422) -> None:
        self.mensaje = mensaje
        self.codigo = codigo
        super().__init__(mensaje)


def calcular(almacen: Almacen, catalogo: Catalogo, solicitud: SolicitudRuta) -> RutaRespuesta:
    if not FL_MIN <= solicitud.fl <= FL_MAX or solicitud.fl % 10 != 0:
        raise RutaRechazada("El nivel de crucero va de FL200 a FL360, de 1000 en 1000 ft.")
    if solicitud.origen.upper() == solicitud.destino.upper():
        raise RutaRechazada("El origen y el destino tienen que ser aeropuertos distintos.")
    origen = catalogo.obtener(solicitud.origen)
    destino = catalogo.obtener(solicitud.destino)
    if origen is None or destino is None:
        raise RutaRechazada("Alguno de los aeropuertos no está en el catálogo cargado.", 404)
    try:
        episodio = almacen.requerir(solicitud.episodio)
    except KeyError as error:
        raise RutaRechazada("Ese episodio no forma parte de esta versión.", 404) from error
    except EpisodioNoPreparado as error:
        raise RutaRechazada(error.mensaje, 409) from error

    puntos = muestras_geodesicas(origen.latitud, origen.longitud, destino.latitud, destino.longitud)
    distancia = puntos[-1][0]
    duracion = timedelta(hours=distancia / VELOCIDAD_KMH)
    salida = solicitud.salida.astimezone(timezone.utc)
    horas = episodio.horas()
    primera = min(horas)
    limite = episodio.cubre_hasta()
    if limite is None:
        raise RutaRechazada(episodio.resumen_motivo(), 409)
    ultima = limite - duracion
    if ultima < primera:
        raise RutaRechazada(
            "Con las horas preparadas de este episodio no cabe el vuelo completo. "
            "No se ofrece una salida que termine fuera de los campos disponibles.",
        )
    llegada = salida + duracion
    if salida < primera or llegada > limite:
        raise RutaRechazada(
            f"Esa salida no deja el vuelo dentro de las horas disponibles. "
            f"La ventana va de {primera:%H:%M} a {ultima:%H:%M} UTC del {episodio.fecha}.",
        )

    perfil = construir_perfil(distancia, origen.elevacion_ft, destino.elevacion_ft, solicitud.fl * 100)
    muestras: list[MuestraRuta] = []
    for distancia_km, latitud, longitud in puntos:
        minuto = distancia_km / VELOCIDAD_KMH * 60
        instante = salida + timedelta(minutes=minuto)
        hora_campo = instante.replace(minute=0, second=0, microsecond=0)
        altitud = perfil.altitud_ft(minuto)
        fase = perfil.fase(minuto)
        presion = presion_isa_hpa(altitud)
        campo = None if presion is None or episodio.indice_hora(hora_campo) is None else episodio.muestra_en(hora_campo, latitud, longitud, presion, incluir_superficie=True)
        indicadores = evaluar(campo, fase)
        temperatura = viento = direccion = altura = None
        if campo is not None and math.isfinite(campo["u"]) and math.isfinite(campo["v"]):
            direccion, _nudos = direccion_desde_componentes(campo["u"], campo["v"])
            viento = math.hypot(campo["u"], campo["v"])
            temperatura = campo["temperatura_c"]
            altura = campo["altura_m"]
        muestras.append(MuestraRuta(
            distancia_km=round(distancia_km, 3), latitud=latitud, longitud=longitud,
            instante=instante, hora_campo=hora_campo, fase=fase,
            altitud_presion_ft=round(altitud, 1), altura_m=None if altura is None else round(altura, 1),
            presion_hpa=None if presion is None else round(presion, 2),
            presion_evaluada_hpa=None if campo is None else round(campo["presion_hpa"], 2),
            presion_recortada_superficie=False if campo is None else campo["presion_recortada_superficie"],
            temperatura_c=None if temperatura is None else round(temperatura, 2),
            viento_mps=None if viento is None else round(viento, 2),
            direccion_grados=None if direccion is None else round(direccion, 1),
            ellrod1=indicadores["ellrod1"], cizalladura=indicadores["cizalladura"],
            engelamiento=indicadores["engelamiento"],
        ))

    tramos = _tramos(muestras)
    return RutaRespuesta(
        episodio=episodio.fecha, uso_episodio=episodio.uso,
        origen=origen, destino=destino, distancia_km=round(distancia, 1),
        velocidad_kmh=VELOCIDAD_KMH, duracion_minutos=round(duracion.total_seconds() / 60, 1),
        salida=salida, llegada=llegada, primera_salida=primera, ultima_salida=ultima,
        fl=solicitud.fl, altitud_maxima_ft=round(perfil.altitud_maxima_ft, 0),
        hay_crucero=perfil.hay_crucero, perfil_limitado=perfil.perfil_limitado,
        nota_perfil=perfil.nota, lecturas=_lecturas(tramos), muestras=muestras, tramos=tramos,
        pista_origen=_pista_era5(episodio, origen, salida, "origen"),
        pista_destino=_pista_era5(episodio, destino, llegada, "destino"),
        metodo=METODO,
    )


def _pista_era5(episodio, aeropuerto, momento: datetime, extremo: str) -> SeleccionPista:
    hora = momento.replace(minute=0, second=0, microsecond=0)
    viento = episodio.viento_superficie(hora, aeropuerto.latitud, aeropuerto.longitud)
    if viento is None or not all(math.isfinite(componente) for componente in viento):
        return SeleccionPista(
            estado="sin_dato", titulo="Sin selección",
            motivo=f"No hay viento a 10 m utilizable para el {extremo} a las {hora:%H:%M} UTC.",
            fuente=FUENTE_ERA5, hora=hora, direccion_texto="sin dato",
        )
    direccion, velocidad = direccion_desde_componentes(*viento)
    if not math.isfinite(velocidad):
        return SeleccionPista(
            estado="sin_dato", titulo="Sin selección", motivo="El viento de superficie no es finito.",
            fuente=FUENTE_ERA5, hora=hora, direccion_texto="sin dato",
        )
    return seleccionar_pista(
        cabeceras_de(aeropuerto), direccion_grados=direccion, velocidad_kt=velocidad,
        racha_kt=None, variable=False, fuente=FUENTE_ERA5, hora=hora,
    )


def _tramos(muestras: list[MuestraRuta]) -> list[TramoIndicador]:
    tramos: list[TramoIndicador] = []
    for nombre in ("ellrod1", "cizalladura", "engelamiento"):
        actual: TramoIndicador | None = None
        for muestra in muestras:
            indicador: IndicadorMuestra = getattr(muestra, nombre)
            if actual and actual.fase == muestra.fase and actual.estado == indicador.estado:
                actual.hasta_km = muestra.distancia_km
                if indicador.valor is not None and (actual.maximo is None or indicador.valor > actual.maximo):
                    actual.maximo = indicador.valor
                continue
            actual = TramoIndicador(
                indicador=nombre, fase=muestra.fase, estado=indicador.estado,
                desde_km=muestra.distancia_km, hasta_km=muestra.distancia_km,
                maximo=indicador.valor, unidad=indicador.unidad,
            )
            tramos.append(actual)
    return tramos


def _lecturas(tramos: list[TramoIndicador]) -> list[str]:
    textos = []
    for clave, titulo in _NOMBRE.items():
        propios = [tramo for tramo in tramos if tramo.indicador == clave]
        if not propios:
            continue
        if all(tramo.estado == "no_aplica" for tramo in propios):
            textos.append(f"{titulo} no aplica en este perfil: queda fuera del ámbito definido para el indicador.")
            continue
        señalados = [tramo for tramo in propios if tramo.estado in _INTENSIDAD]
        if señalados:
            nivel = max((tramo.estado for tramo in señalados), key=_INTENSIDAD.get)
            sitios = ", ".join(
                f"{tramo.fase} de {tramo.desde_km:.0f} a {tramo.hasta_km:.0f} km"
                for tramo in señalados if tramo.estado == nivel
            )
            textos.append(f"{titulo} alcanza «{nivel.replace('_', ' ')}» en {sitios}.")
        elif any(tramo.estado == "sin_senal" for tramo in propios):
            textos.append(f"{titulo} se ha evaluado y no llega al primer umbral. Es sin señal, no una ausencia de datos.")
        if any(tramo.estado == "sin_dato" for tramo in propios):
            textos.append(f"{titulo} tiene tramos sin dato. Esos tramos no significan que no haya señal.")
        if any(tramo.estado == "no_evaluable" for tramo in propios):
            textos.append(f"{titulo} queda no evaluable donde la humedad y el agua líquida modelada no concuerdan.")
    return textos


def fl_por_defecto() -> int:
    return FL_INICIAL
