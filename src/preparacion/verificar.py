"""Comprueba un episodio descargado y, si los dos están completos, publica el catálogo común."""

from __future__ import annotations

import hashlib
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

from netCDF4 import Dataset

from preparacion.catalogo import _DESTACADOS
from skybrief.constantes import (
    FECHAS_CONCURSO,
    NIVELES_HPA,
    VARIABLES_NIVEL,
    VARIABLES_SUPERFICIE,
)
from skybrief.geodesia import permanece_en_rectangulo

_MARGEN = 0.25


def _raiz() -> Path:
    return Path(__file__).resolve().parents[2]


def _sha256(ruta: Path) -> str:
    resumen = hashlib.sha256()
    with ruta.open("rb") as archivo:
        for bloque in iter(lambda: archivo.read(1024 * 1024), b""):
            resumen.update(bloque)
    return resumen.hexdigest()


def _variables(dataset: Dataset) -> set[str]:
    return set(dataset.variables)


def inspeccionar(fecha: str, raiz: Path | None = None) -> dict:
    raiz = raiz or _raiz()
    bruto = raiz / "datos" / "brutos" / fecha
    niveles = bruto / "niveles.nc"
    superficie = bruto / "superficie.nc"
    if not niveles.exists() or not superficie.exists():
        raise SystemExit(f"Faltan niveles.nc o superficie.nc en {bruto}.")
    with Dataset(niveles) as datos, Dataset(superficie) as suelo:
        from skybrief.episodios import _tiempos
        horas = _tiempos(datos)
        horas_suelo = _tiempos(suelo)
        niveles_hpa = [int(v) for v in datos.variables["pressure_level"][:]]
        ausentes = [nombre for nombre in VARIABLES_NIVEL if nombre not in datos.variables]
        ausentes += [nombre for nombre in VARIABLES_SUPERFICIE if nombre not in suelo.variables]
        lat = datos.variables["latitude"][:]
        lon = datos.variables["longitude"][:]
        if list(horas) != list(horas_suelo):
            raise SystemExit("Las horas de altura y de superficie no coinciden.")
        if len(horas) != 24:
            raise SystemExit(f"{fecha} tiene {len(horas)} horas, no 24.")
        if niveles_hpa != list(NIVELES_HPA):
            raise SystemExit(f"Los niveles de {fecha} no son los 23 pedidos.")
        if ausentes:
            raise SystemExit(f"Faltan variables en {fecha}: {', '.join(ausentes)}")
        cobertura = (float(min(lat)), float(max(lat)), float(min(lon)), float(max(lon)))
    consulta = bruto / "consulta.json"
    manifiesto = {
        "fecha": fecha,
        "completo": True,
        "uso": "concurso",
        "fuente": "Copernicus ERA5",
        "licencia": "Licence to use Copernicus Products",
        "generado_en": datetime.now(timezone.utc).isoformat(),
        "cobertura": {"latitud_min": cobertura[0], "latitud_max": cobertura[1], "longitud_min": cobertura[2], "longitud_max": cobertura[3]},
        "resolucion_grados": 0.25,
        "horas_utc": [hora.isoformat() for hora in horas],
        "niveles_hpa": niveles_hpa,
        "variables_nivel": list(VARIABLES_NIVEL),
        "variables_superficie": list(VARIABLES_SUPERFICIE),
        "variables_ausentes": [],
        "precipitacion": "Acumulación de la hora que termina en la validez indicada.",
        "consulta": json.loads(consulta.read_text(encoding="utf-8")) if consulta.exists() else {},
        "archivos": {
            "niveles": {"nombre": "niveles.nc", "bytes": niveles.stat().st_size, "sha256": _sha256(niveles)},
            "superficie": {"nombre": "superficie.nc", "bytes": superficie.stat().st_size, "sha256": _sha256(superficie)},
        },
    }
    destino = raiz / "datos" / "episodios" / fecha
    destino.mkdir(parents=True, exist_ok=True)
    for nombre in ("niveles.nc", "superficie.nc"):
        shutil.copy2(bruto / nombre, destino / nombre)
    (destino / "manifiesto.json").write_text(json.dumps(manifiesto, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{fecha} verificado: 24 horas, 23 niveles y las variables pedidas.")
    return manifiesto


def publicar_catalogo(raiz: Path | None = None) -> None:
    raiz = raiz or _raiz()
    coberturas = []
    for fecha in FECHAS_CONCURSO:
        manifiesto = raiz / "datos" / "episodios" / fecha / "manifiesto.json"
        if not manifiesto.exists():
            raise SystemExit(f"No se publica el catálogo: falta el episodio {fecha}.")
        datos = json.loads(manifiesto.read_text(encoding="utf-8"))
        if not datos.get("completo"):
            raise SystemExit(f"No se publica el catálogo: {fecha} no está completo.")
        coberturas.append(datos["cobertura"])
    candidatos = json.loads((raiz / "datos" / "catalogo" / "candidatos.json").read_text(encoding="utf-8"))
    lat_min = max(item["latitud_min"] for item in coberturas) + _MARGEN
    lat_max = min(item["latitud_max"] for item in coberturas) - _MARGEN
    lon_min = max(item["longitud_min"] for item in coberturas) + _MARGEN
    lon_max = min(item["longitud_max"] for item in coberturas) - _MARGEN
    validos = []
    rechazados = []
    for aeropuerto in candidatos["aeropuertos"]:
        lat, lon = aeropuerto["latitud"], aeropuerto["longitud"]
        if lat_min <= lat <= lat_max and lon_min <= lon <= lon_max:
            validos.append(aeropuerto)
        else:
            rechazados.append(aeropuerto["oaci"])
    # Una geodésica puede salir del recuadro aunque sus extremos estén dentro.
    exterior_lat = (lat_min, lat_max)
    exterior_lon = (lon_min, lon_max)
    finales = []
    for aeropuerto in validos:
        if any(
            not permanece_en_rectangulo(
                aeropuerto["latitud"], aeropuerto["longitud"], otro["latitud"], otro["longitud"],
                exterior_lat[0], exterior_lat[1], exterior_lon[0], exterior_lon[1], paso_km=100,
            )
            for otro in validos
            if otro["oaci"] > aeropuerto["oaci"]
        ):
            rechazados.append(aeropuerto["oaci"])
            continue
        finales.append(aeropuerto)
    if not any(item["oaci"] == "LELN" for item in finales) or len(finales) < 700:
        raise SystemExit(
            f"El catálogo común tendría {len(finales)} aeropuertos y LELN "
            f"{'sí' if any(item['oaci'] == 'LELN' for item in finales) else 'no'} está. "
            "No se sustituye el recuadro ni se publica un catálogo por debajo de 700."
        )
    documento = {
        "estado": "publicado",
        "motivo": "Mismo catálogo para los dos episodios: cada aeropuerto y las geodésicas entre ellos caben en ambos campos, con margen para interpolar.",
        "fuente": candidatos["fuente"],
        "generado_en": datetime.now(timezone.utc).isoformat(),
        "total": len(finales),
        "rechazados": sorted(set(rechazados)),
        "destacados": {
            codigo: next(item["nombre"] for item in finales if item["oaci"] == codigo)
            for codigo in _DESTACADOS
        },
        "aeropuertos": finales,
    }
    destino = raiz / "datos" / "catalogo" / "catalogo.json"
    destino.write_text(json.dumps(documento, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Catálogo publicado con {len(finales)} aeropuertos. Rechazados: {len(set(rechazados))}.")


def main() -> None:
    import argparse
    parser = argparse.ArgumentParser(description="Verifica episodios ERA5 y publica el catálogo común.")
    parser.add_argument("fecha", nargs="?", choices=[*FECHAS_CONCURSO, "catalogo"])
    args = parser.parse_args()
    if args.fecha == "catalogo":
        publicar_catalogo()
        return
    if args.fecha:
        inspeccionar(args.fecha)
        return
    for fecha in FECHAS_CONCURSO:
        inspeccionar(fecha)
    publicar_catalogo()


if __name__ == "__main__":
    main()
