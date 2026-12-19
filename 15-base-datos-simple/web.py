import os
import secrets

from flask import Flask, flash, redirect, render_template, request, url_for
import pymysql

from app import (
    actualizar_usuario,
    agregar_usuario,
    buscar_usuario_por_id,
    crear_base_y_tabla,
    eliminar_usuario,
    listar_usuarios,
)

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32)


def validar_formulario() -> tuple[str, str, int] | None:
    nombre = request.form.get("nombre", "").strip()
    email = request.form.get("email", "").strip()
    try:
        edad = int(request.form.get("edad", ""))
    except ValueError:
        flash("La edad debe ser un número entero.", "error")
        return None
    if not nombre or not email:
        flash("Nombre y email no pueden quedar vacíos.", "error")
        return None
    if edad < 0:
        flash("La edad no puede ser negativa.", "error")
        return None
    return nombre, email, edad


@app.get("/")
def inicio():
    try:
        usuarios = listar_usuarios()
    except (pymysql.MySQLError, ValueError):
        app.logger.exception("No se pudieron consultar los usuarios")
        usuarios = []
        flash("No se pudo conectar con la base de datos. Revisa la configuración.", "error")
    return render_template("index.html", usuarios=usuarios, usuario_edicion=None)


@app.post("/usuarios")
def crear_usuario():
    datos = validar_formulario()
    if datos is not None:
        try:
            agregar_usuario(*datos)
            flash("Usuario agregado correctamente.", "success")
        except (pymysql.MySQLError, ValueError):
            app.logger.exception("No se pudo guardar el usuario")
            flash("No se pudo guardar el usuario. Revisa que el email no esté duplicado.", "error")
    return redirect(url_for("inicio"))


@app.get("/usuarios/<int:usuario_id>/editar")
def formulario_edicion(usuario_id: int):
    try:
        usuario = buscar_usuario_por_id(usuario_id)
    except (pymysql.MySQLError, ValueError):
        app.logger.exception("No se pudo consultar el usuario para editarlo")
        flash("No se pudo conectar con la base de datos.", "error")
        return redirect(url_for("inicio"))
    if usuario is None:
        flash("Usuario no encontrado.", "error")
        return redirect(url_for("inicio"))
    try:
        usuarios = listar_usuarios()
    except (pymysql.MySQLError, ValueError):
        app.logger.exception("No se pudieron consultar los usuarios")
        usuarios = []
        flash("No se pudo conectar con la base de datos.", "error")
    return render_template(
        "index.html", usuarios=usuarios, usuario_edicion=usuario
    )


@app.post("/usuarios/<int:usuario_id>/editar")
def guardar_edicion(usuario_id: int):
    datos = validar_formulario()
    if datos is not None:
        try:
            if actualizar_usuario(usuario_id, *datos):
                flash("Usuario actualizado correctamente.", "success")
            else:
                flash("Usuario no encontrado.", "error")
        except (pymysql.MySQLError, ValueError):
            app.logger.exception("No se pudo actualizar el usuario")
            flash("No se pudo actualizar el usuario. Revisa que el email no esté duplicado.", "error")
    return redirect(url_for("inicio"))


@app.post("/usuarios/<int:usuario_id>/eliminar")
def borrar_usuario(usuario_id: int):
    try:
        if eliminar_usuario(usuario_id):
            flash("Usuario eliminado.", "success")
        else:
            flash("Usuario no encontrado.", "error")
    except (pymysql.MySQLError, ValueError):
        app.logger.exception("No se pudo eliminar el usuario")
        flash("No se pudo eliminar el usuario.", "error")
    return redirect(url_for("inicio"))


if __name__ == "__main__":
    try:
        crear_base_y_tabla()
    except (pymysql.MySQLError, ValueError):
        app.logger.exception("No se pudo preparar la base de datos")
        raise SystemExit("Revisa el archivo .env y confirma que MySQL esté ejecutándose.")
    app.run(host="127.0.0.1", port=5000, debug=False)
