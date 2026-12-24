import os

os.environ.setdefault("SECRET_KEY", "test-secret-for-import-with-32-chars")

import pytest

from app import create_app


@pytest.fixture
def app(tmp_path):
    app = create_app(
        {
            "TESTING": True,
            "SECRET_KEY": "test-secret-for-tests-with-more-than-32-chars",
            "SQLALCHEMY_DATABASE_URI": f"sqlite:///{tmp_path / 'test.db'}",
            "MIN_AGE": 18,
            "MAX_AGE": 99,
        }
    )
    yield app
    with app.app_context():
        from app import db

        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def user_form(**overrides):
    data = {"name": "Ada Lovelace", "email": "ada@example.com", "age": "36"}
    data.update(overrides)
    return data


def test_user_crud_uses_sqlalchemy(client):
    response = client.post("/users", data=user_form(), follow_redirects=True)
    assert response.status_code == 200
    assert b"User added successfully." in response.data
    assert b"Ada Lovelace" in response.data

    with client.application.app_context():
        from app import User, db

        user = db.session.scalar(db.select(User).where(User.email == "ada@example.com"))
        user_id = user.id

    response = client.post(
        f"/users/{user_id}/edit",
        data=user_form(name="Ada Byron", age="37"),
        follow_redirects=True,
    )
    assert b"User updated successfully." in response.data
    assert b"Ada Byron" in response.data

    response = client.post(f"/users/{user_id}/delete", follow_redirects=True)
    assert b"User deleted successfully." in response.data
    assert b"Ada Byron" not in response.data


@pytest.mark.parametrize(
    ("overrides", "message"),
    [
        ({"age": "17"}, "Age must be between 18 and 99."),
        ({"age": "100"}, "Age must be between 18 and 99."),
        ({"age": "not-a-number"}, "Age must be a valid whole number."),
        ({"email": "not-an-email"}, "Enter a valid email address."),
    ],
)
def test_create_rejects_invalid_user_data(client, overrides, message):
    response = client.post(
        "/users", data=user_form(**overrides), follow_redirects=True
    )
    assert message.encode() in response.data
    assert b"Ada Lovelace" not in response.data


def test_age_limits_are_rendered_from_configuration(client):
    response = client.get("/users")
    assert b'min="18" max="99"' in response.data


def test_secret_key_is_required(monkeypatch):
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError, match="SECRET_KEY must be configured"):
        create_app(
            {
                "TESTING": True,
                "SECRET_KEY": "",
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            }
        )


def test_secret_key_must_be_long_enough():
    with pytest.raises(RuntimeError, match="at least 32 characters"):
        create_app(
            {
                "TESTING": True,
                "SECRET_KEY": "short-secret",
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            }
        )


def test_debug_is_disabled():
    from app import app

    assert app.debug is False
