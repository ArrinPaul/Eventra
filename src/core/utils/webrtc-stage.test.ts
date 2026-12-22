import { describe, it, expect, vi } from 'vitest';
import { WebRTCStageManager, ICE_SERVERS } from './webrtc-stage';

const fromHost = { id: 1, from: 'host-1', fromHost: true, name: 'Host', image: null, at: new Date() };

describe('WebRTC Virtual Stage Engine', () => {
  it('configures standard STUN servers correctly', () => {
    expect(ICE_SERVERS.iceServers).toBeDefined();
    expect(ICE_SERVERS.iceServers?.length).toBeGreaterThan(0);
    expect(ICE_SERVERS.iceServers?.[0].urls).toContain('stun.l.google.com');
  });

  it('correctly handles stage_active and stage_ended signal events', async () => {
    const onHostStatusChange = vi.fn();
    const sendSignal = vi.fn();

    const manager = new WebRTCStageManager({
      isHost: false,
      onHostStatusChange,
      sendSignal,
    });

    await manager.handleSignal({
      ...fromHost,
      type: 'stage_active',
      hasVideo: true,
      hasAudio: true,
    });

    expect(onHostStatusChange).toHaveBeenCalledWith(true);

    await manager.handleSignal({
      ...fromHost,
      type: 'stage_ended',
    });

    expect(onHostStatusChange).toHaveBeenCalledWith(false);

    manager.destroy();
  });
});
