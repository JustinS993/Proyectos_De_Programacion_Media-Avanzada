"""Validación y análisis de datos de videos en tendencia."""

from __future__ import annotations

import csv
from datetime import date
from io import StringIO
from math import fsum, isfinite
import random

import pandas as pd

YOUTUBE_COLUMNS = (
    "ID_video",
    "Titulo",
    "Canal",
    "Categoria",
    "Pais",
    "Fecha_tendencia",
    "Fecha_publicacion",
    "Vistas",
    "Me_gusta",
    "Comentarios",
)

TEXT_COLUMNS = ("ID_video", "Titulo", "Canal", "Categoria", "Pais")
DATE_COLUMNS = ("Fecha_tendencia", "Fecha_publicacion")
COUNT_COLUMNS = ("Vistas", "Me_gusta", "Comentarios")

CATEGORIES = (
    "Música",
    "Entretenimiento",
    "Videojuegos",
    "Educación",
    "Deportes",
    "Ciencia y tecnología",
    "Estilo de vida",
    "Noticias",
    "Cocina",
    "Viajes",
)
COUNTRIES = ("México", "Estados Unidos", "España", "Colombia", "Argentina", "Chile")
CHANNELS = (
    "Pixel y Play",
    "Cocina en Casa",
    "Aula Abierta",
    "Ritmo Global",
    "Cancha Total",
    "Mundo Curioso",
    "Ruta Creativa",
    "Tecno al Día",
    "Planeta Viajero",
    "Noticias Ahora",
)
TITLE_TOPICS = (
    "La guía definitiva para empezar",
    "Probamos esto por primera vez",
    "Lo que nadie te había contado",
    "Un día completo haciendo el reto",
    "Los mejores momentos de la semana",
    "Así cambió todo en solo 30 días",
    "Consejos que sí funcionan",
    "Reaccionando a las tendencias",
    "Todo lo que necesitas saber",
    "¿Cuál es realmente el mejor?",
)


def generate_youtube_data(
    video_count: int = 480,
    seed: int = 42,
    today: date | None = None,
) -> pd.DataFrame:
    """Genera registros sintéticos y reproducibles de videos en tendencia."""
    if video_count <= 0:
        raise ValueError("La cantidad de videos debe ser mayor que cero.")

    rng = random.Random(seed)
    reference_date = today or date.today()
    rows: list[dict[str, object]] = []

    for number in range(1, video_count + 1):
        trend_date = reference_date - pd.Timedelta(days=rng.randrange(180))
        publish_date = trend_date - pd.Timedelta(days=rng.randrange(0, 731))
        views = rng.randint(15_000, 18_000_000)
        likes = int(views * rng.uniform(0.008, 0.12))
        comments = int(views * rng.uniform(0.0003, 0.009))

        rows.append(
            {
                "ID_video": f"YT-{number:05d}",
                "Titulo": f"{rng.choice(TITLE_TOPICS)} | {rng.choice(CATEGORIES)}",
                "Canal": rng.choice(CHANNELS),
                "Categoria": rng.choice(CATEGORIES),
                "Pais": rng.choice(COUNTRIES),
                "Fecha_tendencia": trend_date,
                "Fecha_publicacion": publish_date,
                "Vistas": views,
                "Me_gusta": likes,
                "Comentarios": comments,
            }
        )

    return validate_youtube_data(pd.DataFrame(rows, columns=YOUTUBE_COLUMNS))


