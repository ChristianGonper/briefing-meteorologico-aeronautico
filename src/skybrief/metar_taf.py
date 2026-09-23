"""Lectura de METAR y TAF a partir del texto original. No se inventan grupos ausentes."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone

from skybrief.esquemas import GrupoParte, ParteInterpretado

_FENOMENO = {
    "DZ": "llovizna", "RA": "lluvia", "SN": "nieve", "SG": "nieve granulada",
    "IC": "cristales de hielo", "PL": "hielo granulado", "GR": "granizo",
    "GS": "granizo menudo", "UP": "precipitación de tipo desconocido",
    "BR": "neblina", "FG": "niebla", "FU": "humo", "VA": "ceniza volcánica",
    "DU": "polvo", "SA": "arena", "HZ": "calima", "PO": "remolinos de polvo",
    "SQ": "turbonada", "FC": "nube embudo o tromba", "SS": "tempestad de arena",
    "DS": "tempestad de polvo",
}
_DESCRIPTOR = {
    "MI": "baja", "BC": "en bancos", "PR": "parcial", "DR": "arrastrada",
    "BL": "en ventisca", "SH": "en chubascos", "TS": "con tormenta", "FZ": "engelante",
}
_NUBES = {
    "FEW": "escasas, 1–2 octas", "SCT": "dispersas, 3–4 octas",
    "BKN": "fragmentadas, 5–7 octas", "OVC": "cubierto, 8 octas",
    "VV": "visibilidad vertical", "NSC": "sin nubes significativas",
    "NCD": "sin nubes detectadas", "SKC": "cielo despejado",
}
_TIEMPO = re.compile(
    r"^(RE)?(VC|\+|-)?"
    r"((?:MI|BC|PR|DR|BL|SH|TS|FZ)*)"
    r"((?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS)+)$"
)
_VIENTO = re.compile(r"^(VRB|\d{3})(\d{2,3})(G(\d{2,3}))?(KT|MPS)$")
_SEPARADOR = re.compile(r"(PROB30 TEMPO|PROB40 TEMPO|PROB30|PROB40|TEMPO|BECMG|FM\d{6}|FM\d{4}|NOSIG)")
_CABECERA_TAF = re.compile(
    r"^(?:TAF\s+)?(?:AMD\s+|COR\s+)?([A-Z]{4})\s+(\d{6})Z\s+(\d{2})(\d{2})/(\d{2})(\d{2})(?:\s+CNL)?",
)
_TX = re.compile(r"T(X|N)(M?\d{2})/(\d{2})(\d{2})Z")


def _anclar(dia: int, hora: int, minuto: int, referencia: datetime) -> datetime:
    referencia = referencia.astimezone(timezone.utc)
    candidatos = []
    for desplazamiento in (-1, 0, 1):
        mes = referencia.month + desplazamiento
        anio = referencia.year
        while mes < 1:
            mes += 12
            anio -= 1
        while mes > 12:
            mes -= 12
            anio += 1
        try:
            candidatos.append(datetime(anio, mes, dia, hora, minuto, tzinfo=timezone.utc))
        except ValueError:
            continue
    return min(candidatos, key=lambda momento: abs(momento - referencia))


def _momento_taf(dia: int, hora: int, referencia: datetime) -> datetime:
    if hora == 24:
        return _anclar(dia, 0, 0, referencia) + timedelta(days=1)
    return _anclar(dia, hora, 0, referencia)


def _entero_firmado(texto: str) -> int:
    return -int(texto[1:]) if texto.startswith("M") else int(texto)


def _leer_viento(token: str) -> tuple[GrupoParte, dict] | None:
    coincidencia = _VIENTO.match(token)
    if not coincidencia:
        return None
    direccion, velocidad, _, racha, unidad = coincidencia.groups()
    variable = direccion == "VRB"
    factor = 1.9438444924406048 if unidad == "MPS" else 1
    velocidad_kt = int(velocidad) * factor
    racha_kt = None if racha is None else int(racha) * factor
    if variable:
        frase = f"Dirección variable a {int(velocidad)} {unidad.lower()}."
    elif int(velocidad) == 0:
        frase = "Viento en calma."
    else:
        frase = f"Viento de {int(direccion):03d}° a {int(velocidad)} {unidad.lower()}."
        if racha is not None:
            frase = frase[:-1] + f", con rachas de {int(racha)} {unidad.lower()}."
    return GrupoParte(codigo=token, titulo="Viento", lectura=frase), {
        "variable": variable,
        "direccion": None if variable else float(direccion),
        "velocidad_kt": velocidad_kt,
        "racha_kt": racha_kt,
        "texto": frase,
    }


def _leer_visibilidad(token: str) -> GrupoParte | None:
    if re.fullmatch(r"\d{4}", token):
        metros = int(token)
        lectura = "Visibilidad de 10 km o más." if metros == 9999 else f"Visibilidad de {metros} m."
        return GrupoParte(codigo=token, titulo="Visibilidad", lectura=lectura)
    if token.endswith("SM") and re.fullmatch(r"(P)?(\d+|\d/\d|\d+/\d+)?SM", token.replace(" ", "")):
        return GrupoParte(codigo=token, titulo="Visibilidad", lectura=f"Visibilidad {token}.")
    return None


def _leer_rvr(token: str) -> GrupoParte | None:
    if re.fullmatch(r"R\d{2}[LRC]?/[MP]?\d{4}(V\d{4})?[UDN]?", token):
        return GrupoParte(codigo=token, titulo="Alcance visual en pista", lectura=f"RVR {token}.")
    return None


def _leer_tiempo(token: str) -> GrupoParte | None:
    if token == "NSW":
        return GrupoParte(codigo=token, titulo="Tiempo", lectura="Sin tiempo significativo.")
    coincidencia = _TIEMPO.match(token)
    if not coincidencia or (not coincidencia.group(3) and not coincidencia.group(4)):
        return None
    reciente, intensidad, descriptores, fenomenos = coincidencia.groups()
    piezas = []
    if intensidad == "-":
        piezas.append("ligero")
    elif intensidad == "+":
        piezas.append("fuerte")
    elif intensidad == "VC":
        piezas.append("en las proximidades")
    for indice in range(0, len(descriptores or ""), 2):
        piezas.append(_DESCRIPTOR[descriptores[indice:indice + 2]])
    for indice in range(0, len(fenomenos or ""), 2):
        piezas.append(_FENOMENO[fenomenos[indice:indice + 2]])
    frase = "Tiempo reciente: " if reciente else "Tiempo presente: "
    return GrupoParte(codigo=token, titulo="Tiempo", lectura=frase + " ".join(piezas) + ".")


def _leer_nube(token: str) -> GrupoParte | None:
    coincidencia = re.fullmatch(r"(FEW|SCT|BKN|OVC|VV|NSC|NCD|SKC)(\d{3}|///)?(CB|TCU)?", token)
    if not coincidencia:
        return None
    capa, altura, tipo = coincidencia.groups()
    lectura = _NUBES[capa]
    if altura and altura != "///":
        lectura += f" a {int(altura) * 100} ft"
    elif altura == "///":
        lectura += " a una altura no indicada"
    if tipo == "CB":
        lectura += ", cumulonimbus"
    elif tipo == "TCU":
        lectura += ", cúmulos en torre"
    if capa in {"FEW", "SCT", "BKN", "OVC"}:
        lectura = f"Nubes {lectura}"
    return GrupoParte(codigo=token, titulo="Nubosidad", lectura=lectura + ".")


def _leer_temperatura(token: str) -> GrupoParte | None:
    coincidencia = re.fullmatch(r"(M?\d{2})/(M?\d{2})", token)
    if not coincidencia:
        return None
    temperatura = _entero_firmado(coincidencia.group(1))
    rocio = _entero_firmado(coincidencia.group(2))
    return GrupoParte(
        codigo=token, titulo="Temperaturas",
        lectura=f"Temperatura {temperatura} °C y punto de rocío {rocio} °C.",
    )


def _leer_presion(token: str) -> GrupoParte | None:
    if re.fullmatch(r"Q\d{4}", token):
        return GrupoParte(codigo=token, titulo="Presión", lectura=f"QNH {int(token[1:])} hPa.")
    if re.fullmatch(r"A\d{4}", token):
        pulgadas = int(token[1:]) / 100
        return GrupoParte(codigo=token, titulo="Presión", lectura=f"Reglaje {pulgadas:.2f} inHg.")
    return None


def _condiciones(texto: str) -> tuple[list[GrupoParte], dict]:
    grupos: list[GrupoParte] = []
    viento: dict = {}
    desconocidos: list[str] = []
    cavok = False
    for token in texto.split():
        if token in {"METAR", "SPECI", "TAF", "AMD", "COR", "AUTO", "RTD"} or re.fullmatch(r"[A-Z]{4}", token):
            continue
        if re.fullmatch(r"\d{6}Z", token) or re.fullmatch(r"\d{4}/\d{4}", token):
            continue
        if token == "CAVOK":
            cavok = True
            grupos.append(GrupoParte(
                codigo=token, titulo="CAVOK",
                lectura="Visibilidad de 10 km o más, sin nubes por debajo de 5 000 ft ni cumulonimbos, y sin tiempo significativo.",
            ))
            continue
        leido = (
            _leer_viento(token) or _leer_visibilidad(token) or _leer_rvr(token)
            or _leer_tiempo(token) or _leer_nube(token) or _leer_temperatura(token) or _leer_presion(token)
        )
        if isinstance(leido, tuple):
            grupos.append(leido[0])
            viento = leido[1]
        elif leido is not None:
            grupos.append(leido)
        elif token not in {"RMK"} and not token.startswith("RMK"):
            desconocidos.append(token)
    if desconocidos:
        grupos.append(GrupoParte(
            codigo=" ".join(desconocidos), titulo="Sin interpretar",
            lectura="Estos grupos figuran en el original y no entran en la síntesis: " + " ".join(desconocidos) + ".",
        ))
    return grupos, {"viento": viento, "cavok": cavok}


def _sintesis(grupos: list[GrupoParte], cavok: bool) -> str:
    if not grupos and not cavok:
        return "El mensaje no contiene grupos interpretables."
    frases = [grupo.lectura for grupo in grupos if grupo.titulo != "Sin interpretar"]
    return " ".join(frases) if frases else "No hay grupos reconocidos; el original sigue disponible."


def _viento_para_pista(info: dict) -> dict:
    viento = info.get("viento") or {}
    return {
        "variable": bool(viento.get("variable")),
        "direccion": viento.get("direccion"),
        "velocidad_kt": viento.get("velocidad_kt"),
        "racha_kt": viento.get("racha_kt"),
    }


def interpretar_metar(texto: str | None, ahora: datetime) -> tuple[ParteInterpretado, dict]:
    ahora = ahora.astimezone(timezone.utc)
    if not texto or not texto.strip():
        vacio = ParteInterpretado(
            tipo="METAR", estado="ausente", sintesis="Sin parte disponible.",
            original=None,
        )
        return vacio, {}
    limpio = " ".join(texto.split())
    observado = None
    coincidencia = re.search(r"\b(\d{2})(\d{2})(\d{2})Z\b", limpio)
    if coincidencia:
        observado = _anclar(int(coincidencia.group(1)), int(coincidencia.group(2)), int(coincidencia.group(3)), ahora)
    cuerpo, tendencias = _trocear(limpio)
    grupos, info = _condiciones(cuerpo)
    cambios = []
    for etiqueta, segmento in tendencias:
        grupos_cambio, _ = _condiciones(segmento)
        lectura = _etiqueta_cambio(etiqueta, segmento, ahora)
        detalle = _sintesis(grupos_cambio, False)
        if detalle and not detalle.startswith("El mensaje no contiene"):
            lectura = f"{lectura} {detalle}"
        cambios.append(lectura.strip())
        grupos.extend(grupos_cambio)
    n_cuerpo = len(grupos) - sum(len(_condiciones(segmento)[0]) for _etiqueta, segmento in tendencias)
    sintesis = _sintesis(grupos[:n_cuerpo], info["cavok"])
    if cambios:
        sintesis = f"{sintesis} {' '.join(cambios)}"
    return ParteInterpretado(
        tipo="METAR", estado="vigente", sintesis=" ".join(sintesis.split()),
        grupos=grupos, original=limpio, observado_en=observado, cambios=cambios,
    ), _viento_para_pista(info)


def interpretar_taf(texto: str | None, ahora: datetime) -> ParteInterpretado:
    ahora = ahora.astimezone(timezone.utc)
    if not texto or not texto.strip():
        return ParteInterpretado(tipo="TAF", estado="ausente", sintesis="Sin parte disponible.")
    limpio = " ".join(texto.split())
    cabecera = _CABECERA_TAF.match(limpio)
    if not cabecera:
        grupos, _ = _condiciones(limpio)
        return ParteInterpretado(
            tipo="TAF", estado="sin_dato",
            sintesis="No se reconoce la cabecera del TAF. El original queda disponible, sin pronóstico reconstruido.",
            grupos=grupos, original=limpio,
        )
    dia_emision = int(cabecera.group(2)[:2])
    hora_emision = int(cabecera.group(2)[2:4])
    minuto_emision = int(cabecera.group(2)[4:6])
    emitido = _anclar(dia_emision, hora_emision, minuto_emision, ahora)
    desde = _momento_taf(int(cabecera.group(3)), int(cabecera.group(4)), emitido)
    hasta = _momento_taf(int(cabecera.group(5)), int(cabecera.group(6)), emitido)
    cancelado = bool(re.search(r"\bCNL\b", limpio))
    if cancelado:
        return ParteInterpretado(
            tipo="TAF", estado="caducado",
            sintesis="Este TAF está cancelado. No se presenta como pronóstico vigente.",
            original=limpio, emitido_en=emitido, valido_desde=desde, valido_hasta=hasta,
        )
    estado = "vigente" if desde <= ahora < hasta else "caducado"
    aviso = "" if estado == "vigente" else "Este TAF está fuera de su periodo de validez. "
    resto = limpio[cabecera.end():].strip()
    temperaturas = []
    for extremo, valor, dia, hora in _TX.findall(resto):
        temperatura = _entero_firmado(valor)
        momento = _momento_taf(int(dia), int(hora), emitido)
        nombre = "máxima" if extremo == "X" else "mínima"
        temperaturas.append(GrupoParte(
            codigo=f"T{extremo}{valor}/{dia}{hora}Z", titulo="Temperatura prevista",
            lectura=f"Temperatura {nombre} prevista de {temperatura} °C hacia las {momento:%H:%M} UTC del día {momento.day}.",
        ))
    resto = _TX.sub(" ", resto)
    cuerpo, tendencias = _trocear(resto)
    grupos, info = _condiciones(cuerpo)
    grupos.extend(temperaturas)
    sintesis = aviso + _sintesis(grupos, info["cavok"])
    cambios = []
    for etiqueta, segmento in tendencias:
        segmento = _TX.sub(" ", segmento)
        grupos_cambio, _ = _condiciones(segmento)
        lectura = _etiqueta_cambio(etiqueta, segmento, emitido) + " " + _sintesis(grupos_cambio, False)
        cambios.append(" ".join(lectura.split()))
        grupos.extend(grupos_cambio)
    if cambios:
        sintesis += " Evolución prevista: " + " ".join(cambios)
    return ParteInterpretado(
        tipo="TAF", estado=estado, sintesis=" ".join(sintesis.split()),
        grupos=grupos, original=limpio, emitido_en=emitido,
        valido_desde=desde, valido_hasta=hasta, cambios=cambios,
    )


def _trocear(texto: str) -> tuple[str, list[tuple[str, str]]]:
    coincidencias = list(_SEPARADOR.finditer(texto))
    if not coincidencias:
        return texto, []
    cuerpo = texto[:coincidencias[0].start()].strip()
    tramos = []
    for indice, coincidencia in enumerate(coincidencias):
        fin = coincidencias[indice + 1].start() if indice + 1 < len(coincidencias) else len(texto)
        tramos.append((coincidencia.group(0), texto[coincidencia.end():fin].strip()))
    return cuerpo, tramos


def _etiqueta_cambio(etiqueta: str, _segmento: str, referencia: datetime) -> str:
    if etiqueta == "NOSIG":
        return "Tendencia: sin cambios significativos."
    if etiqueta.startswith("FM"):
        cifras = etiqueta[2:]
        if len(cifras) == 6:
            momento = _anclar(int(cifras[:2]), int(cifras[2:4]), int(cifras[4:6]), referencia)
            return f"Desde las {momento:%H:%M} UTC del día {momento.day}:"
        return f"Desde el grupo {etiqueta}:"
    periodo = re.search(r"(\d{2})(\d{2})/(\d{2})(\d{2})", _segmento)
    if periodo:
        inicio = _momento_taf(int(periodo.group(1)), int(periodo.group(2)), referencia)
        fin = _momento_taf(int(periodo.group(3)), int(periodo.group(4)), referencia)
        ventana = f"entre las {inicio:%H:%M} UTC del día {inicio.day} y las {fin:%H:%M} UTC del día {fin.day}"
    else:
        ventana = "en el periodo indicado"
    if etiqueta == "BECMG":
        return f"Cambio gradual {ventana}:"
    if etiqueta == "TEMPO":
        return f"Temporalmente {ventana}:"
    if etiqueta.startswith("PROB") and "TEMPO" in etiqueta:
        return f"Temporalmente y con probabilidad del {etiqueta[4:6]} % {ventana}:"
    if etiqueta.startswith("PROB"):
        return f"Con probabilidad del {etiqueta[4:6]} % {ventana}:"
    return f"{etiqueta}:"
