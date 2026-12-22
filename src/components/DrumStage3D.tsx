import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { PlaybackSnapshot } from '../types/piano';
import type {
  DrumLimb,
  DrumNotePlan,
  DrumPieceId,
  DrumSongDefinition,
  DrumVisualizerSettings,
  ManualDrumHit,
} from '../types/drums';
import { DrumSceneManager, type DrumKinematicsAuditSnapshot } from '../scene/drums/DrumSceneManager';
import { useAppPreferences } from '../i18n';

export interface DrumStage3DHandle {
  resetCamera: () => void;
  triggerHit: (piece: DrumPieceId, velocity?: number, limb?: DrumLimb) => void;
  getAuditSnapshot: () => DrumKinematicsAuditSnapshot;
}

export interface DrumStage3DProps {
  snapshot: PlaybackSnapshot;
  snapshotRef?: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef?: React.MutableRefObject<(() => void) | null>;
  song: DrumSongDefinition;
  plans: DrumNotePlan[];
  settings: DrumVisualizerSettings;
  manualActiveHits?: ManualDrumHit[];
  theme?: 'dark' | 'light';
  cameraResetNonce?: number;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onUserDrumHit?: (midi: number, piece: DrumPieceId, velocity: number) => void;
}

const EMPTY_MANUAL_HITS: ManualDrumHit[] = [];

const DrumStage3DInner = React.forwardRef<DrumStage3DHandle, DrumStage3DProps>(
  (
    {
      snapshot,
      snapshotRef,
      wakeRef,
      song,
      plans,
      settings,
      manualActiveHits = EMPTY_MANUAL_HITS,
      theme = 'dark',
      cameraResetNonce = 0,
      onCameraAdjusted,
      onUserDrumHit,
    },
    ref,
  ) => {
    const { lang } = useAppPreferences();
    const containerRef = useRef<HTMLDivElement | null>(null);
    const managerRef = useRef<DrumSceneManager | null>(null);
    const hitCbRef = useRef(onUserDrumHit);
    const camCbRef = useRef(onCameraAdjusted);

    const [webglError, setWebglError] = useState<string | null>(null);
    const [contextLost, setContextLost] = useState(false);

    hitCbRef.current = onUserDrumHit;
    camCbRef.current = onCameraAdjusted;

    useImperativeHandle(
      ref,
      () => ({
        resetCamera: () => {
          managerRef.current?.resetUserCamera();
        },
        triggerHit: (piece, velocity = 0.85, limb) => {
          managerRef.current?.triggerHit(piece, velocity, limb);
        },
        getAuditSnapshot: () => {
          if (managerRef.current) {
            return managerRef.current.getAuditSnapshot();
          }
          return {
            isPlaying: false,
            currentBeat: 0,
            sticks: {
              leftTipErrorM: 0,
              rightTipErrorM: 0,
              leftPiece: 'snare',
              rightPiece: 'hihat-closed',
            },
            hands: { leftErrorM: 0, rightErrorM: 0, leftLoaded: false, rightLoaded: false },
            feet: {
              kickDepress01: 0,
              hihatOpenness01: 0,
              rightFootContactErrorM: 0,
              leftFootContactErrorM: 0,
            },
            maxCymbalWobbleAmp: 0,
            maxRippleOpacity: 0,
          };
        },
      }),
      [],
    );

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      let manager: DrumSceneManager | null = null;
      try {
        manager = new DrumSceneManager(container, {
          onUserDrumHit: (midi, piece, velocity) => hitCbRef.current?.(midi, piece, velocity),
          onCameraAdjusted: (adjusted) => camCbRef.current?.(adjusted),
          onContextLost: () => setContextLost(true),
          onContextRestored: () => setContextLost(false),
        });
        managerRef.current = manager;
        if (wakeRef) {
          wakeRef.current = () => {
            managerRef.current?.requestRender();
          };
        }
        manager.setTheme(theme);
        manager.updateState(snapshot, song, plans, settings, manualActiveHits, snapshotRef);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '无法初始化 3D WebGL 渲染上下文';
        setWebglError(msg);
      }

      return () => {
        if (wakeRef) {
          wakeRef.current = null;
        }
        if (manager) {
          manager.dispose();
          managerRef.current = null;
        }
      };
      // Mount scene manager once; live updates flow via updateState below.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
      managerRef.current?.updateState(
        snapshot,
        song,
        plans,
        settings,
        manualActiveHits,
        snapshotRef,
      );
    }, [snapshot, snapshotRef, song, plans, settings, manualActiveHits]);

    useEffect(() => {
      managerRef.current?.setTheme(theme);
    }, [theme]);

    useEffect(() => {
      if (cameraResetNonce > 0) {
        managerRef.current?.resetUserCamera();
      }
    }, [cameraResetNonce]);

    return (
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          backgroundColor: theme === 'light' ? '#edf1f7' : '#0a0d16',
          touchAction: 'none',
          userSelect: 'none',
        }}
      >
        {webglError && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              padding: '24px',
              textAlign: 'center',
              background: 'radial-gradient(circle at 50% 45%, #16141a 0%, #080a0f 75%)',
              color: '#e2e8f0',
            }}
          >
            <div style={{ fontSize: '18px', fontWeight: 600, color: '#fcd34d' }}>
              {lang === 'en' ? '3D Drum Stage Unavailable' : '3D 架子鼓舞台暂时不可用'}
            </div>
            <div style={{ maxWidth: '420px', fontSize: '13px', lineHeight: 1.6, color: '#94a3b8' }}>
              {lang === 'en'
                ? 'Unable to start WebGL rendering in this browser. Please check hardware acceleration settings or refresh the page.'
                : '当前浏览器或显卡环境未能启动 WebGL 渲染。请检查硬件加速设置或切换至现代浏览器后刷新页面。'}
            </div>
            <div style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
              {webglError}
            </div>
          </div>
        )}

        {!webglError && contextLost && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(8, 10, 15, 0.82)',
              color: '#fcd34d',
              fontSize: '14px',
              fontWeight: 500,
              letterSpacing: '0.04em',
              pointerEvents: 'none',
            }}
          >
            {lang === 'en' ? 'Restoring 3D rendering context…' : '正在恢复 3D 渲染上下文…'}
          </div>
        )}
      </div>
    );
  },
);

DrumStage3DInner.displayName = 'DrumStage3D';

export const DrumStage3D = React.memo(DrumStage3DInner);
export default DrumStage3D;
