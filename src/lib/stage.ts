import { z } from 'zod';

const to = z.string().min(1).max(100);
const sdp = z.string().max(100_000);

/** Everything a browser may send to a live stage. Who sent it is filled in by the server. */
export const stageMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('chat'), text: z.string().trim().min(1).max(500) }),
  z.object({ type: z.literal('reaction'), emoji: z.string().min(1).max(16), x: z.number().min(0).max(100) }),
  z.object({ type: z.literal('hand_raise'), raised: z.boolean() }),
  z.object({ type: z.literal('stage_active'), hasVideo: z.boolean(), hasAudio: z.boolean() }),
  z.object({ type: z.literal('stage_ended') }),
  z.object({ type: z.literal('offer'), to, sdp }),
  z.object({ type: z.literal('answer'), to, sdp }),
  z.object({
    type: z.literal('ice'),
    to,
    candidate: z.object({
      candidate: z.string().max(2000).optional(),
      sdpMid: z.string().max(100).nullish(),
      sdpMLineIndex: z.number().int().nullish(),
      usernameFragment: z.string().max(300).nullish(),
    }),
  }),
]);

export const MAX_STAGE_BATCH = 20;

export type StageMessage = z.infer<typeof stageMessageSchema>;
export type IncomingStageMessage = StageMessage & {
  id: number;
  from: string;
  fromHost: boolean;
  name: string;
  image: string | null;
  at: Date;
};
