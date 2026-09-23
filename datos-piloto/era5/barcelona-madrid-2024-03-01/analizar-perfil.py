# /// script
# requires-python = ">=3.11"
# dependencies = ["netcdf4>=1.7,<2", "numpy>=2,<3"]
# ///
"""Muestra ERA5 sobre una ruta y un perfil de vuelo ilustrativos.

Genera datos diagnósticos para revisión, no resultados de la aplicación.
"""

import argparse
import csv
import json
import math
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from netCDF4 import Dataset


FOLDER = Path(__file__).parent
G = 9.80665
R = 6_371_008.8
CLIMB_M_PER_MIN = 2_000 * 0.3048
DESCENT_M_PER_MIN = 2_000 * 0.3048
ORIGIN_M = 4.0
DESTINATION_M = 610.0


def distance_km(a, b):
    lon1, lat1 = np.radians(a)
    lon2, lat2 = np.radians(b)
    haversine = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return R * 2 * math.asin(math.sqrt(haversine)) / 1000


def route_samples():
    route = json.loads((FOLDER / "ruta-lebl-lemd.geojson").read_text(encoding="utf-8"))
    legs = []
    for feature in route["features"]:
        coords = feature["geometry"]["coordinates"]
        for a, b in zip(coords, coords[1:]):
            legs.append((a, b, feature["properties"]["segment"], distance_km(a, b)))
    total = sum(leg[3] for leg in legs)
    samples = []
    passed = 0.0
    for a, b, name, length in legs:
        for step in range(max(1, math.ceil(length / 5))):
            fraction = step / max(1, math.ceil(length / 5))
            samples.append((passed + length * fraction, a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction, name))
        passed += length
    samples.append((total, legs[-1][1][0], legs[-1][1][1], legs[-1][2]))
    return samples, total


def corners(latitudes, longitudes, latitude, longitude):
    i1 = int(np.searchsorted(-latitudes, -latitude))
    j1 = int(np.searchsorted(longitudes, longitude))
    i1 = max(1, min(i1, len(latitudes) - 1))
    j1 = max(1, min(j1, len(longitudes) - 1))
    i0, j0 = i1 - 1, j1 - 1
    lat0, lat1 = latitudes[i0], latitudes[i1]
    lon0, lon1 = longitudes[j0], longitudes[j1]
    y = (latitude - lat0) / (lat1 - lat0)
    x = (longitude - lon0) / (lon1 - lon0)
    return i0, i1, j0, j1, [(1 - y) * (1 - x), (1 - y) * x, y * (1 - x), y * x]


def interpolate(array, indices):
    i0, i1, j0, j1, weights = indices
    return float(np.dot(weights, [array[i0, j0], array[i0, j1], array[i1, j0], array[i1, j1]]))


def deformation(u, v, latitudes, longitudes):
    lat_rad = np.radians(latitudes)
    lon_rad = np.radians(longitudes)
    du_dx = np.gradient(u, lon_rad, axis=-1) / (R * np.cos(lat_rad)[None, :, None])
    dv_dx = np.gradient(v, lon_rad, axis=-1) / (R * np.cos(lat_rad)[None, :, None])
    du_dy = np.gradient(u, lat_rad, axis=-2) / R
    dv_dy = np.gradient(v, lat_rad, axis=-2) / R
    return np.sqrt((du_dx - dv_dy) ** 2 + (dv_dx + du_dy) ** 2)


def profile_at(time_index, indices, fields, surface_pressure, levels, deform):
    # Se rechaza el nivel si cualquiera de los cuatro nodos de interpolación queda bajo tierra.
    i0, i1, j0, j1, _ = indices
    pressure = surface_pressure[time_index]
    min_surface_hpa = min(float(pressure[i, j]) for i in (i0, i1) for j in (j0, j1)) / 100
    records = []
    for k, level in enumerate(levels):
        if level >= min_surface_hpa:
            continue
        record = {"p": float(level)}
        for variable in ("u", "v", "z", "t", "r", "clwc"):
            record[variable] = interpolate(fields[variable][time_index, k], indices)
        record["height_m"] = record["z"] / G
        record["deformation_s1"] = interpolate(deform[time_index, k], indices)
        records.append(record)
    records.sort(key=lambda item: item["height_m"])
    return records


