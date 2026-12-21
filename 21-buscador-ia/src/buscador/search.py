from dataclasses import dataclass
from urllib.parse import urlparse

from ddgs import DDGS
from ddgs.exceptions import DDGSException


class SearchError(RuntimeError):
    """Error al consultar el proveedor de búsqueda web."""


@dataclass(frozen=True)
class SearchResult:
    title: str
    url: str
    snippet: str


def _is_http_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def search_web(query: str, max_results: int = 5) -> list[SearchResult]:
    if not query.strip():
        raise ValueError("La consulta no puede estar vacía.")
    if not 1 <= max_results <= 10:
        raise ValueError("El límite de resultados debe estar entre 1 y 10.")

    try:
        with DDGS() as client:
            raw_results = client.text(query, max_results=max_results, safesearch="moderate")
    except DDGSException as exc:
        raise SearchError(f"No se pudo completar la búsqueda web: {exc}") from exc

    results: list[SearchResult] = []
    for item in raw_results:
        if not isinstance(item, dict):
            continue

        title = item.get("title")
        url = item.get("href")
        snippet = item.get("body")
        if (
            isinstance(title, str)
            and isinstance(url, str)
            and isinstance(snippet, str)
            and title.strip()
            and _is_http_url(url)
        ):
            results.append(
                SearchResult(title=title.strip(), url=url, snippet=snippet.strip())
            )

    return results
