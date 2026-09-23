"""Consulta limitada a Aviation Weather Center, con caché fechada."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx

from skybrief.catalogo import Catalogo, cabeceras_de
from skybrief.constantes import FUENTE_AWC
from skybrief.esquemas import FichaActual, ParteInterpretado
from skybrief.metar_taf import interpretar_metar, interpretar_taf
from skybrief.pista import seleccionar_pista

_METAR = "https://aviationweather.gov/api/data/metar"
_TAF = "https://aviationweather.gov/api/data/taf"
_FRESCURA = timedelta(minutes=5)
_PAUSA_RED = timedelta(seconds=15)
_ALCANCE = (
    "La selección compara el viento sostenido con las cabeceras del catálogo. "
    "No es la pista asignada por la torre ni aplica límites universales de viento cruzado o de cola."
)


class Partes:
    def __init__(self, datos: Path) -> None:
        self.cache = datos / "cache" / "partes"
        self.cache.mkdir(parents=True, exist_ok=True)
        self._ultimo_intento: dict[str, datetime] = {}

    def ficha(self, catalogo: Catalogo, oaci: str, ahora: datetime | None = None, *, forzar: bool = False) -> FichaActual:
        aeropuerto = catalogo.obtener(oaci)
        if aeropuerto is None:
            raise KeyError(oaci)
        ahora = (ahora or datetime.now(timezone.utc)).astimezone(timezone.utc)
        guardado = self._leer(aeropuerto.oaci)
        origen = "sin_datos"
        aviso = None
        crudo = guardado
        if self._debe_consultar(aeropuerto.oaci, guardado, ahora, forzar):
            try:
                crudo = self._descargar(aeropuerto.oaci, ahora)
                origen = "red"
            except httpx.HTTPError:
                if guardado:
                    crudo = guardado
                    origen = "cache"
                    aviso = "No se ha podido consultar la fuente. Se muestra la última caché, con su fecha."
                else:
                    crudo = None
                    aviso = "No hay datos: la consulta ha fallado y no existe caché."
        elif guardado:
            origen = "cache"
            aviso = "Respuesta servida desde la caché reciente, no es una observación nueva."
        metar_txt = (crudo or {}).get("metar")
        taf_txt = (crudo or {}).get("taf")
        consultado = _fecha((crudo or {}).get("consultado_en")) if crudo else None
        metar, viento = interpretar_metar(metar_txt, ahora)
        taf = interpretar_taf(taf_txt, ahora)
        if origen == "sin_datos":
            metar = ParteInterpretado(tipo="METAR", estado="ausente", sintesis="Sin parte disponible.")
            taf = ParteInterpretado(tipo="TAF", estado="ausente", sintesis="Sin parte disponible.")
        pista = seleccionar_pista(
            cabeceras_de(aeropuerto),
            direccion_grados=viento.get("direccion"),
            velocidad_kt=viento.get("velocidad_kt"),
            racha_kt=viento.get("racha_kt"),
            variable=bool(viento.get("variable")),
            fuente=FUENTE_AWC,
            hora=metar.observado_en,
        )
        return FichaActual(
            aeropuerto=aeropuerto, consultado_en=consultado, origen_consulta=origen,
            aviso=aviso, metar=metar, taf=taf, pista=pista, alcance_pista=_ALCANCE,
        )

    def _debe_consultar(self, oaci: str, guardado: dict | None, ahora: datetime, forzar: bool) -> bool:
        ultimo = self._ultimo_intento.get(oaci)
        if ultimo and ahora - ultimo < _PAUSA_RED:
            return False
        if not guardado:
            return True
        consultado = _fecha(guardado.get("consultado_en"))
        if consultado is None:
            return True
        if forzar:
            return True
        return ahora - consultado >= _FRESCURA

    def _descargar(self, oaci: str, ahora: datetime) -> dict:
        self._ultimo_intento[oaci] = ahora
        with httpx.Client(timeout=15, headers={"User-Agent": "SkyBrief/0.1 (concurso local)"}) as cliente:
            metar = cliente.get(_METAR, params={"ids": oaci, "format": "json"})
            taf = cliente.get(_TAF, params={"ids": oaci, "format": "json"})
            metar.raise_for_status()
            taf.raise_for_status()
        crudo = {
            "consultado_en": ahora.isoformat(),
            "metar": _texto(metar.json(), "rawOb"),
            "taf": _texto(taf.json(), "rawTAF"),
        }
        destino = self.cache / f"{oaci}.json"
        temporal = destino.with_suffix(".json.tmp")
        temporal.write_text(json.dumps(crudo, ensure_ascii=False, indent=2), encoding="utf-8")
        temporal.replace(destino)
        return crudo

    def _leer(self, oaci: str) -> dict | None:
        ruta = self.cache / f"{oaci}.json"
        if not ruta.exists():
            return None
        return json.loads(ruta.read_text(encoding="utf-8"))


def _texto(datos, clave: str) -> str | None:
    if isinstance(datos, list) and datos:
        valor = datos[0].get(clave)
        return valor.strip() if isinstance(valor, str) and valor.strip() else None
    return None


def _fecha(texto: str | None) -> datetime | None:
    if not texto:
        return None
    momento = datetime.fromisoformat(texto)
    if momento.tzinfo is None:
        momento = momento.replace(tzinfo=timezone.utc)
    return momento
