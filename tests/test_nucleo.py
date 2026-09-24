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


def test_cinco_pares_destacados_y_geodesica():
    # Coordenadas y elevaciones de los aeropuertos destacados
    coordenadas = {
        "LEBL": (41.2971, 2.0785, 14.0),
        "LEMD": (40.4936, -3.5668, 2000.0),
        "LFPG": (49.0097, 2.5479, 392.0),
        "EGLL": (51.4706, -0.4619, 83.0),
        "EPWA": (52.1657, 20.9671, 362.0),
        "LELN": (42.5890, -5.6556, 3006.0),
    }
    pares = [
        ("LEBL", "LEMD"),  # Barcelona - Madrid
        ("LEBL", "LFPG"),  # Barcelona - París
        ("LEBL", "EGLL"),  # Barcelona - Londres
        ("EGLL", "EPWA"),  # Londres - Varsovia
        ("LELN", "LEMD"),  # León - Madrid
    ]
    for origen, destino in pares:
        lat1, lon1, elev1 = coordenadas[origen]
        lat2, lon2, elev2 = coordenadas[destino]
        dist_m = distancia_m(lat1, lon1, lat2, lon2)
        dist_km = dist_m / 1000.0
        assert dist_km > 250.0  # Todas las rutas destacadas tienen longitud aeronáutica real
        muestras = muestras_geodesicas(lat1, lon1, lat2, lon2, paso_km=5.0)
        assert len(muestras) >= 2
        assert muestras[0][0] == 0.0
        assert muestras[-1][0] == pytest.approx(dist_km, abs=0.01)

        # Perfil con FL300 y FL alternativo FL240
        perfil_fl300 = construir_perfil(dist_km, elev1, elev2, 30_000)
        perfil_fl240 = construir_perfil(dist_km, elev1, elev2, 24_000)

        # Si la ruta es corta (León - Madrid ~288 km), perfil_fl300 puede ser triangular o con crucero muy breve
        if origen == "LELN" and destino == "LEMD":
            assert dist_km < 350.0
        else:
            assert perfil_fl300.hay_crucero is True
            assert perfil_fl240.hay_crucero is True
            dur_crucero_300 = perfil_fl300.duracion_min - (perfil_fl300._ascenso_min + perfil_fl300._descenso_min)
            dur_crucero_240 = perfil_fl240.duracion_min - (perfil_fl240._ascenso_min + perfil_fl240._descenso_min)
            assert dur_crucero_240 > dur_crucero_300


def test_exclusion_niveles_bajo_superficie(tmp_path: Path):
    _escribir_episodio(tmp_path)
    from skybrief.episodios import Almacen
    almacen = Almacen(tmp_path)
    episodio = almacen.requerir("2024-03-01")

    # Modificar sp a nivel elevado (ej. 890 hPa en los vecinos)
    indice_hora = 12
    campos = episodio._hora_cache(indice_hora)
    campos["sp"][:] = 89000.0  # 890 hPa

    # Columna en punto interior
    col = episodio.columna(datetime(2024, 3, 1, 12, 0, tzinfo=timezone.utc), 40.2, -3.2)
    assert col is not None
    # Los niveles >= 890 hPa (1000, 975, 950, 925, 900) deben haber sido excluidos
    niveles_en_col = [r["p"] for r in col]
    assert all(p < 890.0 for p in niveles_en_col)

    # Muestra a 950 hPa (bajo tierra) devuelve None
    assert episodio.muestra_en(datetime(2024, 3, 1, 12, 0, tzinfo=timezone.utc), 40.2, -3.2, 950.0) is None
    # Muestra a 500 hPa (en vuelo) devuelve datos válidos
    assert episodio.muestra_en(datetime(2024, 3, 1, 12, 0, tzinfo=timezone.utc), 40.2, -3.2, 500.0) is not None


def test_distincion_viento_chorro_no_turbulencia_y_precipitacion(tmp_path: Path):
    _escribir_episodio(tmp_path)
    cliente = TestClient(crear_aplicacion(tmp_path))

    # Campo de viento a 300 hPa
    viento = cliente.get("/api/episodios/2024-03-01/campo", params={"hora": 12, "variable": "velocidad_viento", "nivel": 300})
    assert viento.status_code == 200
    cuerpo_v = viento.json()
    assert cuerpo_v["unidad"] == "m/s"
    assert "no equivale a turbulencia" in (cuerpo_v["nota"] or "")

    # Campo de precipitación con su nota de acumulación
    precip = cliente.get("/api/episodios/2024-03-01/campo", params={"hora": 12, "variable": "precipitacion"})
    assert precip.status_code == 200
    cuerpo_p = precip.json()
    assert cuerpo_p["unidad"] == "mm"
    assert "Acumulación de la hora" in (cuerpo_p["nota"] or "")


def test_catalogo_publicado_concurso():
    ruta_cat = Path(__file__).resolve().parent.parent / "datos" / "catalogo" / "catalogo.json"
    assert ruta_cat.exists(), "El catálogo publicado debe existir."
    doc = json.loads(ruta_cat.read_text(encoding="utf-8"))
    assert doc["estado"] == "publicado"
    assert doc["total"] >= 700
    aeropuertos = {a["oaci"]: a for a in doc["aeropuertos"]}
    assert "LELN" in aeropuertos, "LELN debe formar parte del catálogo común."
    for destacado in ("LEBL", "LEMD", "LFPG", "EGLL", "EPWA"):
        assert destacado in aeropuertos, f"{destacado} debe estar en el catálogo."
    for a in doc["aeropuertos"]:
        assert 27.0 <= a["latitud"] <= 75.0
        assert -30.0 <= a["longitud"] <= 48.0
        assert len(a["pistas"]) >= 1


def test_episodios_reales_concurso_y_cinco_pares():
    raiz = Path(__file__).resolve().parent.parent
    from skybrief.catalogo import Catalogo
    from skybrief.episodios import Almacen
    from skybrief.ruta import calcular, RutaRechazada
    from skybrief.esquemas import SolicitudRuta

    cat = Catalogo(raiz / "datos")
    almacen = Almacen(raiz)
    pares = [
        ("LEBL", "LEMD"),
        ("LEBL", "LFPG"),
        ("LEBL", "EGLL"),
        ("EGLL", "EPWA"),
        ("LELN", "LEMD"),
    ]

    for fecha in ("2023-11-02", "2024-03-01"):
        manifiesto_path = raiz / "datos" / "episodios" / fecha / "manifiesto.json"
        assert manifiesto_path.exists(), f"Manifiesto de {fecha} no encontrado."
        man = json.loads(manifiesto_path.read_text(encoding="utf-8"))
        assert man["completo"] is True
        assert len(man["horas_utc"]) == 24
        assert len(man["niveles_hpa"]) == 23

        for orig, dest in pares:
            salida = datetime.fromisoformat(f"{fecha}T10:00:00+00:00")
            sol = SolicitudRuta(episodio=fecha, origen=orig, destino=dest, salida=salida, fl=300)
            res = calcular(almacen, cat, sol)
            assert res.distancia_km > 250
            assert res.duracion_minutos > 20
            assert len(res.muestras) >= 2
            # Cobertura meteorológica estricta a lo largo de toda la ruta (desde despegue hasta aterrizaje)
            assert all(m.temperatura_c is not None for m in res.muestras), f"Muestras sin temperatura en {orig}->{dest} ({fecha})"
            assert all(m.viento_mps is not None for m in res.muestras), f"Muestras sin viento en {orig}->{dest} ({fecha})"
            assert all(m.ellrod1.estado in ("sin_senal", "bajo", "medio", "alto", "no_aplica") for m in res.muestras), f"Ellrod1 en sin_dato en {orig}->{dest} ({fecha})"
            assert res.pista_origen is not None
            assert res.pista_destino is not None
            # Verificar que cambiar a FL240 altera el perfil
            sol_fl240 = SolicitudRuta(episodio=fecha, origen=orig, destino=dest, salida=salida, fl=240)
            res_fl240 = calcular(almacen, cat, sol_fl240)
            assert res_fl240.fl == 240
            assert res_fl240.altitud_maxima_ft <= 24_000

        # Comprobar rechazo cuando el vuelo excede el final de la jornada (ej. salida a las 23:30Z)
        salida_tardia = datetime.fromisoformat(f"{fecha}T23:30:00+00:00")
        sol_tardia = SolicitudRuta(episodio=fecha, origen="LEBL", destino="LFPG", salida=salida_tardia, fl=300)
        with pytest.raises(RutaRechazada):
            calcular(almacen, cat, sol_tardia)
