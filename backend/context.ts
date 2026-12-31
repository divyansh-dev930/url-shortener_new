import type { DatabaseSync } from "node:sqlite";
export type Context = {
  db: DatabaseSync;
  id: string;
  data: any;
  action: Record<string, any>;
  env: NodeJS.ProcessEnv;
  now: number;
};
