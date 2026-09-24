"""Lectura de episodios ERA5 preparados. El servicio no descarga durante una consulta."""

from __future__ import annotations

import json
import math
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from netCDF4 import Dataset, num2date

from skybrief.constantes import (
    FECHAS_CONCURSO,
    FUENTE_ERA5,
    NIVELES_HPA,
    VARIABLES_NIVEL,
    VARIABLES_SUPERFICIE,
)
from skybrief.interpolacion import altura_geopotencial, deformacion, en_presion, interpolar, localizar

_UNIDADES = {
    "velocidad_viento": ("Velocidad del viento", "m/s", (0.0, 80.0), ()),
    "temperatura": ("Temperatura", "°C", (-80.0, 30.0), ()),
    "humedad": ("Humedad relativa", "%", (0.0, 100.0), ()),
    "geopotencial": ("Altura geopotencial", "gpm", None, ()),
    "agua_liquida": ("Agua líquida nubosa", "g/kg", (0.0, 0.2), ()),
    "msl": ("Presión al nivel del mar", "hPa", (960.0, 1040.0), ()),
    "temperatura_2m": ("Temperatura a 2 m", "°C", (-20.0, 40.0), ()),
    "nubosidad": ("Nubosidad total", "%", (0.0, 100.0), ()),
    "precipitacion": ("Precipitación de la hora", "mm", (0.0, 10.0), ()),
    "viento_10m": ("Viento a 10 m", "m/s", (0.0, 30.0), ()),
}

_NOTAS = {
    "precipitacion": "Acumulación de la hora que termina a la hora indicada, no un valor instantáneo.",
    "geopotencial": "Altura geopotencial del nivel, z/9,80665.",
    "velocidad_viento": "Módulo del viento horizontal. En altura no equivale a turbulencia.",
}


class EpisodioNoPreparado(Exception):
    def __init__(self, mensaje: str) -> None:
        self.mensaje = mensaje
        super().__init__(mensaje)


def _hora_utc(valor: datetime) -> datetime:
    if valor.tzinfo is None:
        return valor.replace(tzinfo=timezone.utc)
    return valor.astimezone(timezone.utc).replace(microsecond=0)


