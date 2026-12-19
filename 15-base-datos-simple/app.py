import os
import re
from collections.abc import Callable, Mapping
from typing import Any

import pymysql
from dotenv import load_dotenv
from pymysql.cursors import DictCursor

load_dotenv()


def obtener_configuracion_db(
    entorno: Mapping[str, str] | None = None,
) -> dict[str, Any]:
    valores = os.environ if entorno is None else entorno
    usuario = valores.get("DB_USER")
    contrasena = valores.get("DB_PASSWORD")
    if usuario is None or contrasena is None:
        raise ValueError(
            "Configura DB_USER y DB_PASSWORD en el archivo .env antes de iniciar."
        )

    nombre = valores.get("DB_NAME", "sistema_usuarios")
    if not re.fullmatch(r"[A-Za-z0-9_]+", nombre):
        raise ValueError("DB_NAME solo puede contener letras, números y guiones bajos.")

    try:
        puerto = int(valores.get("DB_PORT", "3307"))
    except ValueError as exc:
        raise ValueError("DB_PORT debe ser un número entero.") from exc
    if not 1 <= puerto <= 65535:
        raise ValueError("DB_PORT debe estar entre 1 y 65535.")

    return {
        "host": valores.get("DB_HOST", "127.0.0.1"),
        "port": puerto,
        "user": usuario,
        "password": contrasena,
        "database": nombre,
        "charset": "utf8mb4",
        "autocommit": True,
    }


def conectar_db() -> pymysql.connections.Connection:
    return pymysql.connect(**obtener_configuracion_db())


