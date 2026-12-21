import type { thread } from '../threads';

export type Scenario = {
  id: string;
  input: ReturnType<typeof thread>;
  /** First complete qualifying timestamp group, or null when the thread is unusable. */
  expectedMinute: number | null;
  retrospective?: boolean;
};
