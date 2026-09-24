"""Interpolación horizontal y vertical. No se extrapola fuera de la malla ni bajo el terreno."""

from __future__ import annotations

import math

import numpy as np

from skybrief.constantes import GRAVEDAD, RADIO_DEFORMACION_M


def prepara_ejes(latitudes: np.ndarray, longitudes: np.ndarray) -> tuple[np.ndarray, np.ndarray, bool, bool]:
    lat = np.asarray(latitudes, dtype=np.float64)
    lon = np.asarray(longitudes, dtype=np.float64)
    return lat, lon, bool(lat[0] > lat[-1]), bool(np.max(np.diff(lon)) > 180)


def localizar(
    latitudes: np.ndarray, longitudes: np.ndarray, latitud: float, longitud: float,
) -> tuple[int, int, int, int, list[float]] | None:
    """Índices y pesos bilineales. None si el punto cae fuera de las celdas de la malla."""
    if latitudes[0] > latitudes[-1]:
        if not (latitudes[-1] <= latitud <= latitudes[0]):
            return None
        posicion = int(np.searchsorted(-latitudes, -latitud))
    else:
        if not (latitudes[0] <= latitud <= latitudes[-1]):
            return None
        posicion = int(np.searchsorted(latitudes, latitud))
    if not (longitudes[0] <= longitud <= longitudes[-1]):
        return None
    columna = int(np.searchsorted(longitudes, longitud))
    fila = min(max(posicion, 1), len(latitudes) - 1)
    columna = min(max(columna, 1), len(longitudes) - 1)
    fila_0, col_0 = fila - 1, columna - 1
    lat_0, lat_1 = float(latitudes[fila_0]), float(latitudes[fila])
    lon_0, lon_1 = float(longitudes[col_0]), float(longitudes[columna])
    if lat_1 == lat_0 or lon_1 == lon_0:
        return None
    peso_lat = (latitud - lat_0) / (lat_1 - lat_0)
    peso_lon = (longitud - lon_0) / (lon_1 - lon_0)
    if not (0 <= peso_lat <= 1 and 0 <= peso_lon <= 1):
        return None
    pesos = [
        (1 - peso_lat) * (1 - peso_lon),
        (1 - peso_lat) * peso_lon,
        peso_lat * (1 - peso_lon),
        peso_lat * peso_lon,
    ]
    return fila_0, fila, col_0, columna, pesos


def interpolar(malla: np.ndarray, indices: tuple[int, int, int, int, list[float]]) -> float:
    fila_0, fila_1, col_0, col_1, pesos = indices
    valores = (
        malla[fila_0, col_0], malla[fila_0, col_1], malla[fila_1, col_0], malla[fila_1, col_1],
    )
    if any(not math.isfinite(float(valor)) for valor in valores):
        return math.nan
    return float(np.dot(pesos, valores))


def deformacion(componente_u: np.ndarray, componente_v: np.ndarray, latitudes: np.ndarray, longitudes: np.ndarray) -> np.ndarray:
    """D de Ellrod en s⁻¹. Las distancias usan el radio del método, no la elipse WGS84."""
    lat_rad = np.radians(latitudes)
    lon_rad = np.radians(longitudes)
    coseno = np.cos(lat_rad)[:, None]
    du_dx = np.gradient(componente_u, lon_rad, axis=-1) / (RADIO_DEFORMACION_M * coseno)
    dv_dx = np.gradient(componente_v, lon_rad, axis=-1) / (RADIO_DEFORMACION_M * coseno)
    du_dy = np.gradient(componente_u, lat_rad, axis=-2) / RADIO_DEFORMACION_M
    dv_dy = np.gradient(componente_v, lat_rad, axis=-2) / RADIO_DEFORMACION_M
    return np.sqrt((du_dx - dv_dy) ** 2 + (dv_dx + du_dy) ** 2)


def en_presion(registros: list[dict[str, float | None]], presion_hpa: float) -> dict[str, float | None] | None:
    """Interpola en el logaritmo de la presión entre los dos niveles válidos que la encierran."""
    if len(registros) < 2 or not math.isfinite(presion_hpa):
        return None
    ordenados = sorted(registros, key=lambda item: item["p"], reverse=True)
    for bajo, alto in zip(ordenados, ordenados[1:]):
        # `bajo` está más cerca del suelo (mayor presión) que `alto`.
        if alto["p"] <= presion_hpa <= bajo["p"]:
            if bajo["p"] == alto["p"]:
                return None
            fraccion = (math.log(presion_hpa) - math.log(bajo["p"])) / (math.log(alto["p"]) - math.log(bajo["p"]))
            def mezcla(nombre: str) -> float | None:
                inferior, superior = bajo[nombre], alto[nombre]
                if fraccion == 0:
                    return inferior
                if fraccion == 1:
                    return superior
                if inferior is None or superior is None:
                    return None
                return inferior + fraccion * (superior - inferior)
            dz = alto["altura_m"] - bajo["altura_m"]
            if dz == 0:
                return None
            cizalla = math.hypot(alto["u"] - bajo["u"], alto["v"] - bajo["v"]) / abs(dz)
            return {
                "presion_hpa": presion_hpa,
                "altura_m": mezcla("altura_m"),
                "u": mezcla("u"),
                "v": mezcla("v"),
                "temperatura_c": mezcla("t") - 273.15,
                "humedad_pct": mezcla("r"),
                "liquido_gkg": None if mezcla("clwc") is None else max(0.0, mezcla("clwc")) * 1000,
                "deformacion_s1": mezcla("deformacion"),
                "cizalladura_s1": cizalla,
                "geopotencial": mezcla("z"),
            }
    return None


def altura_geopotencial(geopotencial: float) -> float:
    return geopotencial / GRAVEDAD
