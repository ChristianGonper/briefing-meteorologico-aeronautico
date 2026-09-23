"""Construye el catálogo candidato a partir de una instantánea de OurAirports."""

from __future__ import annotations

import csv
import hashlib
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from skybrief.constantes import CANDIDATOS_LATITUD, CANDIDATOS_LONGITUD, FUENTE_OURAIRPORTS

_AEROPUERTOS = "https://davidmegginson.github.io/ourairports-data/airports.csv"
_PISTAS = "https://davidmegginson.github.io/ourairports-data/runways.csv"
_PAISES = {
    "ES": "España", "PT": "Portugal", "FR": "Francia", "GB": "Reino Unido", "IE": "Irlanda",
    "BE": "Bélgica", "NL": "Países Bajos", "LU": "Luxemburgo", "DE": "Alemania", "CH": "Suiza",
    "AT": "Austria", "IT": "Italia", "PL": "Polonia", "CZ": "Chequia", "SK": "Eslovaquia",
    "HU": "Hungría", "SI": "Eslovenia", "HR": "Croacia", "BA": "Bosnia y Herzegovina",
    "RS": "Serbia", "ME": "Montenegro", "MK": "Macedonia del Norte", "AL": "Albania",
    "GR": "Grecia", "BG": "Bulgaria", "RO": "Rumanía", "MD": "Moldavia", "UA": "Ucrania",
    "BY": "Bielorrusia", "LT": "Lituania", "LV": "Letonia", "EE": "Estonia", "FI": "Finlandia",
    "SE": "Suecia", "NO": "Noruega", "DK": "Dinamarca", "IS": "Islandia", "MT": "Malta",
    "CY": "Chipre", "TR": "Turquía", "RU": "Rusia", "GE": "Georgia", "AM": "Armenia",
    "AZ": "Azerbaiyán", "XK": "Kosovo",
}
_DESTACADOS = ("LEBL", "LEMD", "LFPG", "EGLL", "EPWA", "LELN")


def _raiz() -> Path:
    return Path(__file__).resolve().parents[2]


def _descargar(url: str, destino: Path) -> str:
    destino.parent.mkdir(parents=True, exist_ok=True)
    urllib.request.urlretrieve(url, destino)
    resumen = hashlib.sha256(destino.read_bytes()).hexdigest()
    return resumen


def _numero(texto: str) -> float | None:
    texto = (texto or "").strip()
    if not texto:
        return None
    try:
        return float(texto)
    except ValueError:
        return None


def construir(raiz: Path | None = None) -> dict:
    raiz = raiz or _raiz()
    fuentes = raiz / "datos" / "fuentes"
    aeropuertos_csv = fuentes / "airports.csv"
    pistas_csv = fuentes / "runways.csv"
    hash_aeropuertos = _descargar(_AEROPUERTOS, aeropuertos_csv)
    hash_pistas = _descargar(_PISTAS, pistas_csv)

    with aeropuertos_csv.open(encoding="utf-8", newline="") as archivo:
        filas = list(csv.DictReader(archivo))
    with pistas_csv.open(encoding="utf-8", newline="") as archivo:
        pistas = list(csv.DictReader(archivo))

    pistas_por_aeropuerto: dict[str, list[dict]] = {}
    for pista in pistas:
        if (pista.get("closed") or "").strip() == "1":
            continue
        orientaciones = []
        for extremo in ("le", "he"):
            identificador = (pista.get(f"{extremo}_ident") or "").strip()
            orientacion = _numero(pista.get(f"{extremo}_heading_degT") or "")
            if identificador and orientacion is not None:
                orientaciones.append({
                    "identificador": identificador,
                    "orientacion_verdadera_grados": orientacion,
                })
        if len(orientaciones) != 2:
            continue
        ident = (pista.get("airport_ident") or "").strip()
        pistas_por_aeropuerto.setdefault(ident, []).append({
            "identificador": "/".join(cabecera["identificador"] for cabecera in orientaciones),
            "cabeceras": orientaciones,
        })

    lat_min, lat_max = CANDIDATOS_LATITUD
    lon_min, lon_max = CANDIDATOS_LONGITUD
    candidatos = []
    for fila in filas:
        if fila.get("continent") != "EU":
            continue
        if fila.get("type") not in {"large_airport", "medium_airport"}:
            continue
        oaci = (fila.get("icao_code") or "").strip()
        if len(oaci) != 4 or not oaci.isalpha() or not oaci.isupper():
            continue
        ident = (fila.get("ident") or "").strip()
        latitud = _numero(fila.get("latitude_deg") or "")
        longitud = _numero(fila.get("longitude_deg") or "")
        elevacion = _numero(fila.get("elevation_ft") or "")
        if latitud is None or longitud is None or elevacion is None:
            continue
        if not (lat_min <= latitud <= lat_max and lon_min <= longitud <= lon_max):
            continue
        pista = pistas_por_aeropuerto.get(ident)
        if not pista:
            continue
        pais = (fila.get("iso_country") or "").strip()
        candidatos.append({
            "oaci": oaci,
            "nombre": (fila.get("name") or "").strip(),
            "ciudad": (fila.get("municipality") or "").strip() or None,
            "pais": _PAISES.get(pais, pais),
            "iso_pais": pais,
            "latitud": latitud,
            "longitud": longitud,
            "elevacion_ft": elevacion,
            "tipo": fila.get("type"),
            "pistas": pista,
        })

    candidatos.sort(key=lambda item: item["oaci"])
    if not any(item["oaci"] == "LELN" for item in candidatos):
        raise SystemExit("LELN no está entre los candidatos válidos. No se publica el catálogo.")
    destacados = {codigo: next(item for item in candidatos if item["oaci"] == codigo) for codigo in _DESTACADOS if any(item["oaci"] == codigo for item in candidatos)}
    documento = {
        "estado": "candidatos",
        "motivo": (
            "Candidatos de OurAirports con código OACI, elevación y al menos una pista abierta "
            "con las dos orientaciones verdaderas, dentro del recuadro europeo. "
            "Todavía no están filtrados por la cobertura común de los dos episodios."
        ),
        "fuente": FUENTE_OURAIRPORTS,
        "generado_en": datetime.now(timezone.utc).isoformat(),
        "hashes": {"airports.csv": hash_aeropuertos, "runways.csv": hash_pistas},
        "total": len(candidatos),
        "destacados": {
            codigo: {
                "nombre": datos["nombre"],
                "pistas": [pista["identificador"] for pista in datos["pistas"]],
            }
            for codigo, datos in destacados.items()
        },
        "aeropuertos": candidatos,
    }
    destino = raiz / "datos" / "catalogo" / "candidatos.json"
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(documento, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(candidatos)} candidatos, LELN incluido. Escrito en {destino}.")
    faltan = [codigo for codigo in _DESTACADOS if codigo not in destacados]
    if faltan:
        print("No aparecen como candidatos:", ", ".join(faltan))
    return documento


def main() -> None:
    construir()


if __name__ == "__main__":
    main()
