# Proyecto simple de bases de datos con MySQL

CRUD de usuarios desarrollado en Python. Permite trabajar desde un menú de consola o, de forma opcional, desde una interfaz web local.

## Requisitos

- Python 3.10 o superior
- MySQL Server accesible desde el equipo
- Para la web: Flask (opcional)

## Configuración

Instala las dependencias de consola y crea el archivo local de configuración:

```powershell
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edita `.env` con los datos de conexión de tu servidor:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3307
DB_USER=root
DB_PASSWORD=tu_contraseña
DB_NAME=sistema_usuarios
```

Si tu cuenta MySQL no tiene contraseña, deja `DB_PASSWORD` vacío. `.env` está excluido de Git; no compartas ni publiques tus credenciales.

La aplicación crea la base de datos y la tabla `usuarios` si todavía no existen. `start_mysql.bat` puede usarse para iniciar la instancia local incluida en este proyecto; actualiza su ruta de instalación de MySQL si es diferente en tu equipo.

## Menú de consola

```powershell
python app.py
```

El menú permite agregar, listar, actualizar y eliminar registros. La eliminación solicita confirmación explícita.

## Interfaz web opcional

Instala el conjunto opcional de dependencias y ejecuta el servidor:

```powershell
python -m pip install -r requirements-web.txt
python web.py
```

Abre <http://127.0.0.1:5000>. El servidor escucha solo en la interfaz local y muestra una confirmación antes de eliminar un registro.

## Pruebas

Las pruebas unitarias no requieren un servidor MySQL:

```powershell
python -m unittest discover -s tests -v
```

## Estructura

- `app.py`: configuración, acceso a datos y funciones del menú
- `web.py`: rutas Flask de la interfaz opcional
- `templates/` y `static/`: plantilla y estilos de la interfaz web
- `tests/`: pruebas unitarias del menú y la configuración
- `.env.example`: plantilla de variables de entorno
- `requirements.txt`: dependencias de consola
- `requirements-web.txt`: dependencias opcionales de la interfaz web
- `mysql-custom.ini` y `mysql-data/`: configuración y datos de la instancia MySQL local
