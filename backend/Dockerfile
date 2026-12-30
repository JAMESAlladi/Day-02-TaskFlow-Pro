FROM python:3.14-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt requirements-docker.txt ./
RUN pip install --no-cache-dir -r requirements-docker.txt
RUN useradd -m taskflow && mkdir /app/media && chown taskflow /app/media
COPY . .
USER taskflow
CMD ["python","manage.py","runserver","0.0.0.0:8000","--noreload"]
