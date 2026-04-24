# AI Tutor App – Quick Start Guide

## 1. Start the Application

```bash
docker compose --env-file .env.development up --build -d
```

## 2. Seed Initial Data

### Seed Concept Graph

```bash
docker cp scripts/seed-concept-graph.js ai_tutor_backend:/app/seed-concept-graph.js
docker exec ai_tutor_backend node /app/seed-concept-graph.js
```

### Seed Modules

```bash
docker cp scripts/seed-modules.js ai_tutor_backend:/app/seed-modules.js
docker exec ai_tutor_backend node /app/seed-modules.js
```

### Seed Projects

```bash
docker cp scripts/seed-projects.js ai_tutor_backend:/app/seed-projects.js
docker exec ai_tutor_backend node /app/seed-projects.js
```

## 3. Done ✅

Your app should now be up and running with all initial data loaded.

---

**Tip:** Make sure Docker is running before executing the commands.
