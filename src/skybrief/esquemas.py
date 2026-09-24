"""Contratos de la API. La hora va en UTC y cada valor conserva unidad, fuente y estado."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

EstadoDato = Literal["disponible", "sin_dato", "no_evaluable"]
EstadoIndicador = Literal[
    "sin_senal", "bajo", "medio", "alto", "sin_dato", "no_evaluable", "no_aplica",
]
EstadoPista = Literal["seleccionada", "empate", "calma", "variable", "sin_dato"]
FaseVuelo = Literal["ascenso", "crucero", "descenso"]
UsoEpisodio = Literal["concurso", "piloto", "no_preparado"]


class Valor(BaseModel):
    estado: EstadoDato
    numero: float | None = None
    unidad: str | None = None
    fuente: str | None = None
    nivel: str | None = None
    hora: datetime | None = None
    nota: str | None = None


class AeropuertoBreve(BaseModel):
    oaci: str
    nombre: str
    ciudad: str | None = None
    pais: str
    latitud: float
    longitud: float
    elevacion_ft: float
    elevacion_m: float


class Cabecera(BaseModel):
    identificador: str
    orientacion_verdadera_grados: float


class Pista(BaseModel):
    identificador: str
    cabeceras: list[Cabecera]


class Aeropuerto(AeropuertoBreve):
    pistas: list[Pista]


class CatalogoRespuesta(BaseModel):
    estado: Literal["publicado", "candidatos"]
    total: int
    motivo: str
    aeropuertos: list[AeropuertoBreve] = Field(default_factory=list)


class EpisodioResumen(BaseModel):
    fecha: str
    estado: UsoEpisodio
    horas_utc: list[datetime] = Field(default_factory=list)
    variables_ausentes: list[str] = Field(default_factory=list)
    motivo: str


class Salud(BaseModel):
    servicio: str
    version: str
    catalogo: CatalogoRespuesta
    episodios: list[EpisodioResumen]


class ComponenteCabecera(BaseModel):
    identificador: str
    orientacion_verdadera_grados: float
    viento_de_cara_kt: float
    viento_cruzado_kt: float
    lado_cruzado: Literal["derecha", "izquierda", "ninguno"]
    racha_de_cara_kt: float | None = None
    racha_cruzado_kt: float | None = None


class SeleccionPista(BaseModel):
    estado: EstadoPista
    titulo: str
    motivo: str
    fuente: str
    hora: datetime | None = None
    direccion_grados: float | None = None
    direccion_texto: str
    velocidad_kt: float | None = None
    racha_kt: float | None = None
    cabeceras: list[ComponenteCabecera] = Field(default_factory=list)
    destacadas: list[str] = Field(default_factory=list)


class GrupoParte(BaseModel):
    codigo: str
    titulo: str
    lectura: str


class ParteInterpretado(BaseModel):
    tipo: Literal["METAR", "TAF"]
    estado: Literal["vigente", "caducado", "ausente", "sin_dato"]
    sintesis: str
    grupos: list[GrupoParte] = Field(default_factory=list)
    original: str | None = None
    observado_en: datetime | None = None
    emitido_en: datetime | None = None
    valido_desde: datetime | None = None
    valido_hasta: datetime | None = None
    cambios: list[str] = Field(default_factory=list)


class FichaActual(BaseModel):
    aeropuerto: Aeropuerto
    consultado_en: datetime | None
    origen_consulta: Literal["red", "cache", "sin_datos"]
    aviso: str | None = None
    metar: ParteInterpretado
    taf: ParteInterpretado
    pista: SeleccionPista
    alcance_pista: str


class CampoMalla(BaseModel):
    fecha: str
    hora: datetime | None = None
    variable: str
    titulo: str
    unidad: str | None = None
    nivel: str
    fuente: str
    estado: EstadoDato
    nota: str | None = None
    filas: int = 0
    columnas: int = 0
    latitud_norte: float | None = None
    latitud_paso: float | None = None
    longitud_oeste: float | None = None
    longitud_paso: float | None = None
    minimo: float | None = None
    maximo: float | None = None
    escala_min: float | None = None
    escala_max: float | None = None
    contornos: list[float] = Field(default_factory=list)
    valores_b64: str | None = None
    componente_u_b64: str | None = None
    componente_v_b64: str | None = None


class ProductoCapa(BaseModel):
    id: str
    familia: str
    titulo: str
    lectura: str
    base: str
    nivel_hpa: int | None = None
    contornos: list[str] = Field(default_factory=list)
    vectores: bool = False
    advertencia: str | None = None


class Productos(BaseModel):
    niveles_hpa: list[int]
    accesos_directos_hpa: list[int]
    presets: list[ProductoCapa]
    variables_explorador: list[str]


class IndicadorMuestra(BaseModel):
    estado: EstadoIndicador
    valor: float | None = None
    unidad: str | None = None
    variables: dict[str, float | None] = Field(default_factory=dict)
    motivo: str | None = None


class MuestraRuta(BaseModel):
    distancia_km: float
    latitud: float
    longitud: float
    instante: datetime
    hora_campo: datetime
    fase: FaseVuelo
    altitud_presion_ft: float
    altura_m: float | None = None
    presion_hpa: float | None = None
    presion_evaluada_hpa: float | None = None
    presion_recortada_superficie: bool = False
    temperatura_c: float | None = None
    viento_mps: float | None = None
    direccion_grados: float | None = None
    ellrod1: IndicadorMuestra
    cizalladura: IndicadorMuestra
    engelamiento: IndicadorMuestra


class TramoIndicador(BaseModel):
    indicador: Literal["ellrod1", "cizalladura", "engelamiento"]
    fase: FaseVuelo
    estado: EstadoIndicador
    desde_km: float
    hasta_km: float
    maximo: float | None = None
    unidad: str | None = None


class RutaRespuesta(BaseModel):
    episodio: str
    uso_episodio: UsoEpisodio
    origen: AeropuertoBreve
    destino: AeropuertoBreve
    distancia_km: float
    velocidad_kmh: float
    duracion_minutos: float
    salida: datetime
    llegada: datetime
    primera_salida: datetime
    ultima_salida: datetime
    fl: int
    altitud_maxima_ft: float
    hay_crucero: bool
    perfil_limitado: bool
    nota_perfil: str | None = None
    lecturas: list[str]
    muestras: list[MuestraRuta]
    tramos: list[TramoIndicador]
    pista_origen: SeleccionPista
    pista_destino: SeleccionPista
    metodo: dict[str, dict[str, str]]


class SolicitudRuta(BaseModel):
    episodio: str
    origen: str
    destino: str
    salida: datetime
    fl: int = 300


class DetalleTecnico(BaseModel):
    texto: str
    metodo: dict[str, dict[str, str]]
    episodios: list[EpisodioResumen]
    atribucion: list[str]
