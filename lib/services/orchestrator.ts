// lib/services/orchestrator.ts
import { ingestionEngine } from './ingestion-engine';
import { contentGenerator } from './content-generator';
import { redis } from '../redis';

const LOCK_KEY = 'autonomous-blog:orchestration-lock';
const LOCK_TTL = 900;

class MasterOrchestrator {
  async run(force = false): Promise<any> {
    const lockAcquired = force 
      ? await this.forceAcquireLock()
      : await this.acquireLock();
    
    if (!lockAcquired) {
      return { lockAcquired: false, ingestion: {}, generation: {} };
    }
    
    try {
      const ingestion = await ingestionEngine.run();
      const generation = await contentGenerator.run();
      
      return { lockAcquired, ingestion, generation };
    } catch (error: any) {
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
      // Use Upstash Redis atomic SET with NX
      const result = await (redis as any).set(LOCK_KEY, Date.now().toString(), {
        NX: true,
        EX: LOCK_TTL,
      });
      return !!result;
    } catch {
      return false;
    }
  }
  
  private async forceAcquireLock(): Promise<boolean> {
    try {
      await redis.set(LOCK_KEY, `forced-${Date.now()}`);
      return true;
    } catch {
      return false;
    }
  }
  
  private async releaseLock(): Promise<void> {
    try {
      await redis.del(LOCK_KEY);
    } catch {}
  }
}

export const orchestrator = new MasterOrchestrator();
export default MasterOrchestrator;