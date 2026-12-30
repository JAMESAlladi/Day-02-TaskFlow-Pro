#!/bin/sh
set -eu
export DJANGO_SETTINGS_MODULE=config.production
python manage.py collectstatic --noinput --verbosity 0
python manage.py migrate --noinput
exec gunicorn config.wsgi:application --bind "0.0.0.0:${PORT:-10000}" --workers 1 --threads 2 --timeout 90
