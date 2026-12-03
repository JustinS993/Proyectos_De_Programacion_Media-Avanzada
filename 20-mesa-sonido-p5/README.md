# 20 — Sonora: mesa de sonido interactiva

Aplicación web creativa para tocar ocho efectos de sonido y verlos reaccionar en un visualizador animado hecho con p5.js. Los sonidos se sintetizan en el navegador con Web Audio; no se descargan muestras ni hace falta API key. Python sirve los archivos estáticos en local.

## Funcionalidades

- Ocho pads de sonido: kick, snare, hi-hat, clap, bass, laser, bubble y chime.
- Reproducción con botones o teclado (`Q`, `W`, `E`, `R`, `A`, `S`, `D`, `F`).
- Visualizador radial que responde a las frecuencias y a la forma de onda del audio.
- Control de volumen maestro y opción de silencio.
- Interfaz adaptable a escritorio y móvil; compatible con navegación por teclado.

## Requisitos

- Python 3.10 o superior
- Navegador moderno con Web Audio API
- Conexión a internet para cargar p5.js desde cdnjs y las fuentes de Google

## Ejecutar en Windows

Desde esta carpeta:

```powershell
python server.py
```

Abre <http://127.0.0.1:8000>. También puedes indicar otro puerto:

```powershell
python server.py --port 8080
```

Pulsa un pad para habilitar el audio; los navegadores requieren una interacción explícita antes de reproducir sonido. Pulsa `Ctrl+C` en la terminal para detener el servidor.
