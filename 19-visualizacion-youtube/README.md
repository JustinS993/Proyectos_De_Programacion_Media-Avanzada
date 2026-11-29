# 19 — Visualización de tendencias de YouTube

Dashboard interactivo para analizar videos en tendencia con Python, pandas, Plotly y Streamlit. Permite explorar vistas, categorías y tasas de interacción con gráficos interactivos y cargar archivos CSV propios. Los datos de demostración son sintéticos: no se conecta a YouTube ni afirma mostrar tendencias actuales.

## Funcionalidades

- Indicadores de videos, vistas totales, promedio de vistas, me gusta e interacción.
- Filtros por intervalo de tendencia, categoría y país.
- Gráficas interactivas de vistas por fecha, videos principales, categorías y alcance frente a interacción.
- Tabla ordenable con el detalle de los videos filtrados.
- Descarga de los registros filtrados y de una plantilla CSV vacía.
- Carga de CSV en UTF-8 o Windows-1252, separado por coma, punto y coma o tabulador.
- Datos sintéticos reproducibles para probar el dashboard sin API key ni conexión a internet.

## Requisitos

- Python 3.10 o superior
- pip

## Instalación y ejecución en Windows

Desde esta carpeta, ejecuta:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
streamlit run app.py
```

Streamlit abrirá el dashboard en `http://localhost:8501`.

## Formato del CSV

Cada fila representa un video. El CSV debe incluir estas columnas (el orden no importa):

`ID_video`, `Titulo`, `Canal`, `Categoria`, `Pais`, `Fecha_tendencia`, `Fecha_publicacion`, `Vistas`, `Me_gusta`, `Comentarios`

Las fechas deben usar el formato ISO `AAAA-MM-DD`; los conteos deben ser enteros no negativos sin separadores de miles. El ID del video debe ser único, los me gusta no pueden superar las vistas y la fecha de publicación no puede ser posterior a la fecha de tendencia. Usa **Descargar plantilla CSV** para obtener un archivo con los encabezados correctos.

## Métrica de interacción

La tasa se calcula como `(me gusta + comentarios) / vistas * 100`. Cuando un video no tiene vistas, su tasa individual es cero. El indicador general se calcula con las sumas de interacciones y vistas de todos los videos filtrados.
