// lib/services/orchestrator.ts
import { ingestionEngine } from './ingestion-engine';
import { contentGenerator } from './content-generator';
import { redis } from '../redis';
import { logger } from '../utils/logger';

const LOCK_KEY = 'autonomous-blog:orchestration-lock';
const LOCK_TTL = 900;

class MasterOrchestrator {
  async run(force = false): Promise<any> {
    logger.info('Starting orchestration run', { force });

    const lockAcquired = force 
      ? await this.forceAcquireLock()
      : await this.acquireLock();
    
    if (!lockAcquired) {
      logger.warn('Could not acquire orchestration lock, another run might be in progress');
      return { lockAcquired: false, ingestion: {}, generation: {} };
    }
    
    try {
      const ingestion = await ingestionEngine.run();
      const generation = await contentGenerator.run();
      
      logger.info('Orchestration run completed successfully');
      return { lockAcquired, ingestion, generation };
    } catch (error: any) {
      logger.error('Orchestration run failed', { error: error.message });
      return { lockAcquired, error: error.message };
    } finally {
      if (!force) {
        await this.releaseLock();
      }
    }
  }
  
  async getLockStatus(): Promise<{ locked: boolean; holder?: string; ttl?: number }> {
    const holder = await redis.get(LOCK_KEY);
    if (!holder) return { locked: false };
    
    return { locked: true, holder: holder as string };
  }
  
  private async acquireLock(): Promise<boolean> {
    try {
      // Use Upstash Redis atomic SET with nx and ex (lowercase as per library docs)
      const result = await redis.set(LOCK_KEY, Date.now().toString(), {
        nx: true,
        ex: LOCK_TTL,
      });
      return !!result;
    } catch (error: any) {
      logger.error('Failed to acquire lock', { error: error.message });
      return false;
    }
  }
  
  private async forceAcquireLock(): Promise<boolean> {
    try {
      await redis.set(LOCK_KEY, `forced-${Date.now()}`);
      return true;
    } catch (error: any) {
      logger.error('Failed to force acquire lock', { error: error.message });
      return false;
    }
  }
  
  private async releaseLock(): Promise<void> {
    try {
      await redis.del(LOCK_KEY);
      logger.info('Orchestration lock released');
    } catch (error: any) {
      logger.error('Failed to release lock', { error: error.message });
    }
  }
}

export const orchestrator = new MasterOrchestrator();
export default MasterOrchestrator;
