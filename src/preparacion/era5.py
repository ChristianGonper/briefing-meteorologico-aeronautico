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


def _desempaquetar_y_combinar(archivo_descargado: Path, archivo_final: Path) -> None:
    import shutil
    import tempfile
    import zipfile
    from netCDF4 import Dataset

    if not zipfile.is_zipfile(archivo_descargado):
        if archivo_descargado != archivo_final:
            shutil.move(str(archivo_descargado), str(archivo_final))
        return

    directorio_temp = Path(tempfile.mkdtemp(prefix="era5_zip_"))
    try:
        with zipfile.ZipFile(archivo_descargado) as zf:
            zf.extractall(directorio_temp)
        nc_archivos = sorted(directorio_temp.glob("*.nc"))
        if not nc_archivos:
            raise RuntimeError(f"El zip descargado {archivo_descargado} no contiene archivos .nc.")
        if len(nc_archivos) == 1:
            shutil.move(str(nc_archivos[0]), str(archivo_final))
            return

        # Combinar variables de varios .nc en archivo_final
        archivo_temp_final = directorio_temp / "combinado.nc"
        with Dataset(nc_archivos[0]) as ds_base, Dataset(archivo_temp_final, "w") as ds_dest:
            for dim_nombre, dim in ds_base.dimensions.items():
                ds_dest.createDimension(dim_nombre, len(dim) if not dim.isunlimited() else None)

            variables_escritas = set()
            for var_nombre, var in ds_base.variables.items():
                if var_nombre in ("expver", "number"):
                    continue
                fill_val = getattr(var, "_FillValue", None)
                dst_var = ds_dest.createVariable(var_nombre, var.dtype, var.dimensions, fill_value=fill_val)
                for attr in var.ncattrs():
                    if attr == "_FillValue":
                        continue
                    setattr(dst_var, attr, getattr(var, attr))
                dst_var[:] = var[:]
                variables_escritas.add(var_nombre)

            for extra_nc in nc_archivos[1:]:
                with Dataset(extra_nc) as ds_extra:
                    for var_nombre, var in ds_extra.variables.items():
                        if var_nombre in variables_escritas or var_nombre in ("expver", "number"):
                            continue
                        fill_val = getattr(var, "_FillValue", None)
                        dst_var = ds_dest.createVariable(var_nombre, var.dtype, var.dimensions, fill_value=fill_val)
                        for attr in var.ncattrs():
                            if attr == "_FillValue":
                                continue
                            setattr(dst_var, attr, getattr(var, attr))
                        dst_var[:] = var[:]
                        variables_escritas.add(var_nombre)

        shutil.move(str(archivo_temp_final), str(archivo_final))
    finally:
        if archivo_descargado.exists() and archivo_descargado != archivo_final:
            archivo_descargado.unlink(missing_ok=True)
        shutil.rmtree(directorio_temp, ignore_errors=True)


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
        temp_niveles = destino / "niveles.descarga.tmp"
        cliente.retrieve("reanalysis-era5-pressure-levels", peticion, str(temp_niveles))
        _desempaquetar_y_combinar(temp_niveles, destino / "niveles.nc")
    if superficie:
        peticion = _peticion_comun(fecha)
        peticion["variable"] = _SUPERFICIE
        consultas["superficie"] = peticion
        print(f"Solicitando superficie de {fecha}.")
        temp_superficie = destino / "superficie.descarga.tmp"
        cliente.retrieve("reanalysis-era5-single-levels", peticion, str(temp_superficie))
        _desempaquetar_y_combinar(temp_superficie, destino / "superficie.nc")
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
