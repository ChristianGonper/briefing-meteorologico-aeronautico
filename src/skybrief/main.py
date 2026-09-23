"""Arranque del servicio local."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from skybrief import __version__
from skybrief.api import router
from skybrief.catalogo import Catalogo
from skybrief.episodios import Almacen
from skybrief.partes import Partes


def raiz_repositorio() -> Path:
    return Path(__file__).resolve().parents[2]


def crear_aplicacion(raiz: Path | None = None) -> FastAPI:
    raiz = raiz or raiz_repositorio()
    aplicacion = FastAPI(title="SkyBrief", version=__version__)
    aplicacion.add_middleware(
        CORSMiddleware,
        allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )
    aplicacion.state.almacen = Almacen(raiz)
    aplicacion.state.catalogo = Catalogo(raiz / "datos")
    aplicacion.state.partes = Partes(raiz / "datos")
    aplicacion.include_router(router)
    return aplicacion


app = crear_aplicacion()
