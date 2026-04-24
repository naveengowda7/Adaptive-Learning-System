const mongoose = require('mongoose');

const conceptMasterySchema = new mongoose.Schema({
  conceptId: { type: String, required: true },
  masteryScore: { type: Number, default: 0.0, min: 0, max: 1 },  
  attempts: { type: Number, default: 0 },
  correctCount: { type: Number, default: 0 },
  lastAttemptedAt: { type: Date, default: null },
}, { _id: false });

const moduleSessionSchema = new mongoose.Schema({
  moduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Module', required: true },
  status: { type: String, enum: ['not_started', 'in_progress', 'completed'], default: 'not_started' },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
  quizScore: { type: Number, default: null },  
  quizAttempts: { type: Number, default: 0 },
  codeAttempts: { type: Number, default: 0 },
  codePassed: { type: Number, default: 0 },
  timeSpentSecs: { type: Number, default: 0 },
}, { _id: false });

const userProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    currentPath: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Module' }],
      default: [],
    },
    currentPathIndex: {
      type: Number,
      default: 0,
    },
    conceptMastery: {
      type: [conceptMasterySchema],
      default: [],
    },
    moduleSessions: {
      type: [moduleSessionSchema],
      default: [],
    },
    stats: {
      totalModulesCompleted: { type: Number, default: 0 },
      totalQuizzesTaken: { type: Number, default: 0 },
      totalTimeSpentSecs: { type: Number, default: 0 },
      streakDays: { type: Number, default: 0 },
      lastActiveAt: { type: Date, default: null },
      overallMastery: { type: Number, default: 0.0 },
    },
    pathGeneratedAt: { type: Date, default: null },
    pathType: { type: String, enum: ['initial', 'adaptive'], default: 'initial' },
  },
  { timestamps: true }
);

userProgressSchema.index({ userId: 1 }, { unique: true });


userProgressSchema.methods.updateConceptMastery = function (conceptId, correct) {
  const ALPHA = 0.3;
  let entry = this.conceptMastery.find(c => c.conceptId === conceptId);
  if (!entry) {
    this.conceptMastery.push({ conceptId, masteryScore: 0, attempts: 0, correctCount: 0 });
    entry = this.conceptMastery[this.conceptMastery.length - 1];
  }
  const result = correct ? 1 : 0;
  entry.masteryScore = +(ALPHA * result + (1 - ALPHA) * entry.masteryScore).toFixed(4);
  entry.attempts += 1;
  entry.correctCount += correct ? 1 : 0;
  entry.lastAttemptedAt = new Date();
  this._recalcOverallMastery();
};

userProgressSchema.methods._recalcOverallMastery = function () {
  const scores = this.conceptMastery.map(c => c.masteryScore);
  if (scores.length === 0) { this.stats.overallMastery = 0; return; }
  this.stats.overallMastery = +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(4);
};

module.exports = mongoose.model('UserProgress', userProgressSchema);