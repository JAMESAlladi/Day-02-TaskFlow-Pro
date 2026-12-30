FROM python:3.14-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt requirements-docker.txt ./
RUN pip install --no-cache-dir -r requirements-docker.txt
RUN useradd -m taskflow && mkdir /app/media /app/staticfiles && chown taskflow /app/media /app/staticfiles
COPY . .
USER taskflow
CMD ["sh", "config/start.sh"]