def values_at_height(records, height_m):
    for low, high in zip(records, records[1:]):
        if low["height_m"] <= height_m <= high["height_m"]:
            f = (height_m - low["height_m"]) / (high["height_m"] - low["height_m"])
            blend = lambda name: low[name] + f * (high[name] - low[name])
            dz = high["height_m"] - low["height_m"]
            shear_s1 = math.hypot(high["u"] - low["u"], high["v"] - low["v"]) / dz
            return {
                "pressure_hpa": math.exp(math.log(low["p"]) + f * (math.log(high["p"]) - math.log(low["p"]))),
                "wind_mps": math.hypot(blend("u"), blend("v")),
                "shear_mps_km": shear_s1 * 1000,
                "ellrod1_s2": shear_s1 * blend("deformation_s1"),
                "temperature_c": blend("t") - 273.15,
                "relative_humidity_pct": blend("r"),
                "cloud_liquid_gkg": max(0, blend("clwc")) * 1000,
                "layer_hpa": f"{low['p']:g}-{high['p']:g}",
            }
    return None


def category(value, low, medium, high):
    if value >= high:
        return "alto"
    if value >= medium:
        return "medio"
    if value >= low:
        return "bajo"
    return "sin señal"


def icing_score(temperature_c, humidity_pct, liquid_gkg):
    if -25 < temperature_c < 0 and liquid_gkg >= 0.005 and humidity_pct < 50:
        return None
    if temperature_c <= -25 or temperature_c >= 0:
        temperature = 0.0
    elif temperature_c < -15:
        temperature = (temperature_c + 25) / 10
    elif temperature_c <= -5:
        temperature = 1.0
    else:
        temperature = -temperature_c / 5
    humidity = max(0.0, min(1.0, (humidity_pct - 70) / 25))
    liquid = max(0.0, min(1.0, liquid_gkg / 0.05))
    support = max(0.0, min(1.0, (humidity_pct - 50) / 30))
    return temperature * (0.2 * humidity + 0.8 * liquid) * support


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--date", default="2024-03-01", help="fecha del episodio en formato YYYY-MM-DD")
    parser.add_argument("--data-dir", type=Path, default=FOLDER, help="carpeta con los dos NetCDF de España")
    parser.add_argument("--departure", default="12:20", help="HH:MM UTC")
    parser.add_argument("--cruise-ft", type=float, default=30_000)
    parser.add_argument("--speed-kmh", type=float, default=500)
    parser.add_argument("--summary-only", action="store_true")
    args = parser.parse_args()
    departure = datetime.strptime(args.date + " " + args.departure, "%Y-%m-%d %H:%M").replace(tzinfo=timezone.utc)
    switch_time = departure.replace(hour=13, minute=0)
    end_of_data = departure.replace(hour=14, minute=0)
    cruise_m = args.cruise_ft * 0.3048
    if args.speed_kmh <= 0 or cruise_m <= max(ORIGIN_M, DESTINATION_M):
        parser.error("velocidad y altura de crucero deben ser positivas y coherentes")
    points, distance = route_samples()
    duration_min = distance / args.speed_kmh * 60
    climb_min = (cruise_m - ORIGIN_M) / CLIMB_M_PER_MIN
    descent_min = (cruise_m - DESTINATION_M) / DESCENT_M_PER_MIN
    if climb_min + descent_min >= duration_min:
        parser.error("el perfil no permite crucero con esa velocidad y altura")
    if departure.hour < 12 or departure + timedelta(minutes=duration_min) >= end_of_data:
        parser.error("el vuelo debe quedar cubierto por los campos de las 12:00 y 13:00")
    path = args.data_dir / "niveles-presion-espana-23-niveles.nc"
    with Dataset(path) as upper, Dataset(args.data_dir / "superficie-espana.nc") as surface:
        expected_times = [int(departure.replace(hour=hour, minute=0).timestamp()) for hour in (12, 13)]
        for dataset in (upper, surface):
            if list(map(int, dataset["valid_time"][:])) != expected_times:
                parser.error("las horas del NetCDF no corresponden a la fecha seleccionada")
        latitudes = np.asarray(upper["latitude"][:])
        longitudes = np.asarray(upper["longitude"][:])
        levels = np.asarray(upper["pressure_level"][:])
        fields = {name: np.asarray(upper[name][:]) for name in ("u", "v", "z", "t", "r", "clwc")}
        surface_pressure = np.asarray(surface["sp"][:])
        deform = np.stack([deformation(fields["u"][h], fields["v"][h], latitudes, longitudes) for h in range(2)])
        rows = []
        for travelled, lon, lat, segment in points:
            elapsed_min = travelled / args.speed_kmh * 60
            instant = departure + timedelta(minutes=elapsed_min)
            hour = 0 if instant < switch_time else 1
            if elapsed_min < climb_min:
                height = ORIGIN_M + elapsed_min * CLIMB_M_PER_MIN
                phase = "ascenso"
            elif elapsed_min > duration_min - descent_min:
                height = DESTINATION_M + (duration_min - elapsed_min) * DESCENT_M_PER_MIN
                phase = "descenso"
            else:
                height = cruise_m
                phase = "crucero"
            indices = corners(latitudes, longitudes, lat, lon)
            records = profile_at(hour, indices, fields, surface_pressure, levels, deform)
            values = values_at_height(records, height)
            row = {
                "distance_km": round(travelled, 2), "longitude": round(lon, 5), "latitude": round(lat, 5),
                "segment": segment, "time_utc": instant.strftime("%Y-%m-%d %H:%M:%S"),
                "field_utc": f"{args.date} {12 + hour}:00:00", "phase": phase,
                "height_m": round(height, 1), "meteo_available": values is not None,
            }
            if values:
                row.update({key: float(f"{value:.10g}") if isinstance(value, float) else value for key, value in values.items()})
                row["cat_level"] = category(values["ellrod1_s2"], 1e-7, 3e-7, 5e-7) if values["pressure_hpa"] <= 500 else "fuera de alcance"
                row["shear_level"] = category(values["shear_mps_km"], 2, 4, 6) if phase != "crucero" and height <= 5000 else "fuera de alcance"
                score = icing_score(values["temperature_c"], values["relative_humidity_pct"], values["cloud_liquid_gkg"])
                row["icing_score"] = float(f"{score:.8g}") if score is not None else ""
                row["icing_level"] = category(score, 0.2, 0.45, 0.7) if score is not None else "datos discordantes"
            else:
                row.update({"cat_level": "sin datos", "shear_level": "sin datos", "icing_level": "sin datos"})
            rows.append(row)
    output = args.data_dir / "muestreo-perfil.csv"
    columns = ["distance_km", "longitude", "latitude", "segment", "time_utc", "field_utc", "phase", "height_m", "meteo_available", "pressure_hpa", "wind_mps", "shear_mps_km", "ellrod1_s2", "temperature_c", "relative_humidity_pct", "cloud_liquid_gkg", "layer_hpa", "cat_level", "shear_level", "icing_score", "icing_level"]
    if not args.summary_only:
        with output.open("w", newline="", encoding="utf-8") as file:
            writer = csv.DictWriter(file, fieldnames=columns)
            writer.writeheader()
            writer.writerows(rows)
    print(f"{len(rows)} samples / {distance:.1f} km / {duration_min:.1f} min; arrival {rows[-1]['time_utc']} UTC")
    print(f"Climb {climb_min:.1f} min; descent {descent_min:.1f} min; weather available {sum(row['meteo_available'] for row in rows)}/{len(rows)}")
    for phase in ("ascenso", "crucero", "descenso"):
        section = [row for row in rows if row["phase"] == phase and row["meteo_available"]]
        if section:
            print(f"{phase}: {len(section)} records; shear {min(row['shear_mps_km'] for row in section):.2f}-{max(row['shear_mps_km'] for row in section):.2f} m/s/km; liquid max {max(row['cloud_liquid_gkg'] for row in section):.4f} g/kg")
    for indicator in ("cat_level", "shear_level", "icing_level"):
        print(indicator, {label: sum(row[indicator] == label for row in rows) for label in ("sin señal", "bajo", "medio", "alto", "datos discordantes", "fuera de alcance", "sin datos")})
    if not args.summary_only:
        print(f"CSV: {output.name}")


if __name__ == "__main__":
    main()
