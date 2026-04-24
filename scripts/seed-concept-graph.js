require('dotenv').config({ path: '.env.development' });
const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27117/ai_tutor';

const concepts = [
  { conceptId: 'variables', prerequisites: [], dependents: ['data_types', 'conditionals'] },
  { conceptId: 'data_types', prerequisites: ['variables'], dependents: ['type_casting', 'lists'] },
  { conceptId: 'type_casting', prerequisites: ['data_types'], dependents: [] },
  { conceptId: 'conditionals', prerequisites: ['variables'], dependents: ['loops'] },
  { conceptId: 'boolean_logic', prerequisites: ['conditionals'], dependents: [] },
  { conceptId: 'comparison_operators', prerequisites: ['conditionals'], dependents: [] },
  { conceptId: 'for_loops', prerequisites: ['conditionals'], dependents: ['list_comprehension'] },
  { conceptId: 'while_loops', prerequisites: ['for_loops'], dependents: [] },
  { conceptId: 'range', prerequisites: ['for_loops'], dependents: [] },
  { conceptId: 'loop_control', prerequisites: ['for_loops'], dependents: [] },
  { conceptId: 'lists', prerequisites: ['data_types'], dependents: ['list_comprehension', 'list_methods', 'indexing', 'slicing'] },
  { conceptId: 'indexing', prerequisites: ['lists'], dependents: [] },
  { conceptId: 'slicing', prerequisites: ['lists'], dependents: [] },
  { conceptId: 'list_methods', prerequisites: ['lists'], dependents: [] },
  { conceptId: 'list_comprehension', prerequisites: ['lists', 'for_loops'], dependents: [] },
  { conceptId: 'dictionaries', prerequisites: ['lists'], dependents: ['dict_methods'] },
  { conceptId: 'dict_methods', prerequisites: ['dictionaries'], dependents: [] },
  { conceptId: 'sets', prerequisites: ['lists'], dependents: [] },
  { conceptId: 'key_value', prerequisites: ['dictionaries'], dependents: [] },
  { conceptId: 'functions', prerequisites: ['conditionals', 'for_loops'], dependents: ['scope', 'return_values', 'default_args'] },
  { conceptId: 'parameters', prerequisites: ['functions'], dependents: ['default_args'] },
  { conceptId: 'return_values', prerequisites: ['functions'], dependents: [] },
  { conceptId: 'scope', prerequisites: ['functions'], dependents: [] },
  { conceptId: 'default_args', prerequisites: ['parameters'], dependents: [] },
  { conceptId: 'classes', prerequisites: ['functions'], dependents: ['objects', 'methods', 'inheritance', 'encapsulation'] },
  { conceptId: 'objects', prerequisites: ['classes'], dependents: [] },
  { conceptId: 'methods', prerequisites: ['classes'], dependents: [] },
  { conceptId: 'inheritance', prerequisites: ['classes'], dependents: [] },
  { conceptId: 'encapsulation', prerequisites: ['classes'], dependents: [] },
  { conceptId: 'exceptions', prerequisites: ['functions'], dependents: ['try_except', 'raise'] },
  { conceptId: 'try_except', prerequisites: ['exceptions'], dependents: ['finally', 'custom_exceptions'] },
  { conceptId: 'raise', prerequisites: ['exceptions'], dependents: [] },
  { conceptId: 'finally', prerequisites: ['try_except'], dependents: [] },
  { conceptId: 'custom_exceptions', prerequisites: ['try_except'], dependents: [] },
  { conceptId: 'file_io', prerequisites: ['exceptions'], dependents: ['context_managers', 'read_write', 'json'] },
  { conceptId: 'context_managers', prerequisites: ['file_io'], dependents: [] },
  { conceptId: 'read_write', prerequisites: ['file_io'], dependents: [] },
  { conceptId: 'json', prerequisites: ['dictionaries', 'file_io'], dependents: [] },
];

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('[SEED] Connected to MongoDB');

    const collection = mongoose.connection.collection('conceptgraph');

    // Drop and recreate for idempotency
    await collection.deleteMany({});
    await collection.insertMany(concepts);

    console.log(`[SEED] ✓ Inserted ${concepts.length} concepts into conceptgraph`);
    process.exit(0);
  } catch (err) {
    console.error('[SEED] Failed:', err.message);
    process.exit(1);
  }
}

seed();