class Episodio:
    def __init__(self, fecha: str, manifiesto: dict, raiz: Path) -> None:
        self.fecha = fecha
        self.manifiesto = manifiesto
        self.raiz = raiz
        self._niveles: Dataset | None = None
        self._superficie: Dataset | None = None
        self._lat: np.ndarray | None = None
        self._lon: np.ndarray | None = None
        self._tiempos: list[datetime] = []
        self._niveles_hpa: list[float] = []
        self._cache_hora: dict[int, dict[str, np.ndarray]] = {}
        self._candado = threading.Lock()
        self._inspeccionado = False

    @property
    def uso(self) -> str:
        if self.manifiesto.get("completo") and self.preparado:
            return "concurso"
        if self.preparado:
            return "piloto"
        return "no_preparado"

    def _ruta(self, clave: str) -> Path | None:
        local = self.raiz / "datos" / "episodios" / self.fecha / f"{clave}.nc"
        if local.exists():
            return local
        info = (self.manifiesto.get("archivos") or {}).get(clave) or {}
        if info.get("ruta"):
            ruta = Path(info["ruta"])
            if not ruta.is_absolute():
                ruta = self.raiz / ruta
            return ruta if ruta.exists() else None
        return None

    def asegurar(self) -> None:
        if self._inspeccionado:
            return
        with self._candado:
            if self._inspeccionado:
                return
            ruta_niveles = self._ruta("niveles")
            ruta_superficie = self._ruta("superficie")
            if ruta_niveles is None and ruta_superficie is None:
                self._inspeccionado = True
                return
            if ruta_niveles is not None:
                self._niveles = Dataset(ruta_niveles)
                self._lat = np.array(self._niveles.variables["latitude"][:], dtype=np.float64)
                self._lon = np.array(self._niveles.variables["longitude"][:], dtype=np.float64)
                self._tiempos = _tiempos(self._niveles)
                if "pressure_level" in self._niveles.variables:
                    self._niveles_hpa = [float(v) for v in self._niveles.variables["pressure_level"][:]]
                elif "level" in self._niveles.variables:
                    self._niveles_hpa = [float(v) for v in self._niveles.variables["level"][:]]
            if ruta_superficie is not None:
                self._superficie = Dataset(ruta_superficie)
                if self._lat is None:
                    self._lat = np.array(self._superficie.variables["latitude"][:], dtype=np.float64)
                    self._lon = np.array(self._superficie.variables["longitude"][:], dtype=np.float64)
                    self._tiempos = _tiempos(self._superficie)
            self._inspeccionado = True

    @property
    def preparado(self) -> bool:
        self.asegurar()
        return bool(self._tiempos)

    def resumen_motivo(self) -> str:
        if not self.manifiesto and not self.preparado:
            return "Este episodio todavía no está en el paquete local."
        if self.manifiesto.get("completo"):
            return "Jornada preparada para la demostración, sin descarga."
        if self.preparado:
            horas = len(self._tiempos)
            ausentes = ", ".join(self.variables_ausentes()) or "ninguna"
            return f"Muestra de trabajo: {horas} horas en el archivo. Variables de superficie ausentes: {ausentes}."
        return self.manifiesto.get("motivo") or "Este episodio todavía no está en el paquete local."

    def variables_ausentes(self) -> list[str]:
        self.asegurar()
        presentes = set()
        if self._niveles is not None:
            presentes.update(self._niveles.variables.keys())
        if self._superficie is not None:
            presentes.update(self._superficie.variables.keys())
        pedidas = list(VARIABLES_NIVEL) + list(VARIABLES_SUPERFICIE)
        return [nombre for nombre in pedidas if nombre not in presentes]

    def horas(self) -> list[datetime]:
        self.asegurar()
        return list(self._tiempos)

    def indice_hora(self, momento: datetime) -> int | None:
        self.asegurar()
        if not self._tiempos:
            return None
        objetivo = _hora_utc(momento).replace(minute=0, second=0, microsecond=0)
        for indice, hora in enumerate(self._tiempos):
            if hora.replace(minute=0, second=0, microsecond=0) == objetivo:
                return indice
        return None

    def cubre_hasta(self) -> datetime | None:
        self.asegurar()
        if not self._tiempos:
            return None
        ultima = max(self._tiempos)
        return ultima + timedelta(hours=1)

    def cobertura(self) -> tuple[float, float, float, float] | None:
        self.asegurar()
        if self._lat is None or self._lon is None:
            return None
        return float(self._lat.min()), float(self._lat.max()), float(self._lon.min()), float(self._lon.max())

    def _hora_cache(self, indice: int) -> dict[str, np.ndarray]:
        self.asegurar()
        with self._candado:
            if indice in self._cache_hora:
                return self._cache_hora[indice]
            campos: dict[str, np.ndarray] = {}
            if self._niveles is not None:
                for nombre in VARIABLES_NIVEL:
                    if nombre in self._niveles.variables:
                        campos[nombre] = _leer(self._niveles.variables[nombre], indice)
                if "u" in campos and "v" in campos:
                    niveles = []
                    for k in range(campos["u"].shape[0]):
                        niveles.append(deformacion(campos["u"][k], campos["v"][k], self._lat, self._lon))
                    campos["deformacion"] = np.stack(niveles)
            if self._superficie is not None:
                for nombre in VARIABLES_SUPERFICIE:
                    if nombre in self._superficie.variables:
                        campos[nombre] = _leer(self._superficie.variables[nombre], indice)
            self._cache_hora[indice] = campos
            return campos

    def malla(self, momento: datetime, variable: str, nivel_hpa: float | None) -> dict:
        self.asegurar()
        if not self.preparado or self._lat is None or self._lon is None:
            raise EpisodioNoPreparado(self.resumen_motivo())
        indice = self.indice_hora(momento)
        titulo, unidad, escala, _ = _UNIDADES[variable]
        base = {
            "fecha": self.fecha,
            "hora": None if indice is None else self._tiempos[indice],
            "variable": variable,
            "titulo": titulo,
            "unidad": unidad,
            "nivel": "superficie" if nivel_hpa is None else f"{nivel_hpa:g} hPa",
            "fuente": FUENTE_ERA5,
            "estado": "sin_dato",
            "nota": _NOTAS.get(variable),
            "filas": int(self._lat.size),
            "columnas": int(self._lon.size),
            "latitud_norte": float(self._lat[0]),
            "latitud_paso": float(self._lat[1] - self._lat[0]) if self._lat.size > 1 else 0,
            "longitud_oeste": float(self._lon[0]),
            "longitud_paso": float(self._lon[1] - self._lon[0]) if self._lon.size > 1 else 0,
        }
        if indice is None:
            base["nota"] = "Esa hora no está en el episodio preparado."
            return base
        campos = self._hora_cache(indice)
        try:
            valores, componente_u, componente_v = self._variable(campos, variable, nivel_hpa)
        except KeyError:
            base["nota"] = "Esa variable no está en el archivo de este episodio."
            return base
        if valores is None:
            base["nota"] = "Ese nivel no está en el archivo."
            return base
        finitos = valores[np.isfinite(valores)]
        if finitos.size == 0:
            base["nota"] = "El campo no tiene valores finitos a esa hora."
            return base
        base.update({
            "estado": "disponible",
            "minimo": float(finitos.min()),
            "maximo": float(finitos.max()),
            "escala_min": None if escala is None else escala[0],
            "escala_max": None if escala is None else escala[1],
            "contornos": _contornos(variable, nivel_hpa, float(finitos.min()), float(finitos.max())),
            "valores": valores,
            "componente_u": componente_u,
            "componente_v": componente_v,
        })
        if variable == "geopotencial" and nivel_hpa is not None:
            paso = 40 if nivel_hpa >= 500 else 80
            base["escala_min"] = math.floor(float(finitos.min()) / paso) * paso
            base["escala_max"] = math.ceil(float(finitos.max()) / paso) * paso
        return base

    def _variable(self, campos: dict[str, np.ndarray], variable: str, nivel_hpa: float | None):
        if variable in ("viento_10m", "msl", "temperatura_2m", "nubosidad", "precipitacion"):
            return self._superficie_variable(campos, variable)
        nivel = self._indice_nivel(nivel_hpa)
        if nivel is None:
            return None, None, None
        if variable == "velocidad_viento":
            u, v = campos["u"][nivel], campos["v"][nivel]
            return np.hypot(u, v), u, v
        if variable == "temperatura":
            return campos["t"][nivel] - 273.15, None, None
        if variable == "humedad":
            return campos["r"][nivel], None, None
        if variable == "geopotencial":
            return campos["z"][nivel] / 9.80665, None, None
        if variable == "agua_liquida":
            return np.maximum(campos["clwc"][nivel], 0) * 1000, None, None
        raise KeyError(variable)

    def _superficie_variable(self, campos: dict[str, np.ndarray], variable: str):
        if variable == "viento_10m":
            u, v = campos["u10"], campos["v10"]
            return np.hypot(u, v), u, v
        if variable == "msl":
            return campos["msl"] / 100, None, None
        if variable == "temperatura_2m":
            return campos["t2m"] - 273.15, None, None
        if variable == "nubosidad":
            datos = campos["tcc"]
            return datos * 100 if float(np.nanmax(datos)) <= 1.5 else datos, None, None
        if variable == "precipitacion":
            datos = campos["tp"]
            return datos * 1000 if float(np.nanmax(datos)) < 5 else datos, None, None
        raise KeyError(variable)

    def _indice_nivel(self, nivel_hpa: float | None) -> int | None:
        if nivel_hpa is None:
            return None
        for indice, nivel in enumerate(self._niveles_hpa):
            if abs(nivel - nivel_hpa) < 0.1:
                return indice
        return None

    def columna(self, momento: datetime, latitud: float, longitud: float, incluir_superficie: bool = False) -> list[dict[str, float | None]] | None:
        self.asegurar()
        indice = self.indice_hora(momento)
        if indice is None or self._lat is None or self._lon is None:
            return None
        posicion = localizar(self._lat, self._lon, latitud, longitud)
        if posicion is None:
            return None
        campos = self._hora_cache(indice)
        if "sp" not in campos:
            return None
        presion_vecinos = [
            float(campos["sp"][fila, columna])
            for fila in posicion[:2]
            for columna in posicion[2:4]
        ]
        if any(not math.isfinite(valor) for valor in presion_vecinos):
            return None
        minimo_hpa = min(presion_vecinos) / 100
        registros = []
        for k, nivel in enumerate(self._niveles_hpa):
            if nivel >= minimo_hpa:
                continue
            registro = {"p": float(nivel)}
            try:
                for nombre in VARIABLES_NIVEL:
                    registro[nombre] = interpolar(campos[nombre][k], posicion)
                registro["deformacion"] = interpolar(campos["deformacion"][k], posicion)
            except KeyError:
                return None
            registro["altura_m"] = altura_geopotencial(registro["z"])
            registros.append(registro)
        registros.sort(key=lambda item: item["altura_m"])
        if incluir_superficie and registros and "u10" in campos and "v10" in campos and "t2m" in campos:
            sp_hpa = interpolar(campos["sp"], posicion) / 100
            bajo_nivel = registros[0]
            if math.isfinite(sp_hpa) and sp_hpa > bajo_nivel["p"]:
                u10 = interpolar(campos["u10"], posicion)
                v10 = interpolar(campos["v10"], posicion)
                t2m = interpolar(campos["t2m"], posicion)
                T_avg = (t2m + bajo_nivel["t"]) / 2.0
                h_sfc = bajo_nivel["altura_m"] - (287.05 * T_avg / 9.80665) * math.log(sp_hpa / bajo_nivel["p"])
                sfc_record = {
                    "p": sp_hpa,
                    "u": u10,
                    "v": v10,
                    "t": t2m,
                    "r": None,
                    "clwc": None,
                    "z": h_sfc * 9.80665,
                    "altura_m": h_sfc,
                    "deformacion": None,
                }
                registros.insert(0, sfc_record)
        return registros

    def muestra_en(self, momento: datetime, latitud: float, longitud: float, presion_hpa: float, incluir_superficie: bool = False) -> dict[str, float | None] | None:
        col = self.columna(momento, latitud, longitud, incluir_superficie=incluir_superficie)
        if not col:
            return None
        p_eval = presion_hpa
        if incluir_superficie and col[0]["r"] is None:
            p_max = max(r["p"] for r in col)
            if p_eval > p_max:
                p_eval = p_max
        resultado = en_presion(col, p_eval)
        if resultado is not None:
            resultado["presion_solicitada_hpa"] = presion_hpa
            resultado["presion_recortada_superficie"] = p_eval != presion_hpa
        return resultado

    def viento_superficie(self, momento: datetime, latitud: float, longitud: float) -> tuple[float, float] | None:
        self.asegurar()
        indice = self.indice_hora(momento)
        if indice is None or self._lat is None or self._lon is None:
            return None
        posicion = localizar(self._lat, self._lon, latitud, longitud)
        if posicion is None:
            return None
        campos = self._hora_cache(indice)
        if "u10" not in campos or "v10" not in campos:
            return None
        return interpolar(campos["u10"], posicion), interpolar(campos["v10"], posicion)

    def cerrar(self) -> None:
        if self._niveles is not None:
            self._niveles.close()
        if self._superficie is not None:
            self._superficie.close()


