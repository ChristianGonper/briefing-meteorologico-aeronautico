"""Perfil de altitud de presión a 1800 ft/min, con crucero o perfil triangular."""

from __future__ import annotations

from dataclasses import dataclass

from skybrief.constantes import ASCENSO_FT_MIN, VELOCIDAD_KMH


@dataclass(frozen=True)
class Perfil:
    duracion_min: float
    altitud_maxima_ft: float
    hay_crucero: bool
    perfil_limitado: bool
    nota: str | None
    _ascenso_min: float
    _descenso_min: float
    _origen_ft: float
    _destino_ft: float
    _crucero_ft: float

    def altitud_ft(self, minuto: float) -> float:
        t = min(max(minuto, 0.0), self.duracion_min)
        if self.perfil_limitado:
            sentido = 1 if self._destino_ft >= self._origen_ft else -1
            return self._origen_ft + sentido * ASCENSO_FT_MIN * t
        if self.hay_crucero:
            if t <= self._ascenso_min:
                return self._origen_ft + ASCENSO_FT_MIN * t
            if t >= self.duracion_min - self._descenso_min:
                return self._destino_ft + ASCENSO_FT_MIN * (self.duracion_min - t)
            return self._crucero_ft
        if t <= self._ascenso_min:
            return self._origen_ft + ASCENSO_FT_MIN * t
        return self._destino_ft + ASCENSO_FT_MIN * (self.duracion_min - t)

    def fase(self, minuto: float) -> str:
        t = min(max(minuto, 0.0), self.duracion_min)
        if self.perfil_limitado:
            return "ascenso" if self._destino_ft >= self._origen_ft else "descenso"
        if self._ascenso_min > 0 and t <= self._ascenso_min:
            return "ascenso"
        if self._descenso_min > 0 and t >= self.duracion_min - self._descenso_min:
            return "descenso"
        if self.hay_crucero:
            return "crucero"
        return "descenso"


def construir_perfil(distancia_km: float, origen_ft: float, destino_ft: float, crucero_ft: float) -> Perfil:
    duracion_min = distancia_km / VELOCIDAD_KMH * 60
    diferencia = abs(destino_ft - origen_ft)
    if duracion_min <= 0:
        return Perfil(0, origen_ft, False, False, None, 0, 0, origen_ft, destino_ft, crucero_ft)

    if duracion_min * ASCENSO_FT_MIN + 1e-6 < diferencia:
        sentido = "ascender" if destino_ft > origen_ft else "descender"
        return Perfil(
            duracion_min,
            max(origen_ft, origen_ft + (destino_ft - origen_ft) / abs(destino_ft - origen_ft) * ASCENSO_FT_MIN * duracion_min),
            False,
            True,
            (
                f"A 1800 ft/min no da tiempo a {sentido} desde {origen_ft:.0f} ft "
                f"hasta {destino_ft:.0f} ft. El perfil sigue esa velocidad vertical y no finge la elevación de llegada."
            ),
            duracion_min if destino_ft >= origen_ft else 0,
            duracion_min if destino_ft < origen_ft else 0,
            origen_ft,
            destino_ft,
            crucero_ft,
        )

    ascenso = max(0.0, (crucero_ft - origen_ft) / ASCENSO_FT_MIN)
    descenso = max(0.0, (crucero_ft - destino_ft) / ASCENSO_FT_MIN)
    if ascenso + descenso <= duracion_min + 1e-9 and crucero_ft >= origen_ft and crucero_ft >= destino_ft:
        return Perfil(
            duracion_min, crucero_ft, ascenso + descenso < duracion_min - 1e-6,
            False, None, ascenso, descenso, origen_ft, destino_ft, crucero_ft,
        )

    # El crucero no cabe: el ascenso y el descenso se encuentran en un pico.
    minuto_pico = (destino_ft - origen_ft + ASCENSO_FT_MIN * duracion_min) / (2 * ASCENSO_FT_MIN)
    minuto_pico = min(max(minuto_pico, 0.0), duracion_min)
    pico = origen_ft + ASCENSO_FT_MIN * minuto_pico
    return Perfil(
        duracion_min, pico, False, False,
        "La duración no permite alcanzar el crucero pedido. El perfil es triangular y no añade un tramo de crucero.",
        minuto_pico, duracion_min - minuto_pico, origen_ft, destino_ft, crucero_ft,
    )


def presion_isa_hpa(altitud_presion_ft: float) -> float | None:
    """Presión de la atmósfera estándar en la troposfera, hasta FL360 incluido."""
    altura_m = altitud_presion_ft * 0.3048
    if altura_m < -100 or altura_m > 11_000:
        return None
    return 1013.25 * (1 - 0.0065 * altura_m / 288.15) ** 5.2558797
