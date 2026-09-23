"""Constantes fijadas por la especificación y el método de indicadores."""

from __future__ import annotations

FECHAS_CONCURSO = ("2023-11-02", "2024-03-01")

# Área de los candidatos OurAirports. La descarga ERA5 es más amplia para que
# la geodésica y sus celdas vecinas quepan en los dos episodios.
CANDIDATOS_LATITUD = (30.0, 72.0)
CANDIDATOS_LONGITUD = (-25.0, 45.0)
# Norte, oeste, sur, este. Margen respecto al recuadro de candidatos.
AREA_DESCARGA = (75.0, -30.0, 27.0, 48.0)

NIVELES_HPA = (
    1000, 975, 950, 925, 900, 875, 850, 825, 800, 775, 750,
    700, 650, 600, 550, 500, 450, 400, 350, 300, 250, 225, 200,
)
NIVELES_ACCESO_DIRECTO = (850, 700, 500, 350, 300, 250, 200)

VARIABLES_NIVEL = ("u", "v", "z", "t", "r", "clwc")
VARIABLES_SUPERFICIE = ("u10", "v10", "sp", "msl", "t2m", "tcc", "tp")

# Radio usado sólo para los gradientes horizontales del método documentado.
RADIO_DEFORMACION_M = 6_371_008.8
GRAVEDAD = 9.80665

VELOCIDAD_KMH = 700.0
MUESTRA_MAX_KM = 5.0
ASCENSO_FT_MIN = 1800.0
FL_INICIAL = 300
FL_MIN = 200
FL_MAX = 360

# Cortes internos del método. No se ajustan por ruta.
ELLROD_BAJO = 1e-7
ELLROD_MEDIO = 3e-7
ELLROD_ALTO = 5e-7
CIZALLADURA_BAJO = 2.0
CIZALLADURA_MEDIO = 4.0
CIZALLADURA_ALTO = 6.0
ENGELAMIENTO_BAJO = 0.20
ENGELAMIENTO_MEDIO = 0.45
ENGELAMIENTO_ALTO = 0.70

KT_POR_MS = 1.9438444924406048
EMPATE_PISTA_KT = 2.0
CALMA_KT = 2.0

FUENTE_ERA5 = "Copernicus ERA5"
FUENTE_OURAIRPORTS = "OurAirports"
FUENTE_AWC = "Aviation Weather Center Data API"

METODO = {
    "ellrod1": {
        "nombre": "Ellrod1",
        "expresion": "Ellrod1 = D × S",
        "deformacion": "D = √[(∂u/∂x − ∂v/∂y)² + (∂v/∂x + ∂u/∂y)²]",
        "cizalladura": "S = √[(u₂−u₁)² + (v₂−v₁)²] / |H₂−H₁|",
        "unidad": "s⁻²",
        "ambito": "Presión de la muestra igual o inferior a 500 hPa.",
        "cortes": "Sin señal < 1×10⁻⁷; bajo hasta 3×10⁻⁷; medio hasta 5×10⁻⁷; alto desde 5×10⁻⁷ s⁻².",
        "limite": "Describe la intensidad del índice en ERA5. No es EDR, un PIREP ni turbulencia del chorro.",
    },
    "cizalladura": {
        "nombre": "Gradiente vectorial vertical de viento",
        "expresion": "1000 × S, con la misma S de Ellrod1",
        "unidad": "m/s/km",
        "ambito": "Sólo ascenso y descenso, y altura geopotencial igual o inferior a 5000 m.",
        "cortes": "Sin señal < 2; bajo hasta 4; medio hasta 6; alto desde 6 m/s/km.",
        "limite": "No diagnostica microrráfagas ni cizalladura de pista. La malla es más gruesa que la escala de OACI.",
    },
    "engelamiento": {
        "nombre": "Potencial de engelamiento",
        "expresion": "I = mT × (0,2·mRH + 0,8·mL) × mS",
        "unidad": "1",
        "ambito": "Cualquier fase, con temperatura, humedad relativa y agua líquida nubosa.",
        "cortes": "Sin señal < 0,20; bajo hasta 0,45; medio hasta 0,70; alto desde 0,70.",
        "limite": "Si hay agua líquida modelada con humedad inferior al 50 % entre −25 y 0 °C, el tramo queda no evaluable.",
    },
}
