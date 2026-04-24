// MongoDB initialization script
// Runs once when the container is first created
db = db.getSiblingDB('ai_tutor');

db.createCollection('users');
db.users.createIndex({ email: 1 }, { unique: true });

print('[INIT] ai_tutor database initialized');