/// <reference types="react" />

declare namespace NodeJS {
  interface ProcessEnv {
    DATABASE_URL: string;
    UPSTASH_REDIS_REST_URL: string;
    UPSTASH_REDIS_REST_TOKEN: string;
    ORCHESTRATOR_SECRET: string;
    OPENROUTER_API_KEY: string;
    NEXT_PUBLIC_SITE_URL?: string;
  }
}