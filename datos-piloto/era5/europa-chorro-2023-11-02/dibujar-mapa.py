# /// script
# requires-python = ">=3.11"
# dependencies = ["netcdf4>=1.7,<2", "numpy>=2,<3", "matplotlib>=3.10,<4", "cartopy>=0.26,<1"]
# ///
"""Figura científica de viento a 250 hPa y ruta, con escala idéntica para ambas horas."""

import json
from pathlib import Path

import cartopy.crs as ccrs
import cartopy.feature as cfeature
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from netCDF4 import Dataset


folder = Path(__file__).parent
route = json.loads((folder.parent / "barcelona-madrid-2024-03-01" / "ruta-lebl-lemd.geojson").read_text(encoding="utf-8"))
with Dataset(folder / "viento-altura-europa.nc") as data:
    latitude = np.asarray(data["latitude"][:])
    longitude = np.asarray(data["longitude"][:])
    levels = np.asarray(data["pressure_level"][:])
    k = int(np.where(levels == 250)[0][0])
    speed = np.hypot(np.asarray(data["u"][:, k]), np.asarray(data["v"][:, k]))

figure, axes = plt.subplots(1, 2, figsize=(14, 5.4), subplot_kw={"projection": ccrs.PlateCarree()}, layout="constrained")
for hour, axis in enumerate(axes):
    axis.set_extent([-25, 45, 30, 72], crs=ccrs.PlateCarree())
    fill = axis.contourf(longitude, latitude, speed[hour], levels=np.arange(0, 101, 10), cmap="viridis", extend="max", transform=ccrs.PlateCarree())
    axis.contour(longitude, latitude, speed[hour], levels=[60], colors=["#f4e167"], linewidths=1.7, transform=ccrs.PlateCarree())
    axis.coastlines(resolution="110m", linewidth=0.6, color="#283343")
    axis.add_feature(cfeature.BORDERS, linewidth=0.35, edgecolor="#465366")
    for feature in route["features"]:
        coordinates = np.asarray(feature["geometry"]["coordinates"])
        axis.plot(coordinates[:, 0], coordinates[:, 1], color="#19222e", linewidth=3.2, transform=ccrs.PlateCarree(), zorder=8)
        axis.plot(coordinates[:, 0], coordinates[:, 1], color="white", linewidth=1.7, transform=ccrs.PlateCarree(), zorder=9)
    grid = axis.gridlines(draw_labels={"bottom": "x", "left": "y"}, linewidth=0.25, alpha=0.35)
    grid.xlabel_style = {"size": 8}
    grid.ylabel_style = {"size": 8}
    axis.set_title(f"2 noviembre 2023 · {12 + hour}:00 UTC · 250 hPa")

bar = figure.colorbar(fill, ax=axes, orientation="horizontal", pad=0.05, shrink=0.65)
bar.set_label("Velocidad del viento (m/s) · contorno amarillo: 60 m/s")
output = folder / "mapa-viento-250hpa.png"
figure.savefig(output, dpi=180, facecolor="white")
plt.close(figure)
print(f"{output.name}: {output.stat().st_size} bytes")
