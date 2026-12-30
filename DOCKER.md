# TaskFlow Pro local development

Start Docker Desktop. Run these commands from the project root.

```sh
python3 init_docker.py
docker compose up --build -d --wait
docker compose ps
```

The initializer creates a private root .env only if absent. Keep the file for future starts. The database volume retains its original password. The separate backend/.env belongs to native Django.

Open [the Docker app](http://127.0.0.1:5174/). The Docker database starts empty. For a regular account, open [registration](http://127.0.0.1:8002/api/auth/register/) and submit the HTML form. Sign in on port 5174 with that account. Use a private browser window to separate Django admin cookies from other localhost projects.

The native app on port 5173 continues to use the native API on 8001. Docker uses Vite on 5174 and Django on 8002. PostgreSQL and Redis stay inside the Compose network. Named volumes retain the Docker database and profile pictures. Redis is a disposable Django cache.

## Maintenance

Rebuild after source or dependency changes. Django applies migrations at startup. Run the checks with Docker running.

```sh
docker compose exec backend python manage.py test --noinput
docker compose exec frontend npm run build
docker compose logs --tail 40 backend
```

Stop the stack while keeping named volumes.

```sh
docker compose down
```

This configuration uses development servers and Django debug mode. Keep it local.