def crear_base_y_tabla() -> None:
    configuracion = obtener_configuracion_db()
    conexion = pymysql.connect(
        host=configuracion["host"],
        port=configuracion["port"],
        user=configuracion["user"],
        password=configuracion["password"],
        charset=configuracion["charset"],
        autocommit=True,
    )
    try:
        with conexion.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{configuracion['database']}` "
                "CHARACTER SET utf8mb4"
            )
    finally:
        conexion.close()

    conexion = conectar_db()
    try:
        with conexion.cursor() as cursor:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS usuarios (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    nombre VARCHAR(100) NOT NULL,
                    email VARCHAR(150) NOT NULL UNIQUE,
                    edad INT NOT NULL
                )
                """
            )
    finally:
        conexion.close()


def agregar_usuario(nombre: str, email: str, edad: int) -> None:
    conexion = conectar_db()
    try:
        with conexion.cursor() as cursor:
            cursor.execute(
                "INSERT INTO usuarios (nombre, email, edad) VALUES (%s, %s, %s)",
                (nombre, email, edad),
            )
    finally:
        conexion.close()


def listar_usuarios() -> list[dict[str, Any]]:
    conexion = conectar_db()
    try:
        with conexion.cursor(DictCursor) as cursor:
            cursor.execute("SELECT id, nombre, email, edad FROM usuarios ORDER BY id")
            return cursor.fetchall()
    finally:
        conexion.close()


def buscar_usuario_por_id(usuario_id: int) -> dict[str, Any] | None:
    conexion = conectar_db()
    try:
        with conexion.cursor(DictCursor) as cursor:
            cursor.execute(
                "SELECT id, nombre, email, edad FROM usuarios WHERE id = %s",
                (usuario_id,),
            )
            return cursor.fetchone()
    finally:
        conexion.close()


def actualizar_usuario(
    usuario_id: int, nombre: str, email: str, edad: int
) -> bool:
    conexion = conectar_db()
    try:
        with conexion.cursor() as cursor:
            cursor.execute(
                "UPDATE usuarios SET nombre = %s, email = %s, edad = %s WHERE id = %s",
                (nombre, email, edad, usuario_id),
            )
            return cursor.rowcount > 0
    finally:
        conexion.close()


def eliminar_usuario(usuario_id: int) -> bool:
    conexion = conectar_db()
    try:
        with conexion.cursor() as cursor:
            cursor.execute("DELETE FROM usuarios WHERE id = %s", (usuario_id,))
            return cursor.rowcount > 0
    finally:
        conexion.close()


def mostrar_menu(escribir: Callable[[str], None] = print) -> None:
    escribir("\n=== Gestor de usuarios (MySQL) ===")
    escribir("1. Agregar usuario")
    escribir("2. Ver usuarios")
    escribir("3. Actualizar usuario")
    escribir("4. Eliminar usuario")
    escribir("5. Salir")


def leer_entero(
    mensaje: str,
    leer: Callable[[str], str] = input,
    escribir: Callable[[str], None] = print,
    minimo: int | None = None,
) -> int:
    while True:
        try:
            valor = int(leer(mensaje))
            if minimo is not None and valor < minimo:
                escribir(f"Ingrese un número mayor o igual a {minimo}.")
                continue
            return valor
        except ValueError:
            escribir("Ingrese un número válido.")


def confirmar_eliminacion(
    nombre: str,
    leer: Callable[[str], str] = input,
) -> bool:
    return leer(f"¿Seguro que deseas eliminar a {nombre}? (s/n): ").strip().lower() == "s"


def leer_edad_actualizada(
    edad_actual: int,
    leer: Callable[[str], str],
    escribir: Callable[[str], None],
) -> int:
    while True:
        valor = leer(f"Nueva edad ({edad_actual}): ").strip()
        if not valor:
            return edad_actual
        try:
            edad = int(valor)
        except ValueError:
            escribir("Ingrese un número válido.")
            continue
        if edad < 0:
            escribir("Ingrese un número mayor o igual a 0.")
            continue
        return edad


def menu_principal(
    leer: Callable[[str], str] = input,
    escribir: Callable[[str], None] = print,
) -> None:
    while True:
        mostrar_menu(escribir)
        opcion = leer("Seleccione una opción: ").strip()

        if opcion == "1":
            nombre = leer("Nombre: ").strip()
            email = leer("Email: ").strip()
            edad = leer_entero("Edad: ", leer, escribir, minimo=0)
            if not nombre or not email:
                escribir("Nombre y email no pueden quedar vacíos.")
                continue
            try:
                agregar_usuario(nombre, email, edad)
                escribir("Usuario agregado correctamente.")
            except pymysql.MySQLError as exc:
                escribir(f"No se pudo guardar el usuario: {exc}")

        elif opcion == "2":
            try:
                usuarios = listar_usuarios()
            except pymysql.MySQLError as exc:
                escribir(f"No se pudieron consultar los usuarios: {exc}")
                continue
            if not usuarios:
                escribir("No hay usuarios registrados.")
                continue
            escribir("\nUsuarios:")
            for usuario in usuarios:
                escribir(
                    f"ID: {usuario['id']} | Nombre: {usuario['nombre']} | "
                    f"Email: {usuario['email']} | Edad: {usuario['edad']}"
                )

        elif opcion == "3":
            usuario_id = leer_entero("ID del usuario a actualizar: ", leer, escribir, 1)
            try:
                usuario = buscar_usuario_por_id(usuario_id)
                if usuario is None:
                    escribir("Usuario no encontrado.")
                    continue
                nuevo_nombre = (
                    leer(f"Nuevo nombre ({usuario['nombre']}): ").strip()
                    or usuario["nombre"]
                )
                nuevo_email = (
                    leer(f"Nuevo email ({usuario['email']}): ").strip()
                    or usuario["email"]
                )
                nueva_edad = leer_edad_actualizada(
                    usuario["edad"],
                    leer,
                    escribir,
                )
                actualizado = actualizar_usuario(
                    usuario_id, nuevo_nombre, nuevo_email, nueva_edad
                )
                escribir(
                    "Usuario actualizado correctamente."
                    if actualizado
                    else "No se pudo actualizar el usuario."
                )
            except pymysql.MySQLError as exc:
                escribir(f"No se pudo actualizar el usuario: {exc}")

        elif opcion == "4":
            usuario_id = leer_entero("ID del usuario a eliminar: ", leer, escribir, 1)
            try:
                usuario = buscar_usuario_por_id(usuario_id)
                if usuario is None:
                    escribir("Usuario no encontrado.")
                    continue
                if not confirmar_eliminacion(usuario["nombre"], leer):
                    escribir("Eliminación cancelada.")
                    continue
                if eliminar_usuario(usuario_id):
                    escribir("Usuario eliminado.")
                else:
                    escribir("No se pudo eliminar el usuario.")
            except pymysql.MySQLError as exc:
                escribir(f"No se pudo eliminar el usuario: {exc}")

        elif opcion == "5":
            escribir("¡Hasta luego!")
            return
        else:
            escribir("Opción inválida. Intente otra vez.")


def main() -> None:
    try:
        crear_base_y_tabla()
    except (pymysql.MySQLError, ValueError) as exc:
        print(f"No se pudo preparar la base de datos: {exc}")
        print("Revisa el archivo .env y confirma que MySQL esté ejecutándose.")
        return
    menu_principal()


if __name__ == "__main__":
    main()