def _tiempos(dataset: Dataset) -> list[datetime]:
    for nombre in ("valid_time", "time"):
        if nombre in dataset.variables:
            variable = dataset.variables[nombre]
            convertidos = num2date(variable[:], units=variable.units, calendar=getattr(variable, "calendar", "standard"))
            horas = []
            for valor in np.atleast_1d(convertidos):
                horas.append(datetime(valor.year, valor.month, valor.day, valor.hour, valor.minute, tzinfo=timezone.utc))
            return horas
    return []


def _leer(variable, indice_tiempo: int) -> np.ndarray:
    selector = []
    for dimension in variable.dimensions:
        if dimension in ("valid_time", "time"):
            selector.append(indice_tiempo)
        elif dimension in ("latitude", "longitude", "pressure_level", "level"):
            selector.append(slice(None))
        else:
            selector.append(0)
    datos = np.array(variable[tuple(selector)], dtype=np.float64)
    if np.ma.isMaskedArray(datos):
        datos = datos.filled(np.nan)
    return datos


def _contornos(variable: str, nivel_hpa: float | None, minimo: float, maximo: float) -> list[float]:
    if variable == "msl":
        return list(range(960, 1044, 4))
    if variable in ("velocidad_viento", "viento_10m"):
        if nivel_hpa is not None and nivel_hpa <= 350:
            return [30, 40, 50, 60, 70]
        return [5, 10, 15, 20, 25]
    if variable in ("temperatura", "temperatura_2m"):
        inicio = math.floor(minimo / 5) * 5
        fin = math.ceil(maximo / 5) * 5
        return list(range(int(inicio), int(fin) + 1, 5))
    if variable == "geopotencial":
        paso = 40 if nivel_hpa is not None and nivel_hpa >= 500 else 80
        inicio = math.floor(minimo / paso) * paso
        fin = math.ceil(maximo / paso) * paso
        return list(range(int(inicio), int(fin) + 1, paso))
    if variable == "precipitacion":
        return [0.5, 1, 2, 5, 10]
    return []


class Almacen:
    def __init__(self, raiz_repositorio: Path) -> None:
        self.raiz = raiz_repositorio
        self.datos = raiz_repositorio / "datos"
        self._episodios = {fecha: self._abrir(fecha) for fecha in FECHAS_CONCURSO}

    def _abrir(self, fecha: str) -> Episodio:
        ruta = self.datos / "episodios" / fecha / "manifiesto.json"
        manifiesto = json.loads(ruta.read_text(encoding="utf-8")) if ruta.exists() else {}
        return Episodio(fecha, manifiesto, self.raiz)

    def episodio(self, fecha: str) -> Episodio:
        if fecha not in self._episodios:
            raise KeyError(fecha)
        return self._episodios[fecha]

    def requerir(self, fecha: str) -> Episodio:
        episodio = self.episodio(fecha)
        if not episodio.preparado:
            raise EpisodioNoPreparado(episodio.resumen_motivo())
        return episodio
