import unittest
from unittest.mock import patch

import app


class ConfiguracionTests(unittest.TestCase):
    def test_lee_credenciales_y_puerto_desde_entorno(self):
        configuracion = app.obtener_configuracion_db(
            {
                "DB_HOST": "db.local",
                "DB_PORT": "3308",
                "DB_USER": "estudiante",
                "DB_PASSWORD": "clave-de-prueba",
                "DB_NAME": "usuarios_demo",
            }
        )

        self.assertEqual(configuracion["host"], "db.local")
        self.assertEqual(configuracion["port"], 3308)
        self.assertEqual(configuracion["user"], "estudiante")
        self.assertEqual(configuracion["password"], "clave-de-prueba")
        self.assertEqual(configuracion["database"], "usuarios_demo")

    def test_rechaza_nombre_de_base_de_datos_con_sql(self):
        with self.assertRaises(ValueError):
            app.obtener_configuracion_db(
                {"DB_USER": "root", "DB_PASSWORD": "", "DB_NAME": "users; DROP"}
            )

    def test_exige_credenciales_de_entorno(self):
        with self.assertRaisesRegex(ValueError, "DB_USER y DB_PASSWORD"):
            app.obtener_configuracion_db({})


class MenuTests(unittest.TestCase):
    def test_leer_entero_reintenta_y_valida_minimo(self):
        respuestas = iter(("no es número", "-1", "3"))
        mensajes = []
        valor = app.leer_entero(
            "Edad: ",
            leer=lambda _: next(respuestas),
            escribir=mensajes.append,
            minimo=0,
        )

        self.assertEqual(valor, 3)
        self.assertEqual(len(mensajes), 2)

    def test_actualizar_edad_rechaza_valores_invalidos_y_acepta_edad_actual(self):
        respuestas = iter(("texto", "-2", ""))
        mensajes = []

        edad = app.leer_edad_actualizada(
            30,
            leer=lambda _: next(respuestas),
            escribir=mensajes.append,
        )

        self.assertEqual(edad, 30)
        self.assertEqual(len(mensajes), 2)

    def test_cancelar_eliminacion_no_borra_usuario(self):
        respuestas = iter(("4", "12", "n", "5"))
        mensajes = []
        usuario = {"id": 12, "nombre": "Ada", "email": "ada@example.com", "edad": 30}
        with (
            patch("app.buscar_usuario_por_id", return_value=usuario),
            patch("app.eliminar_usuario") as eliminar,
        ):
            app.menu_principal(
                leer=lambda _: next(respuestas),
                escribir=mensajes.append,
            )

        eliminar.assert_not_called()
        self.assertIn("Eliminación cancelada.", mensajes)

    def test_menu_finaliza_con_opcion_salir(self):
        respuestas = iter(("5",))
        mensajes = []

        app.menu_principal(leer=lambda _: next(respuestas), escribir=mensajes.append)

        self.assertIn("¡Hasta luego!", mensajes)


if __name__ == "__main__":
    unittest.main()
