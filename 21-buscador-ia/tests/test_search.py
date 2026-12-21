import unittest
from unittest.mock import patch

from buscador.search import SearchResult, search_web


class SearchWebTests(unittest.TestCase):
    @patch("buscador.search.DDGS")
    def test_returns_only_results_with_valid_http_urls(self, ddgs_class):
        client = ddgs_class.return_value.__enter__.return_value
        client.text.return_value = [
            {"title": "  Resultado  ", "href": "https://example.com", "body": "  Texto  "},
            {"title": "Inseguro", "href": "javascript:alert(1)", "body": "Descartado"},
            {"title": "Sin enlace", "body": "Descartado"},
        ]

        results = search_web("consulta", max_results=3)

        self.assertEqual(
            results,
            [SearchResult("Resultado", "https://example.com", "Texto")],
        )
        client.text.assert_called_once_with(
            "consulta", max_results=3, safesearch="moderate"
        )

    def test_rejects_empty_query_and_invalid_result_limit(self):
        with self.assertRaises(ValueError):
            search_web("   ")
        with self.assertRaises(ValueError):
            search_web("consulta", max_results=0)


if __name__ == "__main__":
    unittest.main()
