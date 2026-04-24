
require('dotenv').config({ path: '../.env.development' });
const mongoose = require('mongoose');
const Project  = require('./src/models/Project');

const CAPSTONE = {
  title:       'Student Record System',
  clusterName: 'Full Python Capstone',
  difficulty:  'MEDIUM',

  clusterConcepts: [
    'variables', 'data_types', 'type_casting',
    'conditionals', 'boolean_logic', 'comparison_operators',
    'for_loops', 'while_loops', 'range', 'loop_control',
    'lists', 'indexing', 'slicing', 'list_methods', 'list_comprehension',
    'dictionaries', 'dict_methods', 'sets', 'key_value',
    'functions', 'parameters', 'return_values', 'scope', 'default_args',
    'classes', 'objects', 'methods', 'inheritance', 'encapsulation',
    'exceptions', 'try_except', 'raise', 'finally', 'custom_exceptions',
    'file_io', 'context_managers', 'read_write', 'json',
  ],

  description: `Build a complete Student Record System from scratch.

You will build this system one step at a time — each step introduces a new 
Python concept and adds it to the same growing codebase.

By the end you will have a fully working system that can:
  - Store and manage student records (name, age, grades, subjects)
  - Calculate averages, find top students, filter by grade
  - Support a Student class with full OOP design
  - Handle all errors gracefully with custom exceptions
  - Save and load all records from a JSON file
  - Provide a menu-driven interface for all operations

This project covers every Python concept in the curriculum.
Complete it and you will be able to build real programs independently.`,

  requirements: [
    { description: 'Use variables and correct data types for student fields', conceptTag: 'variables',          required: true },
    { description: 'Use type casting when reading/converting data',           conceptTag: 'type_casting',        required: true },
    { description: 'Use conditionals for grade checking and menu logic',      conceptTag: 'conditionals',        required: true },
    { description: 'Use for loops to iterate over records',                   conceptTag: 'for_loops',           required: true },
    { description: 'Use while loop for main menu',                            conceptTag: 'while_loops',         required: true },
    { description: 'Store student records in lists',                          conceptTag: 'lists',               required: true },
    { description: 'Use dictionaries to represent student data',              conceptTag: 'dictionaries',        required: true },
    { description: 'Write functions for all operations',                      conceptTag: 'functions',           required: true },
    { description: 'All functions must use return statements',                conceptTag: 'return_values',       required: true },
    { description: 'Create a Student class with attributes and methods',      conceptTag: 'classes',             required: true },
    { description: 'Use inheritance for different student types',             conceptTag: 'inheritance',         required: true },
    { description: 'Handle all errors with try/except',                       conceptTag: 'try_except',          required: true },
    { description: 'Create custom exception classes',                         conceptTag: 'custom_exceptions',   required: true },
    { description: 'Save and load records using JSON file I/O',              conceptTag: 'file_io',             required: true },
  ],

  finalTestCases: [
    {
      input: `add_student([], "Alice", 20, [85, 90, 78])`,
      expectedOutput: `[{'name': 'Alice', 'age': 20, 'grades': [85, 90, 78]}]`,
      description: 'Add student to list',
    },
    {
      input: `get_average({'name': 'Bob', 'grades': [70, 80, 90]})`,
      expectedOutput: '80.0',
      description: 'Calculate average grade',
    },
    {
      input: `get_letter_grade(85)`,
      expectedOutput: 'B',
      description: 'Get letter grade',
    },
    {
      input: `top_student([{'name': 'Alice', 'grades': [90, 95]}, {'name': 'Bob', 'grades': [70, 75]}])`,
      expectedOutput: 'Alice',
      description: 'Find top student',
    },
    {
      input: `filter_by_grade([{'name': 'Alice', 'grades': [90]}, {'name': 'Bob', 'grades': [55]}], 'pass')`,
      expectedOutput: `['Alice']`,
      description: 'Filter passing students',
    },
  ],

  finalStarterCode: `# Student Record System — Final Assembly
# Bring together everything you've built across all steps

students = []

def add_student(students_list, name, age, grades):
    # TODO: add student dict to list and return updated list
    pass

def get_average(student):
    # TODO: return average of student's grades
    pass

def get_letter_grade(average):
    # TODO: return A/B/C/D/F based on average
    pass

def top_student(students_list):
    # TODO: return name of student with highest average
    pass

def filter_by_grade(students_list, category):
    # category: 'pass' (avg >= 50) or 'fail' (avg < 50)
    # TODO: return list of names matching category
    pass
`,
};

async function seed() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27117/ai_tutor');
  console.log('[DB] Connected');

  const deleted = await Project.deleteMany({});
  console.log(`[SEED] Cleared ${deleted.deletedCount} existing projects`);

  await Project.create({ ...CAPSTONE, source: 'curriculum', isActive: true });
  console.log(`[SEED] ✓ Seeded capstone: "${CAPSTONE.title}"`);
  console.log(`[SEED] Covers ${CAPSTONE.clusterConcepts.length} concepts`);
  console.log(`[SEED] Done`);

  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });