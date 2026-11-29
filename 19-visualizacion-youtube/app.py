"""Dashboard interactivo de tendencias de YouTube."""

import pandas as pd
import plotly.express as px
import streamlit as st

from analytics import (
    YOUTUBE_COLUMNS,
    add_engagement_rate,
    calculate_youtube_kpis,
    filter_youtube_data,
    generate_youtube_data,
    read_youtube_csv,
)

st.set_page_config(
    page_title="Tendencias de YouTube",
    page_icon="▶️",
    layout="wide",
)

st.title("▶️ Tendencias de YouTube")
st.caption(
    "Explora videos populares, compara categorías y descubre cómo interactúa la audiencia."
)

uploaded_file = st.sidebar.file_uploader(
    "Cargar datos propios (CSV)",
    type=["csv"],
    help="Se aceptan archivos separados por coma, punto y coma o tabulador.",
)

if uploaded_file is not None:
    try:
        youtube_data = read_youtube_csv(uploaded_file.getvalue())
    except ValueError as error:
        st.error(f"No se pudo cargar el archivo: {error}")
        st.stop()
else:
    youtube_data = generate_youtube_data()
    st.info(
        "Vista de demostración: los datos mostrados son sintéticos y no representan "
        "las tendencias actuales de YouTube. Carga un CSV para analizar tus datos."
    )

min_date = youtube_data["Fecha_tendencia"].min().date()
max_date = youtube_data["Fecha_tendencia"].max().date()

st.sidebar.header("Filtros")
selected_dates = st.sidebar.date_input(
    "Fecha de tendencia",
    value=(min_date, max_date),
    min_value=min_date,
    max_value=max_date,
    format="YYYY-MM-DD",
)
if isinstance(selected_dates, tuple) and len(selected_dates) == 2:
    start_date, end_date = selected_dates
else:
    start_date = end_date = selected_dates
if start_date is None or end_date is None:
    st.info("Selecciona una fecha de inicio y fin para ver las tendencias.")
    st.stop()

categories = sorted(youtube_data["Categoria"].unique())
countries = sorted(youtube_data["Pais"].unique())
selected_categories = st.sidebar.multiselect(
    "Categoría", categories, default=categories
)
selected_countries = st.sidebar.multiselect("País", countries, default=countries)
top_count = st.sidebar.slider(
    "Videos destacados", min_value=5, max_value=20, value=10, step=5
)

filtered_data = filter_youtube_data(
    youtube_data,
    start_date,
    end_date,
    categories=set(selected_categories),
    countries=set(selected_countries),
)

if filtered_data.empty:
    st.info("No hay videos para las fechas y filtros seleccionados.")
    st.stop()

kpis = calculate_youtube_kpis(filtered_data)
metric_columns = st.columns(5)
metric_columns[0].metric("Videos analizados", f"{kpis['videos']:,}")
metric_columns[1].metric("Vistas", f"{kpis['vistas']:,.0f}")
metric_columns[2].metric("Promedio de vistas", f"{kpis['vistas_promedio']:,.0f}")
metric_columns[3].metric("Me gusta", f"{kpis['me_gusta']:,.0f}")
metric_columns[4].metric(
    "Interacción",
    f"{kpis['interaccion_porcentaje']:.2f}%",
    help="(Me gusta + comentarios) / vistas.",
)
st.caption(f"Comentarios: {kpis['comentarios']:,.0f}")

chart_data = add_engagement_rate(filtered_data)
daily_data = (
    chart_data.groupby("Fecha_tendencia", as_index=False)
    .agg(Vistas=("Vistas", "sum"), Videos=("ID_video", "nunique"))
    .sort_values("Fecha_tendencia")
)

st.subheader("Evolución de vistas")
daily_figure = px.line(
    daily_data,
    x="Fecha_tendencia",
    y="Vistas",
    markers=True,
    labels={"Fecha_tendencia": "Fecha", "Vistas": "Vistas"},
    hover_data={"Videos": True},
    color_discrete_sequence=["#ff0033"],
)
daily_figure.update_layout(hovermode="x unified")
st.plotly_chart(daily_figure, width="stretch")

left_chart, right_chart = st.columns(2)
with left_chart:
    st.subheader("Videos con más vistas")
    top_videos = chart_data.nlargest(top_count, "Vistas").sort_values("Vistas")
    figure = px.bar(
        top_videos,
        x="Vistas",
        y="Titulo",
        orientation="h",
        color="Categoria",
        hover_data=["Canal", "Pais", "Me_gusta", "Comentarios"],
        labels={"Titulo": "Video", "Vistas": "Vistas"},
        color_discrete_sequence=px.colors.qualitative.Bold,
    )
    figure.update_layout(showlegend=False)
    st.plotly_chart(figure, width="stretch")

with right_chart:
    st.subheader("Vistas por categoría")
    category_data = (
        chart_data.groupby("Categoria", as_index=False)
        .agg(Vistas=("Vistas", "sum"), Videos=("ID_video", "nunique"))
        .sort_values("Vistas", ascending=False)
    )
    figure = px.bar(
        category_data,
        x="Categoria",
        y="Vistas",
        color="Categoria",
        hover_data=["Videos"],
        labels={"Categoria": "Categoría", "Vistas": "Vistas"},
        color_discrete_sequence=px.colors.qualitative.Set2,
    )
    figure.update_layout(showlegend=False)
    st.plotly_chart(figure, width="stretch")

st.subheader("Alcance e interacción")
scatter_data = chart_data.loc[chart_data["Vistas"] > 0]
if scatter_data.empty:
    st.info("No hay vistas para comparar el alcance y la interacción.")
else:
    figure = px.scatter(
        scatter_data,
        x="Vistas",
        y="Interaccion_porcentaje",
        size="Me_gusta",
        color="Categoria",
        hover_name="Titulo",
        hover_data=["Canal", "Pais", "Comentarios"],
        log_x=True,
        labels={
            "Vistas": "Vistas (escala logarítmica)",
            "Interaccion_porcentaje": "Interacción (%)",
            "Categoria": "Categoría",
        },
        color_discrete_sequence=px.colors.qualitative.Bold,
    )
    st.plotly_chart(figure, width="stretch")

st.subheader("Detalle de videos")
table_data = chart_data.sort_values("Vistas", ascending=False).loc[
    :,
    [
        "Titulo",
        "Canal",
        "Categoria",
        "Pais",
        "Fecha_tendencia",
        "Fecha_publicacion",
        "Vistas",
        "Me_gusta",
        "Comentarios",
        "Interaccion_porcentaje",
    ],
]
st.dataframe(
    table_data,
    width="stretch",
    hide_index=True,
    column_config={
        "Fecha_tendencia": st.column_config.DateColumn("En tendencia"),
        "Fecha_publicacion": st.column_config.DateColumn("Publicado"),
        "Vistas": st.column_config.NumberColumn(format="%d"),
        "Me_gusta": st.column_config.NumberColumn("Me gusta", format="%d"),
        "Comentarios": st.column_config.NumberColumn(format="%d"),
        "Interaccion_porcentaje": st.column_config.NumberColumn(
            "Interacción", format="%.2f%%"
        ),
    },
)

st.download_button(
    "Descargar videos filtrados (CSV)",
    data=filtered_data.to_csv(index=False).encode("utf-8-sig"),
    file_name="videos_tendencia_filtrados.csv",
    mime="text/csv",
)
st.download_button(
    "Descargar plantilla CSV",
    data=pd.DataFrame(columns=YOUTUBE_COLUMNS).to_csv(index=False).encode("utf-8-sig"),
    file_name="plantilla_tendencias_youtube.csv",
    mime="text/csv",
)
