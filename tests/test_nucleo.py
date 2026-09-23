"""Contratos numéricos que no dependen de la descarga europea."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from netCDF4 import Dataset

from skybrief.constantes import NIVELES_HPA, VARIABLES_NIVEL, VARIABLES_SUPERFICIE
from skybrief.geodesia import distancia_m, muestras_geodesicas
from skybrief.indicadores import evaluar, potencial_engelamiento
from skybrief.main import crear_aplicacion
from skybrief.metar_taf import interpretar_metar, interpretar_taf
from skybrief.perfil import construir_perfil
from skybrief.pista import seleccionar_pista
from skybrief.esquemas import Cabecera

AHORA = datetime(2026, 9, 23, 18, 40, tzinfo=timezone.utc)


def test_geodesica_y_ultimo_tramo():
    metros = distancia_m(41.2971, 2.0785, 40.4936, -3.5668)
    assert metros == pytest.approx(483_921, abs=50)
    puntos = muestras_geodesicas(41.2971, 2.0785, 40.4936, -3.5668)
    saltos = [b[0] - a[0] for a, b in zip(puntos, puntos[1:])]
    assert max(saltos) <= 5.001
    assert puntos[-1][0] == pytest.approx(metros / 1000, abs=0.01)


def test_perfil_largo_y_triangular():
    largo = construir_perfil(700, 0, 0, 30_000)
    assert largo.hay_crucero
    assert largo.altitud_ft(0) == 0
    assert largo.altitud_ft(largo.duracion_min) == 0
    assert largo.altitud_ft(largo.duracion_min / 2) == pytest.approx(30_000)
    assert largo.fase(largo.duracion_min / 2) == "crucero"
    corto = construir_perfil(100, 0, 0, 30_000)
    assert not corto.hay_crucero
    assert corto.altitud_maxima_ft == pytest.approx(7_714, abs=2)
    assert corto.fase(corto.duracion_min / 2) == "ascenso"
    assert corto.fase(corto.duracion_min) == "descenso"


def test_pista_empate_calma_y_variable():
    cabeceras = [
        Cabecera(identificador="27", orientacion_verdadera_grados=270),
        Cabecera(identificador="28", orientacion_verdadera_grados=280),
        Cabecera(identificador="09", orientacion_verdadera_grados=90),
    ]
    empate = seleccionar_pista(
        cabeceras[:2], direccion_grados=280, velocidad_kt=10, racha_kt=18,
        variable=False, fuente="prueba", hora=AHORA,
    )
    assert empate.estado == "empate"
    assert set(empate.destacadas) == {"27", "28"}
    assert empate.cabeceras[0].racha_de_cara_kt is not None
    calma = seleccionar_pista(
        cabeceras, direccion_grados=270, velocidad_kt=2, racha_kt=None,
        variable=False, fuente="prueba", hora=AHORA,
    )
    assert calma.estado == "calma" and calma.destacadas == []
    variable = seleccionar_pista(
        cabeceras, direccion_grados=None, velocidad_kt=8, racha_kt=None,
        variable=True, fuente="prueba", hora=AHORA,
    )
    assert variable.estado == "variable"
    cara = seleccionar_pista(
        [cabeceras[0], cabeceras[2]], direccion_grados=270, velocidad_kt=12, racha_kt=None,
        variable=False, fuente="prueba", hora=AHORA,
    )
    assert cara.estado == "seleccionada" and cara.destacadas == ["27"]


def test_engelamiento_discordante_no_es_sin_senal():
    assert potencial_engelamiento(-10, 40, 0.02) is None
    resultado = evaluar({
        "presion_hpa": 400, "altura_m": 7000, "deformacion_s1": 1e-4, "cizalladura_s1": 0.006,
        "temperatura_c": -10, "humedad_pct": 40, "liquido_gkg": 0.02,
    }, "crucero")
    assert resultado["engelamiento"].estado == "no_evaluable"
    assert resultado["ellrod1"].estado == "alto"
    assert resultado["cizalladura"].estado == "no_aplica"
    bajo = evaluar({
        "presion_hpa": 700, "altura_m": 3000, "deformacion_s1": 0, "cizalladura_s1": 0.001,
        "temperatura_c": 5, "humedad_pct": 90, "liquido_gkg": 0,
    }, "ascenso")
    assert bajo["ellrod1"].estado == "no_aplica"
    assert bajo["cizalladura"].estado == "sin_senal"
    assert bajo["engelamiento"].estado == "sin_senal"


def test_metar_cavok_vrb_y_taf_probabilistico():
    metar, viento = interpretar_metar("METAR LELN 231830Z VRB02KT CAVOK 24/03 Q1024", AHORA)
    assert metar.observado_en == datetime(2026, 9, 23, 18, 30, tzinfo=timezone.utc)
    assert viento["variable"] and viento["velocidad_kt"] == 2
    assert "10 km o más" in metar.sintesis
    con_tendencia, _ = interpretar_metar("METAR LEBL 231900Z 13002KT 9999 FEW007 24/17 Q1022 NOSIG", AHORA)
    assert "Nubes escasas" in con_tendencia.sintesis
    assert "sin cambios significativos" in con_tendencia.sintesis
    assert "no contiene" not in con_tendencia.sintesis
    assert any(grupo.codigo == "Q1024" for grupo in metar.grupos)
    taf = interpretar_taf(
        "TAF LEMD 231700Z 2318/2424 VRB04KT CAVOK TX34/2415Z TN16/2406Z PROB40 TEMPO 2412/2416 18008G18KT",
        AHORA,
    )
    assert taf.estado == "vigente"
    assert any("40" in cambio and "Temporalmente" in cambio for cambio in taf.cambios)
    assert "34" in taf.sintesis
    caducado = interpretar_taf("TAF LELN 011200Z 0112/0118 27010KT CAVOK", AHORA)
    assert caducado.estado == "caducado"
    assert "fuera de su periodo" in caducado.sintesis
    vacio, _ = interpretar_metar(None, AHORA)
    assert vacio.estado == "ausente" and vacio.sintesis == "Sin parte disponible."


def _escribir_episodio(raiz: Path) -> None:
    fecha = raiz / "datos" / "episodios" / "2024-03-01"
    fecha.mkdir(parents=True)
    lat = np.array([41.0, 40.5, 40.0, 39.5])
    lon = np.array([-4.0, -3.5, -3.0, -2.5])
    niveles = np.array(NIVELES_HPA, dtype=np.float64)
    inicio = datetime(2024, 3, 1, tzinfo=timezone.utc)
    tiempos = np.array([(inicio + timedelta(hours=hora)).timestamp() for hora in range(24)])
    with Dataset(fecha / "niveles.nc", "w") as datos:
        datos.createDimension("valid_time", 24)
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
        for nombre, valor in {"u": 10.0, "v": 0.0, "t": 250.0, "r": 80.0, "clwc": 0.0}.items():
            datos.createVariable(nombre, "f4", forma)[:] = valor
        geopotencial = datos.createVariable("z", "f4", forma)
        for indice, presion in enumerate(niveles):
            geopotencial[:, indice] = (1013.25 - presion) * 16 * 9.80665
    with Dataset(fecha / "superficie.nc", "w") as suelo:
        suelo.createDimension("valid_time", 24)
        suelo.createDimension("latitude", len(lat))
        suelo.createDimension("longitude", len(lon))
        vt = suelo.createVariable("valid_time", "f8", ("valid_time",))
        vt.units = "seconds since 1970-01-01"
        vt[:] = tiempos
        suelo.createVariable("latitude", "f8", ("latitude",))[:] = lat
        suelo.createVariable("longitude", "f8", ("longitude",))[:] = lon
        forma = ("valid_time", "latitude", "longitude")
        for nombre in VARIABLES_SUPERFICIE:
            suelo.createVariable(nombre, "f4", forma)[:] = {
                "u10": 5.0, "v10": 0.0, "sp": 101325.0, "msl": 101325.0,
                "t2m": 280.0, "tcc": 0.2, "tp": 0.001,
            }[nombre]
    manifiesto = {
        "completo": True,
        "fecha": "2024-03-01",
        "archivos": {},
        "motivo": "Episodio sintético de prueba.",
    }
    (fecha / "manifiesto.json").write_text(json.dumps(manifiesto), encoding="utf-8")
    catalogo = {
        "estado": "publicado",
        "motivo": "Catálogo mínimo de prueba.",
        "aeropuertos": [
            _aeropuerto("LEAA", "Uno", 40.6, -3.6, 300),
            _aeropuerto("LEBB", "Dos", 40.2, -3.2, 600),
        ],
    }
    destino = raiz / "datos" / "catalogo"
    destino.mkdir(parents=True)
    (destino / "catalogo.json").write_text(json.dumps(catalogo), encoding="utf-8")


def _aeropuerto(oaci: str, nombre: str, lat: float, lon: float, elevacion: float) -> dict:
    return {
        "oaci": oaci, "nombre": nombre, "ciudad": nombre, "pais": "España",
        "latitud": lat, "longitud": lon, "elevacion_ft": elevacion,
        "pistas": [{
            "identificador": "09/27",
            "cabeceras": [
                {"identificador": "09", "orientacion_verdadera_grados": 90},
                {"identificador": "27", "orientacion_verdadera_grados": 270},
            ],
        }],
    }


def test_api_de_ruta_campo_y_salud(tmp_path: Path):
    _escribir_episodio(tmp_path)
    cliente = TestClient(crear_aplicacion(tmp_path))
    salud = cliente.get("/api/salud")
    assert salud.status_code == 200
    assert salud.json()["servicio"] == "skybrief"
    marzo = next(item for item in salud.json()["episodios"] if item["fecha"] == "2024-03-01")
    assert marzo["estado"] == "concurso"
    campo = cliente.get("/api/episodios/2024-03-01/campo", params={"hora": 12, "variable": "msl"})
    assert campo.status_code == 200
    assert campo.json()["unidad"] == "hPa"
    assert campo.json()["estado"] == "disponible"
    precip = cliente.get("/api/episodios/2024-03-01/campo", params={"hora": 12, "variable": "precipitacion"})
    assert "hora" in (precip.json()["nota"] or "")
    ruta = cliente.post("/api/rutas", json={
        "episodio": "2024-03-01", "origen": "LEAA", "destino": "LEBB",
        "salida": "2024-03-01T12:00:00Z", "fl": 300,
    })
    assert ruta.status_code == 200, ruta.text
    cuerpo = ruta.json()
    assert cuerpo["hay_crucero"] is False
    assert "triangular" in (cuerpo["nota_perfil"] or "")
    assert any(muestra["cizalladura"]["estado"] == "sin_senal" for muestra in cuerpo["muestras"])
    assert {muestra["ellrod1"]["estado"] for muestra in cuerpo["muestras"]} <= {"no_aplica", "sin_dato"}
    assert cuerpo["pista_origen"]["estado"] == "seleccionada"
    fuera = cliente.post("/api/rutas", json={
        "episodio": "2024-03-01", "origen": "LEAA", "destino": "LEBB",
        "salida": "2024-03-01T23:59:00Z", "fl": 300,
    })
    assert fuera.status_code == 422
    assert "horas disponibles" in fuera.json()["detail"]
    assert set(VARIABLES_NIVEL)
