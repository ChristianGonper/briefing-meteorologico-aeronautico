"""Construye la geometría documental LEBL–LEMD de este piloto.

Fuentes: ENAIRE AIP ENR 3.2 (N975) y fichas AD de LEBL/LEMD.
Los enlaces entre aeropuertos y aerovía son estimaciones geométricas.
"""

import json
import math
from pathlib import Path


def dms(value: str) -> float:
    degrees, minutes, seconds, hemisphere = value.split()
    result = int(degrees) + int(minutes) / 60 + float(seconds) / 3600
    return -result if hemisphere in {"S", "W"} else result


def point(name: str, latitude: str, longitude: str) -> dict:
    return {"name": name, "coordinates": [dms(longitude), dms(latitude)]}


points = {
    "LEBL": point("LEBL", "41 17 49 N", "002 04 42 E"),
    "BCN": point("BCN", "41 18 26 N", "002 06 28 E"),
    "ANTON": point("ANTON", "41 15 35 N", "001 41 54 E"),
    "XIKEN": point("XIKEN", "41 11 46 N", "001 09 59 E"),
    "OSLAP": point("OSLAP", "41 08 02 N", "000 40 00 E"),
    "SALAS": point("SALAS", "41 06 35 N", "000 28 35 E"),
    "RAMON": point("RAMON", "41 00 33 N", "000 17 07 W"),
    "NEXAS": point("NEXAS", "40 52 16 N", "000 47 34 W"),
    "DISVU": point("DISVU", "40 44 25 N", "001 15 48 W"),
    "ADUXO": point("ADUXO", "40 30 44 N", "002 03 51 W"),
    "CJN": point("CJN", "40 22 19 N", "002 32 41 W"),
    "PALIO": point("PALIO", "40 15 44 N", "003 02 54 W"),
    "AKOKI": point("AKOKI", "40 13 28 N", "003 13 07 W"),
    "LEMD": point("LEMD", "40 28 20 N", "003 33 39 W"),
}

segments = [
    ("salida-estimada", ["LEBL", "BCN"], "Conexión estimada de aeropuerto a aerovía."),
    ("N975", ["BCN", "ANTON", "XIKEN", "OSLAP", "SALAS", "RAMON", "NEXAS", "DISVU", "ADUXO", "CJN", "PALIO", "AKOKI"], "Aerovía RNAV N975, sentido oeste."),
    ("llegada-estimada", ["AKOKI", "LEMD"], "Conexión estimada de aerovía a aeropuerto."),
]


def km_between(first: list[float], second: list[float]) -> float:
    lon1, lat1 = map(math.radians, first)
    lon2, lat2 = map(math.radians, second)
    a = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(a))


features = []
total_km = 0.0
for name, names, description in segments:
    coordinates = [points[item]["coordinates"] for item in names]
    distance_km = sum(km_between(a, b) for a, b in zip(coordinates, coordinates[1:]))
    total_km += distance_km
    features.append({
        "type": "Feature",
        "properties": {"segment": name, "points": names, "description": description, "distance_km": round(distance_km, 1)},
        "geometry": {"type": "LineString", "coordinates": coordinates},
    })

output = Path(__file__).with_name("ruta-lebl-lemd.geojson")
output.write_text(json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"{output.name}: {total_km:.1f} km en {len(segments)} segmentos")
for feature in features:
    print(f"  {feature['properties']['segment']}: {feature['properties']['distance_km']:.1f} km")
