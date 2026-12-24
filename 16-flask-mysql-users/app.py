import os
import re

from dotenv import load_dotenv
from flask import Flask, current_app, flash, redirect, render_template, request, url_for
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL, make_url

db = SQLAlchemy()
EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    age = db.Column(db.Integer, nullable=False)
    created_at = db.Column(db.DateTime, server_default=db.func.current_timestamp())


def build_database_uri():
    return URL.create(
        "mysql+pymysql",
        username=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        database=os.getenv("MYSQL_DATABASE", "flask_users_db"),
    ).render_as_string(hide_password=False)


def initialize_database(app):
    database_url = make_url(app.config["SQLALCHEMY_DATABASE_URI"])
    if database_url.get_backend_name() == "mysql":
        server_engine = create_engine(database_url.set(database=None))
        try:
            database_name = server_engine.dialect.identifier_preparer.quote(
                database_url.database
            )
            with server_engine.begin() as connection:
                connection.execute(
                    text(f"CREATE DATABASE IF NOT EXISTS {database_name}")
                )
        finally:
            server_engine.dispose()

    with app.app_context():
        db.create_all()


def validate_user_form(form, min_age, max_age):
    name = form.get("name", "").strip()
    email = form.get("email", "").strip()
    age_raw = form.get("age", "").strip()

    if not name or not email or not age_raw:
        return None, "Name, email and age are required."
    if len(name) > 100:
        return None, "Name must be 100 characters or fewer."
    if len(email) > 150 or not EMAIL_PATTERN.fullmatch(email):
        return None, "Enter a valid email address."

    try:
        age = int(age_raw)
    except ValueError:
        return None, "Age must be a valid whole number."
    if not min_age <= age <= max_age:
        return None, f"Age must be between {min_age} and {max_age}."

    return {"name": name, "email": email, "age": age}, None


def read_users():
    return db.session.scalars(db.select(User).order_by(User.id.desc())).all()


def get_user_by_id(user_id):
    return db.session.get(User, user_id)


def create_user(name, email, age):
    db.session.add(User(name=name, email=email, age=age))
    db.session.commit()


def update_user(user_id, name, email, age):
    user = get_user_by_id(user_id)
    if user is None:
        return False
    user.name = name
    user.email = email
    user.age = age
    db.session.commit()
    return True


def delete_user(user_id):
    user = get_user_by_id(user_id)
    if user is None:
        return False
    db.session.delete(user)
    db.session.commit()
    return True


def create_app(test_config=None):
    load_dotenv()
    if test_config is not None and "SECRET_KEY" in test_config:
        secret_key = test_config["SECRET_KEY"]
    else:
        secret_key = os.getenv("SECRET_KEY")
    if not isinstance(secret_key, str) or len(secret_key) < 32:
        raise RuntimeError(
            "SECRET_KEY must be configured with a random secret of at least 32 characters."
        )

    app = Flask(__name__)
    app.config.from_mapping(
        SECRET_KEY=secret_key,
        SQLALCHEMY_DATABASE_URI=build_database_uri(),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        MIN_AGE=int(os.getenv("MIN_AGE", "1")),
        MAX_AGE=int(os.getenv("MAX_AGE", "120")),
        DB_AVAILABLE=False,
        AUTO_CREATE_DB=True,
    )
    if test_config is not None:
        app.config.update(test_config)
    if app.config["MIN_AGE"] > app.config["MAX_AGE"]:
        raise ValueError("MIN_AGE cannot be greater than MAX_AGE.")

    db.init_app(app)
    if app.config["AUTO_CREATE_DB"]:
        try:
            initialize_database(app)
            app.config["DB_AVAILABLE"] = True
        except Exception as exc:  # pragma: no cover - requires a database outage
            app.logger.warning("Database is unavailable: %s", exc)

    @app.route("/")
    def index():
        return redirect(url_for("users"))

    @app.route("/users", methods=["GET", "POST"])
    def users():
        if request.method == "POST":
            user_data, error = validate_user_form(
                request.form, current_app.config["MIN_AGE"], current_app.config["MAX_AGE"]
            )
            if error:
                flash(error, "error")
                return redirect(url_for("users"))
            if not current_app.config["DB_AVAILABLE"]:
                flash(
                    "MySQL is not reachable right now. Start the database and try again.",
                    "warning",
                )
                return redirect(url_for("users"))

            try:
                create_user(**user_data)
                flash("User added successfully.", "success")
            except Exception as exc:  # pragma: no cover - database errors
                db.session.rollback()
                flash(f"Could not save user: {exc}", "error")
            return redirect(url_for("users"))

        user_list = []
        if current_app.config["DB_AVAILABLE"]:
            try:
                user_list = read_users()
            except Exception as exc:  # pragma: no cover - database errors
                db.session.rollback()
                flash(f"Unable to read users: {exc}", "error")

        return render_template(
            "users.html",
            users=user_list,
            db_available=current_app.config["DB_AVAILABLE"],
            min_age=current_app.config["MIN_AGE"],
            max_age=current_app.config["MAX_AGE"],
        )

    @app.route("/users/<int:user_id>/edit", methods=["GET", "POST"])
    def edit_user(user_id):
        if request.method == "POST":
            if not current_app.config["DB_AVAILABLE"]:
                flash(
                    "MySQL is not reachable right now. Start the database and try again.",
                    "warning",
                )
                return redirect(url_for("users"))

            user_data, error = validate_user_form(
                request.form, current_app.config["MIN_AGE"], current_app.config["MAX_AGE"]
            )
            if error:
                flash(error, "error")
                return redirect(url_for("edit_user", user_id=user_id))

            try:
                if update_user(user_id, **user_data):
                    flash("User updated successfully.", "success")
                else:
                    flash("User not found.", "error")
            except Exception as exc:  # pragma: no cover - database errors
                db.session.rollback()
                flash(f"Could not update user: {exc}", "error")
            return redirect(url_for("users"))

        user = None
        if current_app.config["DB_AVAILABLE"]:
            try:
                user = get_user_by_id(user_id)
            except Exception as exc:  # pragma: no cover - database errors
                db.session.rollback()
                flash(f"Could not load user: {exc}", "error")
        return render_template(
            "edit_user.html",
            user=user,
            db_available=current_app.config["DB_AVAILABLE"],
            min_age=current_app.config["MIN_AGE"],
            max_age=current_app.config["MAX_AGE"],
        )

    @app.route("/users/<int:user_id>/delete", methods=["POST"])
    def delete_user_route(user_id):
        if not current_app.config["DB_AVAILABLE"]:
            flash(
                "MySQL is not reachable right now. Start the database and try again.",
                "warning",
            )
            return redirect(url_for("users"))

        try:
            if delete_user(user_id):
                flash("User deleted successfully.", "success")
            else:
                flash("User not found.", "error")
        except Exception as exc:  # pragma: no cover - database errors
            db.session.rollback()
            flash(f"Could not delete user: {exc}", "error")
        return redirect(url_for("users"))

    return app


app = create_app()


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.getenv("PORT", "5000")),
        debug=False,
    )
