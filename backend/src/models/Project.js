const mongoose = require('mongoose');

const testCaseSchema = new mongoose.Schema({
  input: { type: String, required: true },
  expectedOutput: { type: String, required: true },
  description: { type: String, default: '' },
}, { _id: false });

const requirementSchema = new mongoose.Schema({
  description: { type: String, required: true },
  conceptTag: { type: String, required: true },
  required: { type: Boolean, default: true },
}, { _id: false });

const stepSchema = new mongoose.Schema({
  stepNumber: { type: Number, required: true },
  title: { type: String, required: true },    
  concept: { type: String, required: true },    
  explanation: { type: String, required: true }, 
  task: { type: String, required: true },    
  starterCode: { type: String, required: true },  
  testCases: { type: [testCaseSchema], default: [] },
  hint: { type: String, default: '' },       
  isOptional: { type: Boolean, default: false },
}, { _id: false });

const stepAttemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  stepNumber: { type: Number, required: true },
  submittedCode: { type: String, default: '' },
  passed: { type: Boolean, default: false },
  testsPassed: { type: Number, default: 0 },
  testsTotal: { type: Number, default: 0 },
  attempts: { type: Number, default: 0 },
  completedAt: { type: Date, default: null },
}, { _id: true, timestamps: true });

const attemptSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  submittedCode: { type: String, required: true },
  submittedAt: { type: Date, default: Date.now },
  testsPassed: { type: Number, default: 0 },
  testsTotal: { type: Number, default: 0 },
  correctnessScore: { type: Number, default: 0 },
  conceptUsageScore: { type: Number, default: 0 },
  codeQualityScore: { type: Number, default: 0 },
  overallScore: { type: Number, default: 0 },
  feedback: {
    summary: { type: String, default: '' },
    conceptsUsed: { type: [String], default: [] },
    conceptsMissing: { type: [String], default: [] },
    qualityNotes: { type: [String], default: [] },
    suggestions: { type: [String], default: [] },
    bktDecision: { type: String, default: '' },
  },
  passed: { type: Boolean, default: false },
  bktState: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { _id: true, timestamps: true });

const studentProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  currentStep: { type: Number, default: 1 },  
  stepsCompleted: { type: [Number], default: [] }, 
  steps: { type: [stepSchema], default: [] }, 
  stepsGeneratedAt: { type: Date, default: null },
  finalCodeSoFar: { type: String, default: '' },  
  stepAttempts: { type: [stepAttemptSchema], default: [] },
  finalAttempts: { type: [attemptSchema], default: [] },
  started: { type: Boolean, default: false },
  completed: { type: Boolean, default: false },
  startedAt: { type: Date, default: null },
  completedAt: { type: Date, default: null },
}, { _id: false });

const projectSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  difficulty: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], required: true },
  clusterName: { type: String, required: true },
  clusterConcepts: { type: [String], required: true },
  requirements: { type: [requirementSchema], default: [] },

  finalTestCases: { type: [testCaseSchema], default: [] },
  finalStarterCode: { type: String, default: '' },

  source: { type: String, enum: ['curriculum', 'ai_generated'], default: 'curriculum' },
  isActive: { type: Boolean, default: true },

  studentProgress: { type: [studentProgressSchema], default: [] },

  aiMeta: {
    generatedAt: { type: Date, default: null },
    promptVersion: { type: String, default: null },
    llmModel: { type: String, default: null },
  },
}, { timestamps: true });

projectSchema.index({ isActive: 1 });
projectSchema.index({ 'studentProgress.userId': 1 });

module.exports = mongoose.model('Project', projectSchema);