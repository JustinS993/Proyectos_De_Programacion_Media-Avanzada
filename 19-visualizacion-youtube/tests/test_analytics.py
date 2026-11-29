import unittest
from datetime import date

import pandas as pd

from analytics import (
    calculate_youtube_kpis,
    filter_youtube_data,
    generate_youtube_data,
    read_youtube_csv,
    validate_youtube_data,
)


class YouTubeAnalyticsTests(unittest.TestCase):
    def test_generated_data_is_reproducible_and_has_expected_size(self) -> None:
        reference_date = date(2026, 11, 29)

        first = generate_youtube_data(25, seed=7, today=reference_date)
        second = generate_youtube_data(25, seed=7, today=reference_date)

        pd.testing.assert_frame_equal(first, second)
        self.assertEqual(len(first), 25)
        self.assertTrue(first["ID_video"].is_unique)
        self.assertTrue(pd.api.types.is_datetime64_any_dtype(first["Fecha_tendencia"]))

    def test_generator_rejects_non_positive_video_count(self) -> None:
        with self.assertRaisesRegex(ValueError, "mayor que cero"):
            generate_youtube_data(0)

    def test_validation_reports_missing_columns(self) -> None:
        with self.assertRaisesRegex(ValueError, "Faltan columnas requeridas"):
            validate_youtube_data(pd.DataFrame({"ID_video": ["YT-1"]}))

    def test_validation_rejects_duplicate_ids_and_invalid_counts(self) -> None:
        data = generate_youtube_data(2, today=date(2026, 11, 29))
        data.loc[1, "ID_video"] = data.loc[0, "ID_video"]
        with self.assertRaisesRegex(ValueError, "único"):
            validate_youtube_data(data)

        data = generate_youtube_data(1, today=date(2026, 11, 29))
        data.loc[0, "Vistas"] = -1
        with self.assertRaisesRegex(ValueError, "enteros mayores o iguales"):
            validate_youtube_data(data)

    def test_validation_rejects_likes_greater_than_views(self) -> None:
        data = generate_youtube_data(1, today=date(2026, 11, 29))
        data.loc[0, "Me_gusta"] = data.loc[0, "Vistas"] + 1

        with self.assertRaisesRegex(ValueError, "no pueden superar"):
            validate_youtube_data(data)

    def test_read_csv_accepts_semicolon_and_windows_1252(self) -> None:
        data = generate_youtube_data(2, today=date(2026, 11, 29))
        data["Titulo"] = ["Canción: edición especial", "Video de prueba"]
        content = data.to_csv(index=False, sep=";").encode("cp1252")

        loaded = read_youtube_csv(content)

        self.assertEqual(loaded["Titulo"].tolist(), data["Titulo"].tolist())
        self.assertEqual(len(loaded), 2)

    def test_filter_applies_inclusive_dates_and_dimensions(self) -> None:
        data = generate_youtube_data(3, today=date(2026, 11, 29))
        data["Fecha_tendencia"] = pd.to_datetime(
            ["2026-11-01", "2026-11-05", "2026-11-10"]
        )
        data["Categoria"] = ["Música", "Deportes", "Música"]
        data["Pais"] = ["México", "México", "España"]

        filtered = filter_youtube_data(
            data,
            date(2026, 11, 1),
            date(2026, 11, 5),
            categories={"Música", "Deportes"},
            countries={"México"},
        )

        self.assertEqual(len(filtered), 2)

    def test_kpis_use_total_interaction_rate(self) -> None:
        data = generate_youtube_data(2, today=date(2026, 11, 29))
        data["Vistas"] = [1000, 3000]
        data["Me_gusta"] = [100, 300]
        data["Comentarios"] = [10, 30]

        kpis = calculate_youtube_kpis(data)

        self.assertEqual(kpis["videos"], 2)
        self.assertEqual(kpis["vistas"], 4000)
        self.assertEqual(kpis["me_gusta"], 400)
        self.assertEqual(kpis["comentarios"], 40)
        self.assertEqual(kpis["interaccion_porcentaje"], 11.0)

if __name__ == "__main__":
    unittest.main()
