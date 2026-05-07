# AI Tutor App – Quick Start Guide

## 1. Clone the Repository to Local environment
```bash
git clone https://github.com/naveengowda7/Adaptive-Learning-System.git
```

## 2. Open The Docker Desktop

## 3. Environment variable as .env.development
```bash
# MongoDB
MONGO_URI=mongodb://mongo:27017/ai_tutor

# JWT
JWT_SECRET=<JWT_secret_key>
JWT_EXPIRES_IN=7d

# Cerebras (not needed until Phase 4)
CEREBRAS_API_KEY=<your_cerebras_api_key>
CEREBRAS_MODEL=llama3.1-8b
CEREBRAS_BASE_URL=https://api.cerebras.ai/v1

# ML Service (internal Docker network)
ML_SERVICE_URL=http://ml-service:5000

# Sandbox (internal Docker network)
SANDBOX_URL=http://sandbox:5001

# Backend
PORT=4100
NODE_ENV=development

# Frontend
REACT_APP_API_URL=http://localhost:4100/api

```

## 4. Start the Application

```bash
docker compose --env-file .env.development up --build -d
```

## 5. Seed Initial Data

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

## 3. Done
```bash
http://localhost:3100/
```

Your app should now be up and running with all initial data loaded.

---

**Tip:** Make sure Docker is running before executing the commands.
