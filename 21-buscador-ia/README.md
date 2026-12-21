# 21 — Buscador IA (Python y CLI)

Buscador web de línea de comandos que consulta resultados públicos y usa la API de OpenAI para redactar una respuesta breve en español con referencias numeradas. También puede mostrar resultados sin usar un modelo ni una clave de OpenAI.

## Requisitos

- Python 3.10 o superior
- Una clave de API de OpenAI para generar respuestas con IA
- Conexión a internet para consultar la web y la API

## Instalación en Windows

Desde esta carpeta, crea y activa un entorno virtual e instala el proyecto:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e .
```

Copia `.env.example` como `.env` y agrega tu clave de OpenAI:

```powershell
Copy-Item .env.example .env
```

Edita `.env` y reemplaza `tu_clave_de_openai`. No compartas ni publiques ese archivo.

## Uso

```powershell
python -m buscador "cómo funciona la energía solar"
```

El CLI presenta los resultados y una respuesta sintetizada con citas como `[1]`. Puedes limitar la cantidad de resultados (de 1 a 10):

```powershell
python -m buscador "historia de la computación" --limite 3
```

Para consultar solo la web sin llamar a OpenAI:

```powershell
python -m buscador "noticias de ciencia" --solo-resultados
```

La variable `OPENAI_MODEL` permite seleccionar otro modelo disponible para tu cuenta; por defecto se usa `gpt-4o-mini`. También puedes ejecutar `buscador "tu consulta"` después de activar el entorno.

## Pruebas

```powershell
python -m unittest discover -s tests
```

Las búsquedas dependen del servicio público DuckDuckGo; las respuestas se generan mediante la API de OpenAI. Los fragmentos recuperados se envían a OpenAI para elaborar la respuesta.
