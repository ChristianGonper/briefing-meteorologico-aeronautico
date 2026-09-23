"""Catálogo de aeropuertos servido desde el JSON preparado."""

from __future__ import annotations

import json
import unicodedata
from pathlib import Path

from skybrief.esquemas import Aeropuerto, AeropuertoBreve, Cabecera, CatalogoRespuesta, Pista


def _normalizar(texto: str) -> str:
    descompuesto = unicodedata.normalize("NFD", texto)
    return "".join(caracter for caracter in descompuesto if unicodedata.category(caracter) != "Mn").casefold()


def _aeropuerto(datos: dict) -> Aeropuerto:
    pistas = [
        Pista(
            identificador=pista["identificador"],
            cabeceras=[Cabecera(**cabecera) for cabecera in pista["cabeceras"]],
        )
        for pista in datos["pistas"]
    ]
    return Aeropuerto(
        oaci=datos["oaci"], nombre=datos["nombre"], ciudad=datos.get("ciudad"),
        pais=datos["pais"], latitud=datos["latitud"], longitud=datos["longitud"],
        elevacion_ft=datos["elevacion_ft"], elevacion_m=datos["elevacion_ft"] * 0.3048,
        pistas=pistas,
    )


class Catalogo:
    def __init__(self, datos: Path) -> None:
        publicado = datos / "catalogo" / "catalogo.json"
        candidatos = datos / "catalogo" / "candidatos.json"
        self.ruta = publicado if publicado.exists() else candidatos
        self.estado = "publicado" if publicado.exists() else "candidatos"
        self.motivo = "Aún no hay catálogo publicado."
        self._por_oaci: dict[str, Aeropuerto] = {}
        if self.ruta.exists():
            crudo = json.loads(self.ruta.read_text(encoding="utf-8"))
            self.estado = crudo.get("estado", self.estado)
            self.motivo = crudo.get("motivo", "")
            self._por_oaci = {_aeropuerto(item).oaci: _aeropuerto(item) for item in crudo["aeropuertos"]}

    def respuesta(self, consulta: str = "", limite: int = 20) -> CatalogoRespuesta:
        texto = _normalizar(consulta.strip())
        aeropuertos = list(self._por_oaci.values())
        if texto:
            def coincide(aeropuerto: Aeropuerto) -> bool:
                campos = " ".join(filtro for filtro in (aeropuerto.oaci, aeropuerto.nombre, aeropuerto.ciudad or "", aeropuerto.pais) if filtro)
                return texto in _normalizar(campos) or texto in _normalizar(aeropuerto.oaci)
            aeropuertos = [aeropuerto for aeropuerto in aeropuertos if coincide(aeropuerto)]
        aeropuertos.sort(key=lambda aeropuerto: (aeropuerto.pais, aeropuerto.nombre, aeropuerto.oaci))
        breves = [AeropuertoBreve(**aeropuerto.model_dump(exclude={"pistas"})) for aeropuerto in aeropuertos[:limite]]
        return CatalogoRespuesta(estado=self.estado, total=len(self._por_oaci), motivo=self.motivo, aeropuertos=breves)

    def obtener(self, oaci: str) -> Aeropuerto | None:
        return self._por_oaci.get(oaci.upper())

    def todos(self) -> list[Aeropuerto]:
        return list(self._por_oaci.values())


def cabeceras_de(aeropuerto: Aeropuerto) -> list[Cabecera]:
    return [cabecera for pista in aeropuerto.pistas for cabecera in pista.cabeceras]
