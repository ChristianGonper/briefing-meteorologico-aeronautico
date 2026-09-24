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


import numpy as np

class ErrorVerificacionERA5(ValueError):
    """Lanzada cuando un paquete ERA5 no cumple las exigencias de la especificación."""


_UNIDADES_PERMITIDAS = {
    "t": {"K", "Kelvin", "degK", "K."},
    "t2m": {"K", "Kelvin", "degK", "K."},
    "u": {"m s**-1", "m/s", "m s-1"},
    "v": {"m s**-1", "m/s", "m s-1"},
    "u10": {"m s**-1", "m/s", "m s-1"},
    "v10": {"m s**-1", "m/s", "m s-1"},
    "z": {"m**2 s**-2", "m2 s-2", "m2/s2", "gpm"},
    "sp": {"Pa", "hPa", "pascal"},
    "msl": {"Pa", "hPa", "pascal"},
    "clwc": {"kg kg**-1", "kg/kg", "kg kg-1"},
    "tp": {"m", "mm"},
    "r": {"%", "(0 - 1)", "fraction", "1"},
    "tcc": {"(0 - 1)", "fraction", "1", "%"},
}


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
        raise ErrorVerificacionERA5(f"Faltan niveles.nc o superficie.nc en {bruto}.")

    try:
        partes = [int(p) for p in fecha.split("-")]
        if len(partes) != 3:
            raise ValueError
        horas_esperadas = [datetime(partes[0], partes[1], partes[2], h, 0, tzinfo=timezone.utc) for h in range(24)]
    except Exception as error:
        raise ErrorVerificacionERA5(f"Formato de fecha inválido '{fecha}': se esperaba YYYY-MM-DD.") from error

    with Dataset(niveles) as datos, Dataset(superficie) as suelo:
        from skybrief.episodios import _tiempos
        horas = _tiempos(datos)
        horas_suelo = _tiempos(suelo)

        # 1. Comprobación estricta de las 24 horas consecutivas UTC de la fecha
        if list(horas) != horas_esperadas:
            raise ErrorVerificacionERA5(
                f"Las horas de niveles.nc no son exactamente las 24 horas consecutivas de {fecha} (00:00 a 23:00 UTC)."
            )
        if list(horas_suelo) != horas_esperadas:
            raise ErrorVerificacionERA5(
                f"Las horas de superficie.nc no son exactamente las 24 horas consecutivas de {fecha} (00:00 a 23:00 UTC)."
            )

        # 2. Comprobación estricta de niveles de presión (23 niveles de 1000 a 200 hPa)
        if "pressure_level" not in datos.variables:
            raise ErrorVerificacionERA5("Falta la coordenada 'pressure_level' en niveles.nc.")
        niveles_hpa = [int(v) for v in datos.variables["pressure_level"][:]]
        if niveles_hpa != list(NIVELES_HPA):
            raise ErrorVerificacionERA5(
                f"Los niveles de presión de {fecha} ({len(niveles_hpa)}) no coinciden con los 23 pedidos de 1000 a 200 hPa."
            )

        # 3. Comprobación de malla y correspondencia espacial estricta
        if "latitude" not in datos.variables or "longitude" not in datos.variables:
            raise ErrorVerificacionERA5("Faltan coordenadas 'latitude' o 'longitude' en niveles.nc.")
        if "latitude" not in suelo.variables or "longitude" not in suelo.variables:
            raise ErrorVerificacionERA5("Faltan coordenadas 'latitude' o 'longitude' en superficie.nc.")

        lat_niv = np.array(datos.variables["latitude"][:], dtype=np.float64)
        lon_niv = np.array(datos.variables["longitude"][:], dtype=np.float64)
        lat_sue = np.array(suelo.variables["latitude"][:], dtype=np.float64)
        lon_sue = np.array(suelo.variables["longitude"][:], dtype=np.float64)

        if len(lat_niv) != len(lat_sue) or not np.allclose(lat_niv, lat_sue, atol=1e-4):
            raise ErrorVerificacionERA5("La coordenada 'latitude' no coincide espacialmente entre niveles.nc y superficie.nc.")
        if len(lon_niv) != len(lon_sue) or not np.allclose(lon_niv, lon_sue, atol=1e-4):
            raise ErrorVerificacionERA5("La coordenada 'longitude' no coincide espacialmente entre niveles.nc y superficie.nc.")
        if np.any(np.isnan(lat_niv)) or np.any(np.isnan(lon_niv)):
            raise ErrorVerificacionERA5("Las coordenadas de latitud o longitud contienen valores no finitos (NaN).")

        # 4. Comprobación de variables, dimensiones, unidades y rangos físicos de niveles
        forma_niv_esperada = (24, 23, len(lat_niv), len(lon_niv))
        for nombre in VARIABLES_NIVEL:
            if nombre not in datos.variables:
                raise ErrorVerificacionERA5(f"Falta la variable de nivel obligatoria '{nombre}' en niveles.nc.")
            var = datos.variables[nombre]
            if var.shape != forma_niv_esperada:
                raise ErrorVerificacionERA5(
                    f"Dimensiones inválidas en variable '{nombre}': esperada {forma_niv_esperada}, obtenida {var.shape}."
                )
            if not hasattr(var, "units") or not str(var.units).strip():
                raise ErrorVerificacionERA5(f"Falta el atributo obligatorio 'units' en la variable de nivel '{nombre}'.")
            u = str(var.units).strip()
            if u not in _UNIDADES_PERMITIDAS.get(nombre, set()):
                raise ErrorVerificacionERA5(
                    f"Unidades no reconocidas para '{nombre}': '{u}'. Esperadas: {_UNIDADES_PERMITIDAS.get(nombre)}."
                )
            arr = var[:]
            if np.ma.is_masked(arr) and np.any(arr.mask):
                raise ErrorVerificacionERA5(f"La variable de nivel '{nombre}' contiene valores faltantes o enmascarados.")
            if np.any(np.isnan(arr)) or np.any(np.isinf(arr)):
                raise ErrorVerificacionERA5(f"La variable de nivel '{nombre}' contiene valores NaN o infinitos.")

            v_min, v_max = float(np.min(arr)), float(np.max(arr))
            if nombre == "t" and (v_min < 170.0 or v_max > 340.0):
                raise ErrorVerificacionERA5(f"Temperatura en altura '{nombre}' fuera de rango físico: [{v_min}, {v_max}] K.")
            elif nombre in ("u", "v") and (abs(v_min) > 250.0 or abs(v_max) > 250.0):
                raise ErrorVerificacionERA5(f"Componente de viento '{nombre}' fuera de rango físico: [{v_min}, {v_max}] m/s.")
            elif nombre == "z" and (v_min < -6000.0 or v_max > 250000.0):
                raise ErrorVerificacionERA5(f"Geopotencial '{nombre}' fuera de rango físico: [{v_min}, {v_max}] m²/s².")
            elif nombre == "clwc" and (v_min < -1e-6 or v_max > 0.05):
                raise ErrorVerificacionERA5(f"Agua líquida nubosa fuera de rango físico: [{v_min}, {v_max}] kg/kg.")
            elif nombre == "r" and (v_min < -15.0 or v_max > 185.0):
                raise ErrorVerificacionERA5(f"Humedad relativa '{nombre}' fuera de rango físico: [{v_min}, {v_max}].")

        # 5. Comprobación de variables, dimensiones, unidades y rangos físicos de superficie
        forma_sue_esperada = (24, len(lat_sue), len(lon_sue))
        for nombre in VARIABLES_SUPERFICIE:
            if nombre not in suelo.variables:
                raise ErrorVerificacionERA5(f"Falta la variable de superficie obligatoria '{nombre}' en superficie.nc.")
            var = suelo.variables[nombre]
            if var.shape != forma_sue_esperada:
                raise ErrorVerificacionERA5(
                    f"Dimensiones inválidas en variable '{nombre}': esperada {forma_sue_esperada}, obtenida {var.shape}."
                )
            if not hasattr(var, "units") or not str(var.units).strip():
                raise ErrorVerificacionERA5(f"Falta el atributo obligatorio 'units' en la variable de superficie '{nombre}'.")
            u = str(var.units).strip()
            if u not in _UNIDADES_PERMITIDAS.get(nombre, set()):
                raise ErrorVerificacionERA5(
                    f"Unidades no reconocidas para '{nombre}': '{u}'. Esperadas: {_UNIDADES_PERMITIDAS.get(nombre)}."
                )
            arr = var[:]
            if np.ma.is_masked(arr) and np.any(arr.mask):
                raise ErrorVerificacionERA5(f"La variable de superficie '{nombre}' contiene valores faltantes o enmascarados.")
            if np.any(np.isnan(arr)) or np.any(np.isinf(arr)):
                raise ErrorVerificacionERA5(f"La variable de superficie '{nombre}' contiene valores NaN o infinitos.")

            v_min, v_max = float(np.min(arr)), float(np.max(arr))
            if nombre == "t2m" and (v_min < 200.0 or v_max > 340.0):
                raise ErrorVerificacionERA5(f"Temperatura a 2m '{nombre}' fuera de rango físico: [{v_min}, {v_max}] K.")
            elif nombre in ("u10", "v10") and (abs(v_min) > 150.0 or abs(v_max) > 150.0):
                raise ErrorVerificacionERA5(f"Viento a 10m '{nombre}' fuera de rango físico: [{v_min}, {v_max}] m/s.")
            elif nombre in ("sp", "msl") and (v_min < 30000.0 or v_max > 115000.0):
                raise ErrorVerificacionERA5(f"Presión superficial '{nombre}' fuera de rango físico: [{v_min}, {v_max}] Pa.")
            elif nombre == "tp" and (v_min < -1e-6 or v_max > 0.5):
                raise ErrorVerificacionERA5(f"Precipitación '{nombre}' fuera de rango físico: [{v_min}, {v_max}] m.")
            elif nombre == "tcc" and (v_min < -0.01 or v_max > 1.05):
                raise ErrorVerificacionERA5(f"Nubosidad '{nombre}' fuera de rango físico: [{v_min}, {v_max}].")

        cobertura = (float(np.min(lat_niv)), float(np.max(lat_niv)), float(np.min(lon_niv)), float(np.max(lon_niv)))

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
    print(f"{fecha} verificado: 24 horas consecutivas UTC, 23 niveles, dimensiones y rangos físicos válidos.")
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
    from geographiclib.geodesic import Geodesic
    import math

    wgs84 = Geodesic.WGS84
    cos_lat_max = math.cos(math.radians(lat_max))
    rechazados_geodesica = set()

    for i, a1 in enumerate(validos):
        lat1, lon1 = a1["latitud"], a1["longitud"]
        lat1_rad = math.radians(lat1)
        for a2 in validos[i + 1 :]:
            lat2, lon2 = a2["latitud"], a2["longitud"]
            if lat1 < 60.0 and lat2 < 60.0:
                continue
            inv = wgs84.Inverse(lat1, lon1, lat2, lon2)
            azi1_rad = math.radians(inv["azi1"])
            cos_max = math.cos(lat1_rad) * abs(math.sin(azi1_rad))
            if cos_max < cos_lat_max:
                azi2_rad = math.radians(inv["azi2"])
                if math.cos(azi1_rad) * math.cos(azi2_rad) < 0:
                    if not permanece_en_rectangulo(lat1, lon1, lat2, lon2, lat_min, lat_max, lon_min, lon_max, paso_km=100):
                        rechazados_geodesica.add(a1["oaci"])
                        rechazados_geodesica.add(a2["oaci"])

    finales = [a for a in validos if a["oaci"] not in rechazados_geodesica]
    for oaci in rechazados_geodesica:
        rechazados.append(oaci)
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
    try:
        if args.fecha == "catalogo":
            publicar_catalogo()
            return
        if args.fecha:
            inspeccionar(args.fecha)
            return
        for fecha in FECHAS_CONCURSO:
            inspeccionar(fecha)
        publicar_catalogo()
    except ErrorVerificacionERA5 as error:
        raise SystemExit(f"Error de verificación ERA5: {error}")


if __name__ == "__main__":
    main()
