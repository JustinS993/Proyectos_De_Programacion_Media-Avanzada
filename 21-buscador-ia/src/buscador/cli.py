import argparse
import os
import sys

from dotenv import load_dotenv

from buscador.llm import LLMError, generate_answer
from buscador.search import SearchError, SearchResult, search_web


def _result_limit(value: str) -> int:
    try:
        limit = int(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("debe ser un número entero") from exc
    if not 1 <= limit <= 10:
        raise argparse.ArgumentTypeError("debe estar entre 1 y 10")
    return limit


def _print_results(results: list[SearchResult]) -> None:
    print("\nResultados web:")
    for index, result in enumerate(results, start=1):
        print(f"\n[{index}] {result.title}")
        print(f"    {result.url}")
        if result.snippet:
            print(f"    {result.snippet}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Busca en la web y sintetiza una respuesta con OpenAI."
    )
    parser.add_argument("consulta", nargs="+", help="Texto que quieres buscar.")
    parser.add_argument(
        "-n",
        "--limite",
        type=_result_limit,
        default=5,
        help="Cantidad de resultados web (1-10, por defecto: 5).",
    )
    parser.add_argument(
        "--solo-resultados",
        action="store_true",
        help="Muestra resultados web sin llamar a OpenAI.",
    )
    args = parser.parse_args(argv)
    query = " ".join(args.consulta).strip()

    load_dotenv()
    api_key = os.getenv("OPENAI_API_KEY")
    if not args.solo_resultados and not api_key:
        print(
            "Falta OPENAI_API_KEY. Configúrala en .env o usa --solo-resultados.",
            file=sys.stderr,
        )
        return 2

    try:
        results = search_web(query, max_results=args.limite)
        if not results:
            print("No se encontraron resultados.")
            return 0

        _print_results(results)
        if args.solo_resultados:
            return 0

        answer = generate_answer(
            query=query,
            results=results,
            api_key=api_key,
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        )
        print("\nRespuesta:")
        print(answer)
    except (SearchError, LLMError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    return 0
