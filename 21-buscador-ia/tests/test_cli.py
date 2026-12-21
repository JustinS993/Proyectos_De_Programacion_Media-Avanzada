import os
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from unittest.mock import patch

from buscador.cli import main
from buscador.search import SearchResult


class CliTests(unittest.TestCase):
    @patch("buscador.cli.load_dotenv")
    @patch("buscador.cli.search_web")
    def test_requires_api_key_for_ai_search(self, search_web, _load_dotenv):
        stderr = StringIO()
        with patch.dict(os.environ, {}, clear=True), redirect_stderr(stderr):
            exit_code = main(["consulta"])

        self.assertEqual(exit_code, 2)
        self.assertIn("Falta OPENAI_API_KEY", stderr.getvalue())
        search_web.assert_not_called()

    @patch("buscador.cli.load_dotenv")
    @patch("buscador.cli.search_web")
    def test_can_show_results_without_api_key(self, search_web, _load_dotenv):
        search_web.return_value = [
            SearchResult("Título", "https://example.com", "Fragmento")
        ]
        stdout = StringIO()
        with patch.dict(os.environ, {}, clear=True), redirect_stdout(stdout):
            exit_code = main(["consulta", "--solo-resultados"])

        self.assertEqual(exit_code, 0)
        self.assertIn("https://example.com", stdout.getvalue())


if __name__ == "__main__":
    unittest.main()
