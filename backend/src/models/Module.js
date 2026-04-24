const mongoose = require('mongoose');

const contentBlockSchema = new mongoose.Schema({
  type: { type: String, enum: ['explanation', 'example', 'visualization'], required: true },
  text: { type: String, default: null },
  code: { type: String, default: null },
  explanation: { type: String, default: null },
}, { _id: false });

const quizQuestionSchema = new mongoose.Schema({
  question: { type: String, required: true },
  options: { type: [String], validate: v => v.length === 4 },
  correctAnswer: { type: String, required: true },
  conceptTag: { type: String, required: true },
  difficulty: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], required: true },
}, { _id: false });

const testCaseSchema = new mongoose.Schema({
  input: { type: String, required: true },
  expectedOutput: { type: String, required: true },
}, { _id: false });

const codingProblemSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  starterCode: { type: String, required: true },
  testCases: { type: [testCaseSchema], validate: v => v.length > 0 },
  conceptTag: { type: String, required: true },
  difficulty: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], required: true },
}, { _id: false });

const moduleSchema = new mongoose.Schema(
  {
    moduleTitle: {
      type: String,
      required: [true, 'Module title is required'],
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['EASY', 'MEDIUM', 'HARD'],
      required: true,
    },
    pedagogyType: {
      type: String,
      enum: ['content', 'query', 'project'],
      required: true,
    },
    source: {
      type: String,
      enum: ['curriculum', 'ai_generated', 'ai_remedial'],
      default: 'curriculum',
      immutable: true,
    },
    remedialType: {
      type: String,
      enum: ['theory', 'coding', null],
      default: null,
    },
    concepts: {
      type: [String],
      required: true,
      validate: {
        validator: v => v.length > 0,
        message: 'At least one concept is required',
      },
    },
    contentBlocks: { type: [contentBlockSchema], default: [] },
    quiz: { type: [quizQuestionSchema], default: [] },
    codingProblems: { type: [codingProblemSchema], default: [] },
    aiMeta: {
      generatedAt: { type: Date, default: null },
      promptVersion: { type: String, default: null },
      validatedAt: { type: Date, default: null },
      llmModel: { type: String, default: null },
    },
    isActive: { type: Boolean, default: true },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

moduleSchema.index({ pedagogyType: 1, isActive: 1 });
moduleSchema.index({ concepts: 1 });

module.exports = mongoose.model('Module', moduleSchema);