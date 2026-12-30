from decouple import config
from .settings import *  # noqa: F403

DEBUG = False
ALLOWED_HOSTS = [config("RENDER_EXTERNAL_HOSTNAME")]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 3600
DATABASES["default"]["OPTIONS"] = {"sslmode": "require", "connect_timeout": 10}
DATABASES["default"]["CONN_MAX_AGE"] = 0
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MIDDLEWARE = list(MIDDLEWARE)
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
CORS_ALLOWED_ORIGINS = [config("FRONTEND_ORIGIN")] if config("FRONTEND_ORIGIN", default="") else []
STORAGES = {
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
    "default": {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            "endpoint_url": config("S3_ENDPOINT"),
            "access_key": config("S3_ACCESS_KEY"),
            "secret_key": config("S3_SECRET_KEY"),
            "region_name": config("S3_REGION", default="eu-west-1"),
            "bucket_name": "avatars",
            "addressing_style": "path",
            "signature_version": "s3v4",
            "file_overwrite": False,
        },
    },
}

# No schema endpoint is published by the deployed API.
INSTALLED_APPS = [app for app in INSTALLED_APPS if app != "drf_spectacular"]
MAILERS = {"default": {"BACKEND": "django.core.mail.backends.smtp.EmailBackend"}}
RESET_ORIGIN = config("FRONTEND_ORIGIN", default="").rstrip("/")
