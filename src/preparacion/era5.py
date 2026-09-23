"""Descarga ERA5 para un episodio. No copia credenciales al paquete."""

from __future__ import annotations

import json
from pathlib import Path

from skybrief.constantes import AREA_DESCARGA, NIVELES_HPA

_NIVEL = [
    "u_component_of_wind",
    "v_component_of_wind",
    "geopotential",
    "temperature",
    "relative_humidity",
    "specific_cloud_liquid_water_content",
]
_SUPERFICIE = [
    "10m_u_component_of_wind",
    "10m_v_component_of_wind",
    "surface_pressure",
    "mean_sea_level_pressure",
    "2m_temperature",
    "total_cloud_cover",
    "total_precipitation",
]


def _raiz() -> Path:
    return Path(__file__).resolve().parents[2]


def _horas() -> list[str]:
    return [f"{hora:02d}:00" for hora in range(24)]


def _peticion_comun(fecha: str) -> dict:
    anio, mes, dia = fecha.split("-")
    norte, oeste, sur, este = AREA_DESCARGA
    return {
        "product_type": ["reanalysis"],
        "year": [anio],
        "month": [mes],
        "day": [dia],
        "time": _horas(),
        "area": [norte, oeste, sur, este],
        "data_format": "netcdf",
    }


def descargar(fecha: str, raiz: Path | None = None, *, niveles: bool = True, superficie: bool = True) -> None:
    try:
        import cdsapi
    except ImportError as error:
        raise SystemExit("Falta cdsapi. Instálalo con: uv sync --extra preparacion") from error
    raiz = raiz or _raiz()
    destino = raiz / "datos" / "brutos" / fecha
    destino.mkdir(parents=True, exist_ok=True)
    cliente = cdsapi.Client()
    consultas = {}
    if niveles:
        peticion = _peticion_comun(fecha)
        peticion["variable"] = _NIVEL
        peticion["pressure_level"] = [str(nivel) for nivel in NIVELES_HPA]
        consultas["niveles"] = peticion
        print(f"Solicitando niveles de {fecha}. La cola de Copernicus puede tardar.")
        cliente.retrieve("reanalysis-era5-pressure-levels", peticion, str(destino / "niveles.nc"))
    if superficie:
        peticion = _peticion_comun(fecha)
        peticion["variable"] = _SUPERFICIE
        consultas["superficie"] = peticion
        print(f"Solicitando superficie de {fecha}.")
        cliente.retrieve("reanalysis-era5-single-levels", peticion, str(destino / "superficie.nc"))
    (destino / "consulta.json").write_text(json.dumps(consultas, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Archivos en {destino}. Ejecuta skybrief-verificar antes de usarlos en la demostración.")


def main() -> None:
    import argparse
    parser = argparse.ArgumentParser(description="Descarga un episodio ERA5 europeo de 24 horas.")
    parser.add_argument("fecha", choices=["2023-11-02", "2024-03-01"])
    parser.add_argument("--solo-niveles", action="store_true")
    parser.add_argument("--solo-superficie", action="store_true")
    args = parser.parse_args()
    descargar(
        args.fecha,
        niveles=not args.solo_superficie,
        superficie=not args.solo_niveles,
    )


if __name__ == "__main__":
    main()
