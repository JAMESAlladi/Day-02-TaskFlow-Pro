# TaskFlow Pro

[![TaskFlow CI](https://github.com/JAMESAlladi/Day-02-TaskFlow-Pro/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/JAMESAlladi/Day-02-TaskFlow-Pro/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-6.1-0C4B33)
![React](https://img.shields.io/badge/React-19-087EA4)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791)
![Redis](https://img.shields.io/badge/Redis-7-B72821)

TaskFlow Pro is a project management app for small teams. Assign work, move tasks through review, and see which deadlines need attention. Select a chart bar to turn a workload summary into a list of tasks you can export.

[Run locally](#run-locally) · [Product tour](#product-tour) · [Architecture](#architecture) · [API](#api) · [Tests](#tests)

![TaskFlow overview with project progress and a breakdown of 18 sample tasks](docs/screenshots/overview.png)

## Run locally

Install Git, Python 3 and Docker with Compose. Start Docker Desktop or your Docker engine, then run the following commands.

```bash
git clone https://github.com/JAMESAlladi/Day-02-TaskFlow-Pro.git
cd Day-02-TaskFlow-Pro
python3 init_docker.py
docker compose up --build -d --wait
docker compose ps
```

1. Open [registration](http://127.0.0.1:8002/api/auth/register/) and submit the HTML form with an email and password. A successful request returns **201 Created**.
2. [Sign in to TaskFlow](http://127.0.0.1:5174/) with that account. A new Docker database starts empty.
3. Choose **New project**, open the project, and select **New task**. Use **Details & comments** to assign the task to yourself.
4. Move the card to **In progress**, then open **Analytics** and select the corresponding bar.

The initializer creates a private root `.env` with local credentials. Keep it for future starts. Compose applies migrations automatically. Stop the stack with `docker compose down`. Named volumes retain database records and profile pictures. See [Docker setup and maintenance](DOCKER.md) for details.

**Development only.** The Compose setup uses Django debug mode and development servers. The Docker database is separate from any native PostgreSQL installation.

## Product tour

The screenshots show the running React interface with fictional projects and team members.

### Plan and assign work

Project owners manage tasks and add existing users by registered email. Members can read project tasks, comment, and change the status of tasks assigned to them. Removing a member clears their assignments in that project.

![Kanban board with task priorities, deadlines and assignees across four columns](docs/screenshots/kanban.png)

Drag cards between columns or use the status menu. Combine text search with priority, assignee and deadline filters. The notification bell checks for new assignments and comments every 30 seconds while the tab is visible.

### Review deadlines and workload

![Dark mode analytics showing task status, open deadlines and workload by person](docs/screenshots/analytics.png)

The completion rate is the share of currently visible tasks marked **Done**. An open task is overdue when its due date is earlier than today in UTC. Select one project or all accessible projects, then choose a bar to filter the task list and CSV export. Reports describe the current state. Historical completion dates are not recorded.

## Architecture

```mermaid
flowchart LR
    Browser[Browser] -->|Port 5174| UI[React + Vite]
    UI -->|API proxy| API[Django REST Framework]
    Browser -->|Port 8002| API
    API --> DB[(PostgreSQL)]
    API --> Cache[(Redis cache)]
    API --> Media[(Profile photos)]
```

- [Frontend](frontend/src/) uses React, Tailwind CSS and Vite. The client keeps JWTs in memory, so a full page reload requires another sign-in.
- [Backend](backend/) uses Django REST Framework and Simple JWT. Project membership determines access to tasks, comments and reports.
- [Compose](compose.yaml) runs four services. PostgreSQL and Redis are accessible inside the Compose network.

## API

Use [the local API](http://127.0.0.1:8002/api/auth/register/) on port 8002 or the frontend proxy on port 5174. All paths below start with `/api/`. Replace braces with the corresponding IDs.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `auth/register/`, `auth/login/` | Create an account or obtain access and refresh tokens |
| POST | `auth/refresh/`, `auth/logout/` | Exchange or blacklist a refresh token |
| GET, PATCH | `auth/profile/` | Read or edit your profile |
| POST | `auth/password/` | Change your password |
| GET, POST | `projects/` | List accessible projects or create one |
| GET, PATCH, DELETE | `projects/{project}/` | Read, edit or delete a project |
| POST | `projects/{project}/members/` | Add a member by email |
| DELETE | `projects/{project}/members/{user}/` | Remove a member |
| GET, POST | `projects/{project}/tasks/` | List or create tasks |
| GET, PATCH, DELETE | `projects/{project}/tasks/{task}/` | Read, update or delete a task |
| GET, POST | `projects/{project}/tasks/{task}/comments/` | Read or post comments |
| GET, PATCH | `notifications/` | Read alerts or mark them as read |
| GET | `analytics/dashboard/` | Retrieve counts and completion rate |

For protected requests, send the login response’s access token in the Authorization header. For example, with a local `ACCESS_TOKEN` variable set in your shell, retrieve the dashboard summary.

```bash
curl -fsS -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  http://127.0.0.1:8002/api/analytics/dashboard/
```

## Tests

With Docker running, execute these checks from the repository root.

```bash
docker compose exec -T backend python manage.py test --noinput
docker compose exec -T frontend npm run lint -- src vite.config.js
docker compose exec -T frontend npm run build
```

[TaskFlow CI](.github/workflows/ci.yml) runs on pushes and pull requests to `main`. It checks service health, migrations, Django tests, frontend lint and build, Redis connectivity and anonymous access rejection at the API proxy.

For the separate [Playwright browser test](frontend/tests/dashboard.spec.js), install Node.js 24 and Google Chrome. The test uses simulated API responses. Start Vite in one terminal.

```bash
cd frontend
npm ci
npm run dev -- --strictPort
```

In a second terminal, run `npx playwright test` from `frontend/`. The test expects the frontend at `http://127.0.0.1:5173/`.
