"""La capa superficial no inventa variables de niveles de presión."""

from datetime import datetime, timezone

from skybrief.episodios import Almacen
from skybrief.indicadores import evaluar

from test_nucleo import _escribir_episodio


def test_capa_superficial_conserva_ausencias_y_presion_evaluada(tmp_path):
    _escribir_episodio(tmp_path)
    episodio = Almacen(tmp_path).requerir("2024-03-01")
    instante = datetime(2024, 3, 1, 12, tzinfo=timezone.utc)
    columna = episodio.columna(instante, 40.2, -3.2, incluir_superficie=True)
    superficie = max(columna, key=lambda registro: registro["p"])
    assert superficie["r"] is None
    assert superficie["clwc"] is None
    assert superficie["deformacion"] is None

    muestra = episodio.muestra_en(instante, 40.2, -3.2, superficie["p"] + 20, incluir_superficie=True)
    assert muestra["presion_hpa"] == superficie["p"]
    assert muestra["presion_recortada_superficie"] is True
    assert muestra["presion_solicitada_hpa"] == superficie["p"] + 20
    indicadores = evaluar(muestra, "ascenso")
    assert indicadores["engelamiento"].estado == "sin_dato"
    assert indicadores["cizalladura"].estado != "sin_dato"

    nivel = episodio.muestra_en(instante, 40.2, -3.2, 500, incluir_superficie=True)
    assert nivel["presion_recortada_superficie"] is False
    assert nivel["humedad_pct"] is not None
    assert evaluar(nivel, "crucero")["engelamiento"].estado != "sin_dato"
