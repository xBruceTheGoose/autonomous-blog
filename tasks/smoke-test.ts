import { ingestionEngine } from '../lib/services/ingestion-engine';
import { contentGenerator } from '../lib/services/content-generator';
import { logger } from '../lib/utils/logger';

async function main() {
  console.log('--- SMOKE TEST START ---');

  try {
    console.log('Testing Ingestion Engine structure...');
    if (typeof ingestionEngine.run !== 'function') {
      throw new Error('ingestionEngine.run is not a function');
    }

    console.log('Testing Content Generator structure...');
    if (typeof contentGenerator.run !== 'function') {
      throw new Error('contentGenerator.run is not a function');
    }

    console.log('Engine structure verified.');
    console.log('--- SMOKE TEST PASSED ---');
  } catch (error: any) {
    console.error('--- SMOKE TEST FAILED ---', error.message);
    process.exit(1);
  }
}

main();
