import React, { useEffect, useRef, useState } from 'react';
import type { PlaybackSnapshot } from '../types/piano';
import type {
  GuitarNotePlan,
  GuitarSongDefinition,
  GuitarStringIndex,
  GuitarVisualizerSettings,
  ManualGuitarNote,
} from '../types/guitar';
import { GuitarSceneManager } from '../scene/guitar/GuitarSceneManager';
import { useAppPreferences } from '../i18n';

export interface GuitarStage3DProps {
  snapshot: PlaybackSnapshot;
  snapshotRef?: React.MutableRefObject<PlaybackSnapshot>;
  wakeRef?: React.MutableRefObject<(() => void) | null>;
  song: GuitarSongDefinition;
  plans: GuitarNotePlan[];
  settings: GuitarVisualizerSettings;
  manualActiveNotes: ManualGuitarNote[];
  theme?: 'dark' | 'light';
  cameraResetNonce?: number;
  onCameraAdjusted?: (adjusted: boolean) => void;
  onUserNoteOn?: (
    midi: number,
    stringIndex: GuitarStringIndex,
    velocity: number,
    fret?: number,
  ) => void;
  onUserNoteOff?: (midi: number, stringIndex?: GuitarStringIndex) => void;
}

const GuitarStage3DInner: React.FC<GuitarStage3DProps> = ({
  snapshot,
  snapshotRef,
  wakeRef,
  song,
  plans,
  settings,
  manualActiveNotes,
  theme = 'dark',
  cameraResetNonce = 0,
  onCameraAdjusted,
  onUserNoteOn,
  onUserNoteOff,
}) => {
  const { lang } = useAppPreferences();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<GuitarSceneManager | null>(null);
  const noteOnRef = useRef(onUserNoteOn);
  const noteOffRef = useRef(onUserNoteOff);
  const cameraAdjustedRef = useRef(onCameraAdjusted);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  noteOnRef.current = onUserNoteOn;
  noteOffRef.current = onUserNoteOff;
  cameraAdjustedRef.current = onCameraAdjusted;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let manager: GuitarSceneManager | null = null;
    try {
      manager = new GuitarSceneManager(container, {
        onUserNoteOn: (midi, stringIndex, velocity, fret) =>
          noteOnRef.current?.(midi, stringIndex, velocity, fret),
        onUserNoteOff: (midi, stringIndex) =>
          noteOffRef.current?.(midi, stringIndex),
        onCameraAdjusted: (adjusted) => cameraAdjustedRef.current?.(adjusted),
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
      manager.updateState(
        snapshot,
        song,
        plans,
        settings,
        manualActiveNotes,
        snapshotRef,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : '无法初始化 3D WebGL 渲染上下文';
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
      manualActiveNotes,
      snapshotRef,
    );
  }, [snapshot, snapshotRef, song, plans, settings, manualActiveNotes]);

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
        backgroundColor: theme === 'light' ? '#e9edf5' : '#080a0f',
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
            background:
              'radial-gradient(circle at 50% 45%, #16141a 0%, #080a0f 75%)',
            color: '#e2e8f0',
          }}
        >
          <div
            style={{
              fontSize: '18px',
              fontWeight: 600,
              letterSpacing: '0.02em',
              color: '#fcd34d',
            }}
          >
            {lang === 'en'
              ? '3D Guitar Stage Unavailable'
              : '3D 吉他舞台暂时不可用'}
          </div>
          <div
            style={{
              maxWidth: '420px',
              fontSize: '13px',
              lineHeight: 1.6,
              color: '#94a3b8',
            }}
          >
            {lang === 'en'
              ? 'Unable to start WebGL rendering in this browser. Please check hardware acceleration settings or refresh the page.'
              : '当前浏览器或显卡环境未能启动 WebGL 渲染。请检查硬件加速设置或切换至现代浏览器后刷新页面。'}
          </div>
          <div
            style={{
              fontSize: '11px',
              color: '#64748b',
              fontFamily: 'monospace',
            }}
          >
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
          {lang === 'en'
            ? 'Restoring 3D rendering context…'
            : '正在恢复 3D 渲染上下文…'}
        </div>
      )}
    </div>
  );
};

export const GuitarStage3D = React.memo(GuitarStage3DInner);

export default GuitarStage3D;