def validate_youtube_data(data: pd.DataFrame) -> pd.DataFrame:
    """Valida las columnas y valores y normaliza fechas y conteos."""
    clean_data = data.copy()
    clean_data.columns = clean_data.columns.astype(str).str.strip()
    missing_columns = [column for column in YOUTUBE_COLUMNS if column not in clean_data]
    if missing_columns:
        raise ValueError(
            "Faltan columnas requeridas: "
            + ", ".join(missing_columns)
            + ". Usa los nombres exactos de la plantilla CSV."
        )
    if clean_data.empty:
        raise ValueError("El archivo CSV no contiene registros.")

    clean_data = clean_data.loc[:, list(YOUTUBE_COLUMNS)].copy()

    for column in TEXT_COLUMNS:
        clean_data[column] = clean_data[column].astype("string").str.strip()
        if clean_data[column].isna().any() or clean_data[column].eq("").any():
            raise ValueError(f"Hay celdas vacías en '{column}'.")

    for column in DATE_COLUMNS:
        parsed_dates = pd.to_datetime(
            clean_data[column], errors="coerce", format="ISO8601", utc=True
        )
        clean_data[column] = (
            parsed_dates.dt.tz_convert(None).dt.normalize()
        )
        if clean_data[column].isna().any():
            raise ValueError(
                f"Hay fechas inválidas en '{column}'. Usa el formato AAAA-MM-DD."
            )

    for column in COUNT_COLUMNS:
        raw_values = clean_data[column]
        numeric_values = pd.to_numeric(raw_values, errors="coerce")
        if numeric_values.isna().any():
            raise ValueError(
                f"Hay valores vacíos o no numéricos en '{column}'. Usa conteos enteros."
            )
        if not numeric_values.map(isfinite).all():
            raise ValueError(f"Hay valores no finitos en '{column}'.")
        if (numeric_values < 0).any() or (numeric_values % 1 != 0).any():
            raise ValueError(
                f"Los valores de '{column}' deben ser enteros mayores o iguales a cero."
            )
        clean_data[column] = numeric_values

    if (clean_data["Me_gusta"] > clean_data["Vistas"]).any():
        raise ValueError("Los 'Me_gusta' no pueden superar las 'Vistas'.")
    if (clean_data["Fecha_publicacion"] > clean_data["Fecha_tendencia"]).any():
        raise ValueError(
            "La fecha de publicación no puede ser posterior a la fecha de tendencia."
        )
    if clean_data["ID_video"].duplicated().any():
        raise ValueError("Cada fila debe tener un 'ID_video' único.")

    return clean_data.reset_index(drop=True)


def read_youtube_csv(content: bytes) -> pd.DataFrame:
    """Lee CSV UTF-8/Windows con delimitador coma, punto y coma o tabulador."""
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            text = content.decode("cp1252")
        except UnicodeDecodeError as error:
            raise ValueError(
                "La codificación del CSV no es compatible. Guárdalo como UTF-8."
            ) from error

    try:
        delimiter = csv.Sniffer().sniff(text[:8192], delimiters=",;\t").delimiter
    except csv.Error:
        delimiter = ","

    try:
        data = pd.read_csv(StringIO(text), sep=delimiter)
    except pd.errors.EmptyDataError as error:
        raise ValueError("El archivo CSV está vacío.") from error
    except pd.errors.ParserError as error:
        raise ValueError(
            "No se pudo interpretar el CSV. Revisa el separador y las columnas."
        ) from error

    return validate_youtube_data(data)


def filter_youtube_data(
    data: pd.DataFrame,
    start_date: date,
    end_date: date,
    categories: set[str] | None = None,
    countries: set[str] | None = None,
) -> pd.DataFrame:
    """Filtra videos por fecha de tendencia, categoría y país."""
    if start_date > end_date:
        raise ValueError("La fecha final debe ser igual o posterior a la inicial.")

    trend_dates = pd.to_datetime(data["Fecha_tendencia"], errors="coerce")
    if trend_dates.isna().any():
        raise ValueError("La columna 'Fecha_tendencia' contiene valores inválidos.")

    mask = trend_dates.dt.date.between(start_date, end_date)
    if categories is not None:
        mask &= data["Categoria"].isin(categories)
    if countries is not None:
        mask &= data["Pais"].isin(countries)
    return data.loc[mask].copy()


def calculate_youtube_kpis(data: pd.DataFrame) -> dict[str, float | int]:
    """Calcula vistas, interacciones y promedio de vistas por video."""
    def finite_sum(column: str) -> float:
        try:
            total = fsum(float(value) for value in data[column])
        except OverflowError as error:
            raise ValueError(
                f"La suma de '{column}' excede el rango numérico admitido."
            ) from error
        if not isfinite(total):
            raise ValueError(
                f"La suma de '{column}' excede el rango numérico admitido."
            )
        return total

    views = finite_sum("Vistas")
    likes = finite_sum("Me_gusta")
    comments = finite_sum("Comentarios")
    video_count = int(data["ID_video"].nunique())
    engagement = (likes + comments) / views * 100 if views else 0.0
    if not isfinite(engagement):
        raise ValueError("La tasa de interacción excede el rango numérico admitido.")

    return {
        "videos": video_count,
        "vistas": views,
        "me_gusta": likes,
        "comentarios": comments,
        "vistas_promedio": views / video_count if video_count else 0.0,
        "interaccion_porcentaje": engagement,
    }


def add_engagement_rate(data: pd.DataFrame) -> pd.DataFrame:
    """Devuelve una copia con la tasa de interacción por video."""
    result = data.copy()
    result["Interaccion_porcentaje"] = (
        (result["Me_gusta"] + result["Comentarios"])
        .div(result["Vistas"].where(result["Vistas"] > 0))
        .mul(100)
        .fillna(0)
    )
    return result
