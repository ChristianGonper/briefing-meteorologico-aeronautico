"""Tests para el verificador de paquetes ERA5 (preparacion.verificar)."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pytest
from netCDF4 import Dataset

from preparacion.verificar import ErrorVerificacionERA5, inspeccionar
from skybrief.constantes import NIVELES_HPA, VARIABLES_SUPERFICIE


def _crear_paquete_bruto(
    raiz: Path,
    fecha: str = "2024-03-01",
    horas_count: int = 24,
    discrepancia_espacial: bool = False,
    hora_inicio_offset: int = 0,
    con_nan: bool = False,
    unidades_t: str | None = "K",
    omitir_unidades_superficie: bool = False,
    niveles_lista: list[int] | None = None,
) -> Path:
    bruto = raiz / "datos" / "brutos" / fecha
    bruto.mkdir(parents=True, exist_ok=True)

    lat = np.array([45.0, 44.75], dtype=np.float64)
    lon = np.array([2.0, 2.25], dtype=np.float64)
    niveles = np.array(niveles_lista if niveles_lista is not None else NIVELES_HPA, dtype=np.float64)

    partes = [int(p) for p in fecha.split("-")]
    inicio = datetime(partes[0], partes[1], partes[2], tzinfo=timezone.utc) + timedelta(hours=hora_inicio_offset)
    tiempos = np.array([(inicio + timedelta(hours=h)).timestamp() for h in range(horas_count)], dtype=np.float64)

    # Niveles.nc
    with Dataset(bruto / "niveles.nc", "w") as datos:
        datos.createDimension("valid_time", horas_count)
        datos.createDimension("pressure_level", len(niveles))
        datos.createDimension("latitude", len(lat))
        datos.createDimension("longitude", len(lon))

        vt = datos.createVariable("valid_time", "f8", ("valid_time",))
        vt.units = "seconds since 1970-01-01"
        vt[:] = tiempos

        datos.createVariable("pressure_level", "f8", ("pressure_level",))[:] = niveles
        datos.createVariable("latitude", "f8", ("latitude",))[:] = lat
        datos.createVariable("longitude", "f8", ("longitude",))[:] = lon

        forma = ("valid_time", "pressure_level", "latitude", "longitude")
        for nombre in ("u", "v", "z", "t", "r", "clwc"):
            var = datos.createVariable(nombre, "f4", forma)
            if nombre == "t":
                if unidades_t is not None:
                    var.units = unidades_t
                val = 260.0
            elif nombre in ("u", "v"):
                var.units = "m s**-1"
                val = 15.0
            elif nombre == "z":
                var.units = "m**2 s**-2"
                val = 50000.0
            elif nombre == "r":
                var.units = "%"
                val = 70.0
            elif nombre == "clwc":
                var.units = "kg kg**-1"
                val = 0.001
            arr = np.full((horas_count, len(niveles), len(lat), len(lon)), val, dtype=np.float32)
            if con_nan and nombre == "t":
                arr[0, 0, 0, 0] = np.nan
            var[:] = arr

    # Superficie.nc
    lat_suelo = np.array([50.0, 49.75], dtype=np.float64) if discrepancia_espacial else lat
    with Dataset(bruto / "superficie.nc", "w") as suelo:
        suelo.createDimension("valid_time", horas_count)
        suelo.createDimension("latitude", len(lat_suelo))
        suelo.createDimension("longitude", len(lon))

        vt = suelo.createVariable("valid_time", "f8", ("valid_time",))
        vt.units = "seconds since 1970-01-01"
        vt[:] = tiempos

        suelo.createVariable("latitude", "f8", ("latitude",))[:] = lat_suelo
        suelo.createVariable("longitude", "f8", ("longitude",))[:] = lon

        forma_suelo = ("valid_time", "latitude", "longitude")
        for nombre in VARIABLES_SUPERFICIE:
            var = suelo.createVariable(nombre, "f4", forma_suelo)
            if nombre in ("u10", "v10"):
                if not (omitir_unidades_superficie and nombre == "u10"):
                    var.units = "m s**-1"
                val = 5.0
            elif nombre in ("sp", "msl"):
                var.units = "Pa"
                val = 101325.0
            elif nombre == "t2m":
                var.units = "K"
                val = 285.0
            elif nombre == "tcc":
                var.units = "(0 - 1)"
                val = 0.5
            elif nombre == "tp":
                var.units = "m"
                val = 0.002
            var[:] = np.full((horas_count, len(lat_suelo), len(lon)), val, dtype=np.float32)

    return bruto


def test_verificar_paquete_valido_completo(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01")
    manifiesto = inspeccionar("2024-03-01", raiz=tmp_path)
    assert manifiesto["completo"] is True
    assert manifiesto["fecha"] == "2024-03-01"
    assert len(manifiesto["horas_utc"]) == 24
    assert (tmp_path / "datos" / "episodios" / "2024-03-01" / "manifiesto.json").exists()


def test_verificar_rechaza_horas_incompletas(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", horas_count=12)
    with pytest.raises(ErrorVerificacionERA5, match="exactamente las 24 horas consecutivas"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_horas_desfasadas(tmp_path: Path):
    # 24 horas pero empezando a las 02:00 UTC en vez de 00:00 UTC
    _crear_paquete_bruto(tmp_path, "2024-03-01", horas_count=24, hora_inicio_offset=2)
    with pytest.raises(ErrorVerificacionERA5, match="exactamente las 24 horas consecutivas"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_discrepancia_espacial(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", discrepancia_espacial=True)
    with pytest.raises(ErrorVerificacionERA5, match="no coincide espacialmente"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_niveles_incorrectos(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", niveles_lista=[1000, 850, 500])
    with pytest.raises(ErrorVerificacionERA5, match="no coinciden con los 23 pedidos"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_nans(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", con_nan=True)
    with pytest.raises(ErrorVerificacionERA5, match="contiene valores NaN o infinitos"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_unidades_invalidas(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", unidades_t="Celsius")
    with pytest.raises(ErrorVerificacionERA5, match="Unidades no reconocidas"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_falta_unidades_nivel(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", unidades_t=None)
    with pytest.raises(ErrorVerificacionERA5, match="Falta el atributo obligatorio 'units' en la variable de nivel 't'"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_verificar_rechaza_falta_unidades_superficie(tmp_path: Path):
    _crear_paquete_bruto(tmp_path, "2024-03-01", omitir_unidades_superficie=True)
    with pytest.raises(ErrorVerificacionERA5, match="Falta el atributo obligatorio 'units' en la variable de superficie 'u10'"):
        inspeccionar("2024-03-01", raiz=tmp_path)


def test_desempaquetar_y_combinar_zip(tmp_path: Path):
    import zipfile
    from preparacion.era5 import _desempaquetar_y_combinar

    nc1 = tmp_path / "part1.nc"
    nc2 = tmp_path / "part2.nc"

    with Dataset(nc1, "w") as ds:
        ds.createDimension("valid_time", 2)
        ds.createDimension("latitude", 2)
        ds.createDimension("longitude", 2)
        v = ds.createVariable("u10", "f4", ("valid_time", "latitude", "longitude"))
        v.units = "m s**-1"
        v[:] = np.ones((2, 2, 2))

    with Dataset(nc2, "w") as ds:
        ds.createDimension("valid_time", 2)
        ds.createDimension("latitude", 2)
        ds.createDimension("longitude", 2)
        v = ds.createVariable("tp", "f4", ("valid_time", "latitude", "longitude"))
        v.units = "m"
        v[:] = np.full((2, 2, 2), 0.005)

    zip_path = tmp_path / "descarga.zip"
    with zipfile.ZipFile(zip_path, "w") as zf:
        zf.write(nc1, arcname="instant.nc")
        zf.write(nc2, arcname="accum.nc")

    nc1.unlink()
    nc2.unlink()

    final_nc = tmp_path / "combinado.nc"
    _desempaquetar_y_combinar(zip_path, final_nc)

    assert final_nc.exists()
    with Dataset(final_nc) as ds:
        assert "u10" in ds.variables
        assert "tp" in ds.variables
        assert ds.variables["u10"].units == "m s**-1"
        assert ds.variables["tp"].units == "m"

