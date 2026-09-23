"""Geodésica WGS84 y muestreo del trayecto."""

from __future__ import annotations

import math

from geographiclib.geodesic import Geodesic

from skybrief.constantes import MUESTRA_MAX_KM

_GEODESICA = Geodesic.WGS84


def inversa(lat1: float, lon1: float, lat2: float, lon2: float) -> dict[str, float]:
    return _GEODESICA.Inverse(lat1, lon1, lat2, lon2)


def distancia_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    return float(inversa(lat1, lon1, lat2, lon2)["s12"])


def punto_a_distancia(
    lat1: float, lon1: float, lat2: float, lon2: float, distancia_m_punto: float,
) -> tuple[float, float]:
    trayecto = inversa(lat1, lon1, lat2, lon2)
    punto = _GEODESICA.Direct(lat1, lon1, trayecto["azi1"], distancia_m_punto)
    return float(punto["lat2"]), float(punto["lon2"])


def muestras_geodesicas(
    lat1: float, lon1: float, lat2: float, lon2: float, paso_km: float = MUESTRA_MAX_KM,
) -> list[tuple[float, float, float]]:
    """Puntos (distancia_km, latitud, longitud). El último tramo puede ser más corto."""
    total_m = distancia_m(lat1, lon1, lat2, lon2)
    if total_m == 0:
        return [(0.0, lat1, lon1)]
    paso_m = paso_km * 1000
    n_tramos = max(1, math.ceil(total_m / paso_m - 1e-9))
    puntos: list[tuple[float, float, float]] = []
    for indice in range(n_tramos + 1):
        if indice == n_tramos:
            avanzado = total_m
            lat, lon = lat2, lon2
        else:
            avanzado = min(total_m, indice * paso_m)
            lat, lon = punto_a_distancia(lat1, lon1, lat2, lon2, avanzado)
        puntos.append((avanzado / 1000, lat, lon))
    return puntos


def permanece_en_rectangulo(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    lat_min: float,
    lat_max: float,
    lon_min: float,
    lon_max: float,
    paso_km: float = 50.0,
) -> bool:
    for _distancia, lat, lon in muestras_geodesicas(lat1, lon1, lat2, lon2, paso_km):
        if not (lat_min <= lat <= lat_max and lon_min <= lon <= lon_max):
            return False
    return True
