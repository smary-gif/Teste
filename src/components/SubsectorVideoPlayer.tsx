import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Captions,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Stethoscope,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { SubsectorVideoScene, SubsectorVideoScript } from '../data/subsectorVideos';
import { deleteSceneVoice, loadAllSceneVoices, saveSceneVoice } from '../lib/voiceStorage';
import type { AiVoiceProfile } from '../types';
import { ClickCannabisLogo } from './ClickCannabisLogo';
import { GLOBAL_VOICE_SAMPLE_KEY, VoiceConfigPanel } from './VoiceConfigPanel';

interface SubsectorVideoPlayerProps {
  script: SubsectorVideoScript;
  aiConfigured: boolean;
  speakerName?: string;
  voiceProfile?: AiVoiceProfile | null;
  sharedVoiceProfile?: AiVoiceProfile | null;
  sharedSceneAudios?: Record<string, string>;
  onUpdateVoiceProfile?: (next: AiVoiceProfile | null) => void;
  onPracticeTour?: () => void;
  onPracticeQuickSim?: () => void;
  onToast?: (msg: string) => void;
}

const ttsAudioCache = new Map<string, string>();

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getSlideTopics(scene: SubsectorVideoScene): { title: string; detail: string }[] {
  if (scene.topics && scene.topics.length > 0) {
    return scene.topics.slice(0, 3);
  }
  const hls = scene.highlights.length > 0 ? scene.highlights : [scene.title];
  return hls.slice(0, 3).map((hl) => ({
    title: hl,
    detail: `Execute esta etapa em ${scene.screenLabel} antes de seguir para o próximo passo.`,
  }));
}

function getCacheKey(scene: SubsectorVideoScene, voiceTag: string): string {
  const n = scene.narration || '';
  return `${scene.id}:${voiceTag}:${n.length}:${n.slice(0, 24)}:${n.slice(-16)}`;
}

function renderSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  script: SubsectorVideoScript,
  scene: SubsectorVideoScene,
  sceneIdx: number,
  totalScenes: number,
  sceneProgress: number
) {
  const W = 1280;
  const H = 720;
  const cappedScenes = script.scenes.slice(0, 5);
  const topics = getSlideTopics(scene);
  const slideShift = sceneProgress < 0.08 ? Math.round((1 - sceneProgress / 0.08) * 44) : 0;

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0a1f14');
  grad.addColorStop(1, '#123322');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, W, 70);

  ctx.fillStyle = '#8fe89c';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(`ClickCannabis · ${script.title}`, 48, 43);

  ctx.fillStyle = '#cbead2';
  ctx.font = '600 18px monospace';
  const counter = `Slide ${sceneIdx + 1}/${totalScenes}`;
  ctx.fillText(counter, W - ctx.measureText(counter).width - 48, 43);

  // Slides Stepper Pills Bar (01..05)
  const pillGap = 10;
  const pillW = (W - 96 - pillGap * (cappedScenes.length - 1)) / Math.max(1, cappedScenes.length);
  cappedScenes.forEach((sc, si) => {
    const px = 48 + si * (pillW + pillGap);
    const done = si < sceneIdx;
    const active = si === sceneIdx;
    drawRoundedRect(ctx, px, 88, pillW, 34, 9);
    ctx.fillStyle = active
      ? '#4cc77a'
      : done
        ? 'rgba(76, 199, 122, 0.25)'
        : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.fillStyle = active ? '#052110' : done ? '#8fe89c' : '#9cc5a8';
    ctx.font = '700 13px monospace';
    const label = `${done ? '✓ ' : ''}0${si + 1} · ${sc.title}`;
    const shortLine = wrapCanvasLines(ctx, label, pillW - 22)[0] || '';
    ctx.fillText(shortLine, px + 12, 110);
  });

  // Single Detailed Slide Card
  ctx.save();
  ctx.globalAlpha = sceneProgress < 0.08 ? Math.max(0.35, sceneProgress / 0.08) : 1;
  const cardX = 48 + slideShift;
  const cardY = 140;
  const cardW = W - 96;
  const cardH = 420;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 232, 156, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#8fe89c';
  ctx.font = '700 16px monospace';
  ctx.fillText(`SLIDE 0${sceneIdx + 1} DE 0${totalScenes}`, cardX + 34, cardY + 42);

  ctx.fillStyle = '#cbead2';
  ctx.font = '500 16px system-ui, sans-serif';
  const scrW = ctx.measureText(scene.screenLabel).width;
  ctx.fillText(scene.screenLabel, cardX + cardW - scrW - 34, cardY + 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px system-ui, sans-serif';
  ctx.fillText(wrapCanvasLines(ctx, scene.title, cardW - 68)[0] || scene.title, cardX + 34, cardY + 90);

  let rowY = cardY + 126;
  topics.slice(0, 2).forEach((tp, ti) => {
    drawRoundedRect(ctx, cardX + 34, rowY - 18, 28, 28, 8);
    ctx.fillStyle = 'rgba(76, 199, 122, 0.25)';
    ctx.fill();
    ctx.fillStyle = '#8fe89c';
    ctx.font = '700 15px monospace';
    ctx.fillText(String(ti + 1), cardX + 43, rowY + 1);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(tp.title, cardX + 74, rowY + 1);

    ctx.fillStyle = '#dcf2e3';
    ctx.font = '400 17px system-ui, sans-serif';
    const dLines = wrapCanvasLines(ctx, tp.detail, cardW - 110);
    dLines.slice(0, 3).forEach((dl, di) => {
      ctx.fillText(dl, cardX + 74, rowY + 27 + di * 22);
    });
    rowY += 108;
  });

  if (scene.callout) {
    drawRoundedRect(ctx, cardX + 30, cardY + cardH - 66, cardW - 60, 44, 12);
    ctx.fillStyle = 'rgba(240, 179, 84, 0.14)';
    ctx.fill();
    ctx.fillStyle = '#f8d08a';
    ctx.font = '600 16px system-ui, sans-serif';
    const ruleText = `Regra de ouro: ${scene.callout}`;
    const ruleLine = wrapCanvasLines(ctx, ruleText, cardW - 96)[0] || ruleText;
    ctx.fillText(ruleLine, cardX + 46, cardY + cardH - 38);
  }
  ctx.restore();

  // Subtitle Strip
  drawRoundedRect(ctx, 48, H - 134, W - 96, 94, 14);
  ctx.fillStyle = 'rgba(6, 18, 11, 0.88)';
  ctx.fill();
  ctx.fillStyle = '#eef8f1';
  ctx.font = '500 19px system-ui, sans-serif';
  const subLines = wrapCanvasLines(ctx, scene.narration, W - 144);
  subLines.slice(0, 2).forEach((sl, si) => {
    ctx.fillText(sl, 72, H - 96 + si * 28);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(0, H - 10, W, 10);
  const totalFrac = (sceneIdx + sceneProgress) / Math.max(1, totalScenes);
  ctx.fillStyle = '#4cc77a';
  ctx.fillRect(0, H - 10, Math.round(W * Math.min(1, Math.max(0, totalFrac))), 10);
}

export function SubsectorVideoPlayer({
  script,
  aiConfigured,
  speakerName = 'Colaboradora',
  voiceProfile = null,
  sharedVoiceProfile = null,
  sharedSceneAudios = {},
  onUpdateVoiceProfile,
  onPracticeTour,
  onPracticeQuickSim,
  onToast,
}: SubsectorVideoPlayerProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);

  // User's own recorded voice per sceneId (persisted in IndexedDB)
  const [voiceBlobs, setVoiceBlobs] = useState<Record<string, Blob>>({});
  const [voiceUrls, setVoiceUrls] = useState<Record<string, string>>({});
  const [recordingSceneId, setRecordingSceneId] = useState<string | null>(null);
  const [recordingSecs, setRecordingSecs] = useState(0);
  const [previewingVoice, setPreviewingVoice] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceUrlsRef = useRef<Record<string, string>>({});
  voiceUrlsRef.current = voiceUrls;

  const scenes = useMemo(() => script.scenes.slice(0, 5), [script.scenes]);
  const safeIdx = Math.min(sceneIdx, Math.max(0, scenes.length - 1));
  const scene = scenes[safeIdx];

  // Stable refs so object updates (e.g. background focus refresh or voice hydration) never restart active scene audio
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const safeIdxRef = useRef(safeIdx);
  safeIdxRef.current = safeIdx;
  const scenesRef = useRef(scenes);
  scenesRef.current = scenes;
  const scriptTitleRef = useRef(script.title);
  scriptTitleRef.current = script.title;
  const sharedSceneAudiosRef = useRef(sharedSceneAudios);
  sharedSceneAudiosRef.current = sharedSceneAudios;
  const voiceProfileRef = useRef(voiceProfile);
  voiceProfileRef.current = voiceProfile;
  const sharedVoiceProfileRef = useRef(sharedVoiceProfile);
  sharedVoiceProfileRef.current = sharedVoiceProfile;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const elapsedSecRef = useRef(elapsedSec);
  elapsedSecRef.current = elapsedSec;

  // Hydrate saved user recordings on mount
  useEffect(() => {
    let active = true;
    void loadAllSceneVoices().then((loaded) => {
      if (!active) return;
      const urls: Record<string, string> = {};
      Object.entries(loaded).forEach(([id, blob]) => {
        if (id === GLOBAL_VOICE_SAMPLE_KEY) return;
        urls[id] = URL.createObjectURL(blob);
      });
      setVoiceBlobs(loaded);
      setVoiceUrls(urls);
    });
    return () => {
      active = false;
      Object.values(voiceUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const stopAudio = useCallback(() => {
    playTokenRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPreviewingVoice(false);
    setLoadingAudio(false);
  }, []);

  const stopRecordingStream = useCallback(() => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recStreamRef.current) {
      recStreamRef.current.getTracks().forEach((t) => t.stop());
      recStreamRef.current = null;
    }
    recorderRef.current = null;
    setRecordingSceneId(null);
    setRecordingSecs(0);
  }, []);

  // Reset when subsector script changes
  useEffect(() => {
    stopAudio();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    stopRecordingStream();
    setPlaying(false);
    setHasEnded(false);
    setSceneIdx(0);
    setElapsedSec(0);
  }, [script.key, stopAudio, stopRecordingStream]);

  useEffect(() => {
    return () => {
      stopAudio();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      stopRecordingStream();
    };
  }, [stopAudio, stopRecordingStream]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const advanceOrFinish = useCallback((token: number) => {
    if (playTokenRef.current !== token) return;
    // Invalidate token immediately so duplicate events never fire twice for the same scene
    playTokenRef.current += 1;

    const currentIdx = safeIdxRef.current;
    const allScenes = scenesRef.current;
    if (currentIdx < allScenes.length - 1) {
      setElapsedSec(0);
      setHasEnded(false);
      setSceneIdx(currentIdx + 1);
    } else {
      const lastDuration = allScenes[currentIdx]?.durationSec ?? 0;
      setPlaying(false);
      setHasEnded(true);
      setElapsedSec(lastDuration);
      onToastRef.current?.(
        `Videoaula "${scriptTitleRef.current}" concluída! Agora pratique no Simulador.`
      );
    }
  }, []);

  const activeSceneId = scene?.id ?? '';

  // Playback driver per scene — zero robotic browser speechSynthesis & zero unexpected scene loops!
  useEffect(() => {
    const activeScene = sceneRef.current;
    if (!playing || !activeScene) return;

    const token = ++playTokenRef.current;
    const startOffset =
      elapsedSecRef.current > 0.05 && elapsedSecRef.current < activeScene.durationSec - 0.15
        ? elapsedSecRef.current
        : 0;
    if (startOffset === 0) {
      setElapsedSec(0);
    }

    let usingRealAudio = false;
    let waitingAudio = false;
    let fallbackScheduled = false;
    let silenceTimer: number | null = null;

    const progressTimer = window.setInterval(() => {
      if (playTokenRef.current !== token) return;
      const audio = audioRef.current;
      if (usingRealAudio && audio) {
        if (!audio.paused) {
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            const syncedSec = (audio.currentTime / audio.duration) * activeScene.durationSec;
            setElapsedSec(Math.min(activeScene.durationSec, syncedSec));
          } else {
            // Fallback smooth tick while audio metadata duration is Infinity/NaN (e.g. WebM recordings)
            setElapsedSec((prev) => Math.min(activeScene.durationSec - 0.1, prev + 0.15 * speed));
          }
        }
        return;
      }
      if (!waitingAudio) {
        setElapsedSec((prev) => Math.min(activeScene.durationSec, prev + 0.15 * speed));
      }
    }, 150);

    const scheduleSilentAdvance = () => {
      if (playTokenRef.current !== token || fallbackScheduled) return;
      fallbackScheduled = true;
      usingRealAudio = false;
      waitingAudio = false;
      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current = null;
      }
      const remainingSec = Math.max(0.4, activeScene.durationSec - elapsedSecRef.current);
      if (silenceTimer) window.clearTimeout(silenceTimer);
      silenceTimer = window.setTimeout(
        () => advanceOrFinish(token),
        (remainingSec * 1000) / speed
      );
    };

    const playAudioUrl = async (src: string) => {
      const audio = new Audio(src);
      audio.playbackRate = speed;
      audioRef.current = audio;
      usingRealAudio = true;
      waitingAudio = true;

      if (startOffset > 0) {
        const resumeFrac = Math.min(0.95, startOffset / Math.max(1, activeScene.durationSec));
        audio.addEventListener(
          'loadedmetadata',
          () => {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              audio.currentTime = resumeFrac * audio.duration;
            }
          },
          { once: true }
        );
      }

      audio.onended = () => advanceOrFinish(token);
      audio.onerror = () => scheduleSilentAdvance();
      await audio.play();
      waitingAudio = false;
    };

    const run = async () => {
      if (muted) {
        scheduleSilentAdvance();
        return;
      }

      // 1. User's own recorded voice always takes top priority
      const customUrl = voiceUrlsRef.current[activeScene.id];
      const sharedUrl = activeScene.audioUrl || sharedSceneAudiosRef.current[activeScene.id];
      const directAudioUrl = customUrl || sharedUrl;
      if (directAudioUrl) {
        try {
          await playAudioUrl(directAudioUrl);
          return;
        } catch {
          scheduleSilentAdvance();
          return;
        }
      }

      // 2. Natural Gemini neural voice (uses trainee voice profile, or shared admin voice profile)
      if (aiConfigured) {
        try {
          const vp = voiceProfileRef.current;
          const svp = sharedVoiceProfileRef.current;
          const chosenVoice =
            vp && vp.enabled ? vp : svp && svp.enabled ? svp : null;
          const activeProfile = chosenVoice
            ? {
                matchedBaseVoice: chosenVoice.matchedBaseVoice,
                ttsStylePrompt: chosenVoice.ttsStylePrompt,
              }
            : null;
          const voiceTag = chosenVoice ? String(chosenVoice.updatedAt) : 'default';
          const cacheKey = getCacheKey(activeScene, voiceTag);
          let audioSrc = ttsAudioCache.get(cacheKey);
          if (!audioSrc) {
            waitingAudio = true;
            setLoadingAudio(true);
            const resp = await fetch('/api/ai/tts', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: activeScene.narration,
                voiceProfile: activeProfile,
              }),
            });
            if (playTokenRef.current !== token) return;
            setLoadingAudio(false);
            if (resp.ok) {
              const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
              if (data.audioBase64) {
                audioSrc = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
                ttsAudioCache.set(cacheKey, audioSrc);
              }
            }
          }

          // Quietly pre-warm the next slide's audio while current slide plays
          const nextScene = scenesRef.current[safeIdxRef.current + 1];
          if (
            nextScene &&
            !voiceUrlsRef.current[nextScene.id] &&
            !(nextScene.audioUrl || sharedSceneAudiosRef.current[nextScene.id])
          ) {
            const nextKey = getCacheKey(nextScene, voiceTag);
            if (!ttsAudioCache.has(nextKey)) {
              void fetch('/api/ai/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  text: nextScene.narration,
                  voiceProfile: activeProfile,
                }),
              })
                .then((r) => (r.ok ? r.json() : null))
                .then((d: { audioBase64?: string; mimeType?: string } | null) => {
                  if (d?.audioBase64) {
                    ttsAudioCache.set(
                      nextKey,
                      `data:${d.mimeType || 'audio/wav'};base64,${d.audioBase64}`
                    );
                  }
                })
                .catch(() => undefined);
            }
          }

          if (audioSrc && playTokenRef.current === token) {
            await playAudioUrl(audioSrc);
            return;
          }
        } catch {
          setLoadingAudio(false);
        }
      }

      // 3. Clean silent visual mode with subtitles (never robotic speechSynthesis)
      scheduleSilentAdvance();
    };

    void run();

    return () => {
      window.clearInterval(progressTimer);
      if (silenceTimer) window.clearTimeout(silenceTimer);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current = null;
      }
      setLoadingAudio(false);
    };
  }, [playing, script.key, safeIdx, activeSceneId, muted, speed, aiConfigured, advanceOrFinish]);

  const handleTogglePlay = () => {
    if (playing) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current = null;
      }
      playTokenRef.current += 1;
      setLoadingAudio(false);
      setPlaying(false);
    } else {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
        setPreviewingVoice(false);
      }
      if (hasEnded) {
        setSceneIdx(0);
        setElapsedSec(0);
        setHasEnded(false);
      }
      setPlaying(true);
    }
  };

  const handleGoScene = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(scenes.length - 1, nextIndex));
    stopAudio();
    setHasEnded(false);
    setElapsedSec(0);
    setSceneIdx(clamped);
  };

  const handleToggleFullscreen = () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void stageRef.current.requestFullscreen?.();
    }
  };

  const saveRecordedBlobForScene = useCallback(
    async (targetSceneId: string, blob: Blob) => {
      await saveSceneVoice(targetSceneId, blob);
      const nextUrl = URL.createObjectURL(blob);
      setVoiceBlobs((prev) => ({ ...prev, [targetSceneId]: blob }));
      setVoiceUrls((prev) => {
        if (prev[targetSceneId]) URL.revokeObjectURL(prev[targetSceneId]);
        return { ...prev, [targetSceneId]: nextUrl };
      });
      onToast?.('Sua voz foi gravada e vinculada a esta cena!');
    },
    [onToast]
  );

  const handleToggleRecordVoice = async () => {
    if (!scene) return;

    // Stop active recording
    if (recordingSceneId) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      onToast?.('Gravação de microfone indisponível neste navegador. Use "Enviar áudio".');
      return;
    }

    stopAudio();
    setPlaying(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      const targetId = scene.id;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        stopRecordingStream();
        if (blob.size > 0) {
          void saveRecordedBlobForScene(targetId, blob);
        }
      };

      setRecordingSceneId(targetId);
      setRecordingSecs(0);
      recTimerRef.current = window.setInterval(() => {
        setRecordingSecs((s) => s + 1);
      }, 1000);
      recorder.start();
    } catch {
      stopRecordingStream();
      onToast?.('Não foi possível acessar o microfone. Verifique a permissão ou envie um áudio.');
    }
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !scene) return;
    await saveRecordedBlobForScene(scene.id, file);
  };

  const handlePreviewMyVoice = () => {
    if (!scene) return;
    const url = voiceUrls[scene.id];
    if (!url) return;

    if (previewingVoice && previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
      setPreviewingVoice(false);
      return;
    }

    stopAudio();
    setPlaying(false);

    const audio = new Audio(url);
    previewAudioRef.current = audio;
    setPreviewingVoice(true);
    audio.onended = () => {
      previewAudioRef.current = null;
      setPreviewingVoice(false);
    };
    audio.onerror = () => {
      previewAudioRef.current = null;
      setPreviewingVoice(false);
    };
    void audio.play().catch(() => {
      setPreviewingVoice(false);
    });
  };

  const handleDeleteMyVoice = async () => {
    if (!scene) return;
    stopAudio();
    await deleteSceneVoice(scene.id);
    setVoiceBlobs((prev) => {
      const next = { ...prev };
      delete next[scene.id];
      return next;
    });
    setVoiceUrls((prev) => {
      const next = { ...prev };
      if (next[scene.id]) URL.revokeObjectURL(next[scene.id]);
      delete next[scene.id];
      return next;
    });
    onToast?.('Gravação removida desta cena.');
  };

  const handleDownloadWebm = async () => {
    if (exporting) return;
    if (typeof MediaRecorder === 'undefined') {
      onToast?.('Seu navegador não suporta exportação direta para vídeo WebM.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof canvas.captureStream !== 'function') {
      onToast?.('Exportação de vídeo indisponível neste navegador.');
      return;
    }

    setExporting(true);
    setExportPct(0);
    stopAudio();
    setPlaying(false);

    let audioCtx: AudioContext | null = null;
    try {
      const canvasStream = canvas.captureStream(24);
      const decodedBuffers = new Map<string, AudioBuffer>();

      // Mux user's recorded voices, shared official audio, or cached AI TTS directly into exported video
      const hasAnyAudio = scenes.some(
        (sc) =>
          voiceBlobs[sc.id] ||
          sc.audioUrl ||
          sharedSceneAudios[sc.id] ||
          ttsAudioCache.has(sc.id)
      );
      let combinedStream: MediaStream = canvasStream;
      let audioDest: MediaStreamAudioDestinationNode | null = null;

      if (hasAnyAudio && typeof AudioContext !== 'undefined') {
        try {
          audioCtx = new AudioContext();
          audioDest = audioCtx.createMediaStreamDestination();
          for (const sc of scenes) {
            const customBlob = voiceBlobs[sc.id];
            const sharedAudioUrl = sc.audioUrl || sharedSceneAudios[sc.id];
            const cachedDataUrl = ttsAudioCache.get(sc.id);
            let arrBuf: ArrayBuffer | null = null;
            if (customBlob) {
              arrBuf = await customBlob.arrayBuffer();
            } else if (sharedAudioUrl) {
              const res = await fetch(sharedAudioUrl);
              if (res.ok) arrBuf = await res.arrayBuffer();
            } else if (cachedDataUrl) {
              const res = await fetch(cachedDataUrl);
              arrBuf = await res.arrayBuffer();
            }
            if (arrBuf) {
              const buf = await audioCtx.decodeAudioData(arrBuf.slice(0));
              decodedBuffers.set(sc.id, buf);
            }
          }
          if (decodedBuffers.size > 0) {
            combinedStream = new MediaStream([
              ...canvasStream.getVideoTracks(),
              ...audioDest.stream.getAudioTracks(),
            ]);
          }
        } catch {
          combinedStream = canvasStream;
          audioDest = null;
        }
      }

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
      const recorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });

      recorder.start();

      const frameStepMs = 80;
      for (let si = 0; si < scenes.length; si++) {
        const sc = scenes[si];
        const buf = decodedBuffers.get(sc.id);
        const msPerScene = buf ? Math.max(2400, Math.ceil(buf.duration * 1000) + 250) : 3200;

        if (buf && audioCtx && audioDest) {
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          src.connect(audioDest);
          src.start();
        }

        const frames = Math.ceil(msPerScene / frameStepMs);
        for (let f = 0; f < frames; f++) {
          renderSceneToCanvas(ctx, script, sc, si, scenes.length, f / frames);
          setExportPct(Math.round(((si + f / frames) / scenes.length) * 100));
          await new Promise((r) => window.setTimeout(r, frameStepMs));
        }
      }

      recorder.stop();
      const blob = await donePromise;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `clickcannabis-video-${script.key}.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      onToast?.(`Vídeo "${script.title}" baixado com sucesso!`);
    } catch {
      onToast?.('Não foi possível gerar o arquivo de vídeo neste navegador.');
    } finally {
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
      }
      setExporting(false);
      setExportPct(0);
    }
  };

  const recordedCount = useMemo(
    () => scenes.filter((sc) => Boolean(voiceUrls[sc.id])).length,
    [scenes, voiceUrls]
  );

  if (!scene) return null;

  const sceneHasCustomVoice = Boolean(voiceUrls[scene.id]);
  const sceneSharedAudioUrl = scene.audioUrl || sharedSceneAudios[scene.id];
  const sceneHasSharedAudio = Boolean(sceneSharedAudioUrl);
  const isRecordingCurrent = recordingSceneId === scene.id;
  const sceneProgressPct = Math.min(100, Math.round((elapsedSec / scene.durationSec) * 100));
  const totalPct = Math.round(((safeIdx + sceneProgressPct / 100) / scenes.length) * 100);

  const VisualIcon =
    scene.visualType === 'agendamento' || scene.visualType === 'reagendamento'
      ? Calendar
      : scene.visualType === 'confirmacao'
        ? CheckCircle2
        : scene.visualType === 'crm' || scene.visualType === 'kanban'
          ? Columns3
          : scene.visualType === 'medicos'
            ? Stethoscope
            : MessageSquare;

  const activeTopics = useMemo(() => (scene ? getSlideTopics(scene) : []), [scene]);

  return (
    <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] overflow-hidden">
      {/* Header strip */}
      <div className="px-5 py-3.5 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold text-[var(--accent)]">
            Videoaula Objetiva · {scenes.length} slides detalhados ({script.totalLabel})
            {recordedCount > 0 && ` · ${recordedCount}/${scenes.length} com sua voz`}
            {sceneHasSharedAudio && !sceneHasCustomVoice && ' · Áudio oficial compartilhado'}
            {voiceProfile?.enabled && ' · Voz IA personalizada ativa'}
          </span>
          <h3 className="text-base font-bold mt-0.5">{script.title}</h3>
          <p className="text-xs text-[var(--muted)]">{script.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onUpdateVoiceProfile && (
            <button
              type="button"
              onClick={() => setVoiceModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>{voiceProfile?.enabled ? 'Minha voz na IA (Ativa)' : 'Configurar minha voz IA'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadWebm}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold hover:border-[var(--accent)] disabled:opacity-55 whitespace-nowrap shrink-0"
          >
            {exporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                <span>Gerando vídeo ({exportPct}%)</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Baixar vídeo (.webm)</span>
              </>
            )}
          </button>

          {onPracticeQuickSim && (
            <button
              type="button"
              onClick={onPracticeQuickSim}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1.5 text-xs font-semibold hover:brightness-105 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              Praticar após o vídeo
            </button>
          )}
        </div>
      </div>

      {script.externalVideoUrl && (
        <div className="px-5 py-2.5 bg-[var(--accent-soft)] border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ink)]">
            Vídeo complementar cadastrado pela coordenação:
          </span>
          <a
            href={script.externalVideoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] px-3 py-1 font-semibold hover:brightness-105"
          >
            <Play className="h-3 w-3" />
            Abrir vídeo externo
          </a>
        </div>
      )}

      {/* 16:9 Cinema Frame with 1 Detailed Slide per Scene (Max 5 Slides, Zero Repetition) */}
      <div ref={stageRef} className="bg-[#0b2115] text-[#eef8f1] flex flex-col">
        <div className="relative aspect-video w-full p-4 md:p-6 flex flex-col justify-between bg-[radial-gradient(circle_at_top_right,rgba(76,199,122,0.18),transparent_55%)] overflow-hidden">
          {/* Top overlay bar inside frame */}
          <div className="flex items-center justify-between gap-3">
            <ClickCannabisLogo onDark subtitle={scene.screenLabel} />
            <div className="flex items-center gap-2 text-xs font-mono-num text-[#cbead2]">
              {sceneHasCustomVoice ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[rgba(76,199,122,0.2)] border border-[rgba(143,232,156,0.4)] px-2 py-0.5 text-[11px] text-[#8fe89c]">
                  <Mic className="h-3 w-3" />
                  <span>Sua voz</span>
                </span>
              ) : sceneHasSharedAudio ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[rgba(76,199,122,0.2)] border border-[rgba(143,232,156,0.4)] px-2 py-0.5 text-[11px] text-[#8fe89c]">
                  <Volume2 className="h-3 w-3" />
                  <span>Áudio oficial</span>
                </span>
              ) : null}
              {loadingAudio && (
                <span className="inline-flex items-center gap-1 text-[#8fe89c]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Carregando áudio...</span>
                </span>
              )}
              <span className="rounded-md bg-[rgba(255,255,255,0.08)] border border-[rgba(255,255,255,0.14)] px-2.5 py-0.5 text-[11px] font-bold text-[#8fe89c]">
                Slide {safeIdx + 1}/{scenes.length}
              </span>
            </div>
          </div>

          {/* Slides 01..05 Stepper Strip */}
          <div className="max-w-[960px] w-full mx-auto pt-1.5 flex items-center gap-1.5">
            {scenes.map((sc, si) => {
              const isCur = si === safeIdx;
              const isPast = si < safeIdx || (hasEnded && si === scenes.length - 1);
              const shortLbl = `0${si + 1} · ${sc.title}`;
              return (
                <button
                  key={`${sc.id}-step`}
                  type="button"
                  onClick={() => handleGoScene(si)}
                  className={`flex-1 rounded-lg px-2.5 py-1.5 text-[11px] font-mono-num font-bold transition-all text-left truncate border ${
                    isCur
                      ? 'bg-[#4cc77a] text-[#052110] border-[#8fe89c] shadow-sm'
                      : isPast
                        ? 'bg-[rgba(76,199,122,0.2)] text-[#8fe89c] border-[rgba(143,232,156,0.35)]'
                        : 'bg-[rgba(255,255,255,0.06)] text-[#a9ccb4] border-[rgba(255,255,255,0.12)] hover:border-[#8fe89c]'
                  }`}
                >
                  {isPast && !isCur ? `✓ ${shortLbl}` : shortLbl}
                </button>
              );
            })}
          </div>

          {/* Center Single Detailed Slide Card */}
          <div className="my-auto py-1.5 max-w-[960px] w-full mx-auto">
            <div className="relative flex items-center gap-2">
              <button
                type="button"
                disabled={safeIdx <= 0}
                onClick={() => handleGoScene(safeIdx - 1)}
                aria-label="Slide anterior"
                className="hidden sm:grid h-8 w-8 rounded-full border border-[rgba(255,255,255,0.2)] bg-[rgba(0,0,0,0.25)] place-items-center text-[#d5f3dc] hover:border-[#8fe89c] disabled:opacity-30 shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div
                key={scene.id}
                className="animate-slate-in flex-1 rounded-2xl border border-[rgba(143,232,156,0.45)] bg-[rgba(255,255,255,0.07)] p-4 md:p-5 shadow-lg space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl border border-[rgba(143,232,156,0.4)] bg-[rgba(143,232,156,0.18)] text-[#8fe89c] grid place-items-center shrink-0">
                    <VisualIcon className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-num font-bold tracking-wide text-[#8fe89c]">
                        SLIDE 0{safeIdx + 1} DE 0{scenes.length}
                      </span>
                      <span className="text-[11px] text-[#cbead2] truncate">
                        {scene.screenLabel}
                      </span>
                    </div>
                    <h4 className="text-base md:text-xl font-bold text-white leading-snug mt-0.5">
                      {scene.title}
                    </h4>
                  </div>
                </div>

                {/* Detailed Steps Inside Slide (all visible at once, zero sub-slate repetition) */}
                <div className="grid gap-2">
                  {activeTopics.map((tp, ti) => (
                    <div
                      key={`${scene.id}-tp-${ti}`}
                      className="rounded-xl border border-[rgba(255,255,255,0.12)] bg-[rgba(5,20,12,0.45)] px-3.5 py-2.5 flex items-start gap-2.5"
                    >
                      <span className="h-5 w-5 rounded-md bg-[rgba(76,199,122,0.24)] text-[#8fe89c] font-mono-num text-[11px] font-bold grid place-items-center shrink-0 mt-0.5">
                        {ti + 1}
                      </span>
                      <div className="min-w-0">
                        <strong className="text-xs md:text-sm font-bold text-white block leading-snug">
                          {tp.title}
                        </strong>
                        <p className="text-[11px] md:text-xs text-[#dcf2e3] leading-relaxed mt-0.5">
                          {tp.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {scene.callout && (
                  <div className="rounded-xl border border-[rgba(240,179,84,0.4)] bg-[rgba(240,179,84,0.12)] px-3.5 py-2 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-[#f0b354] shrink-0 mt-0.5" />
                    <p className="text-[11px] md:text-xs text-[#f8e7c9] leading-snug">
                      <strong className="text-[#f0b354]">Regra de ouro:</strong> {scene.callout}
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={safeIdx >= scenes.length - 1}
                onClick={() => handleGoScene(safeIdx + 1)}
                aria-label="Próximo slide"
                className="hidden sm:grid h-8 w-8 rounded-full border border-[rgba(255,255,255,0.2)] bg-[rgba(0,0,0,0.25)] place-items-center text-[#d5f3dc] hover:border-[#8fe89c] disabled:opacity-30 shrink-0"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live Subtitles */}
          {showSubtitles ? (
            <div className="rounded-xl bg-[rgba(5,14,9,0.84)] border border-[rgba(255,255,255,0.12)] px-4 py-2 max-w-[88ch] mx-auto w-full text-center">
              <p className="text-xs md:text-sm text-[#f0faf3] leading-relaxed">{scene.narration}</p>
            </div>
          ) : (
            <div className="h-2" />
          )}

          {/* Overlay CTA at start (0s) or finished (stopped at last slide, never loops) */}
          {!playing && hasEnded && (
            <div className="absolute right-5 bottom-20 md:right-7 md:bottom-24 flex items-center gap-2 rounded-xl bg-[#071a10]/95 border border-[#8fe89c]/50 px-3.5 py-2 shadow-xl">
              <span className="text-xs font-bold text-[#8fe89c]">Videoaula concluída</span>
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label="Assistir do início"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4cc77a] text-[#052110] px-3 py-1.5 text-xs font-bold hover:brightness-105"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Assistir do início</span>
              </button>
            </div>
          )}

          {!playing && !hasEnded && elapsedSec === 0 && (
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={`Reproduzir ${script.title}`}
              className="absolute right-5 bottom-20 md:right-7 md:bottom-24 inline-flex items-center gap-2 rounded-xl bg-[#4cc77a] text-[#052110] px-4 py-2.5 text-xs font-bold shadow-xl hover:brightness-105 transition-transform"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {sceneHasCustomVoice ? 'Assistir com sua voz' : 'Assistir videoaula'}
              </span>
            </button>
          )}
        </div>

        {/* Scrubber Progress Bar */}
        <div className="h-1.5 w-full bg-[rgba(255,255,255,0.12)]">
          <div
            className="h-full bg-[#4cc77a] transition-all duration-200"
            style={{ width: `${hasEnded ? 100 : totalPct}%` }}
          />
        </div>

        {/* Player Controls Bar */}
        <div className="px-4 py-2.5 bg-[#081910] border-t border-[rgba(255,255,255,0.1)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4cc77a] text-[#052110] px-3 py-1.5 font-bold hover:brightness-105 whitespace-nowrap shrink-0"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{playing ? 'Pausar' : hasEnded ? 'Recomeçar' : elapsedSec > 0 ? 'Continuar' : 'Reproduzir'}</span>
            </button>

            <button
              type="button"
              disabled={safeIdx <= 0}
              onClick={() => handleGoScene(safeIdx - 1)}
              aria-label="Slide anterior"
              className="h-8 w-8 rounded-lg border border-[rgba(255,255,255,0.16)] grid place-items-center text-[#d5f3dc] hover:border-[#8fe89c] disabled:opacity-35"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={safeIdx >= scenes.length - 1}
              onClick={() => handleGoScene(safeIdx + 1)}
              aria-label="Próximo slide"
              className="h-8 w-8 rounded-lg border border-[rgba(255,255,255,0.16)] grid place-items-center text-[#d5f3dc] hover:border-[#8fe89c] disabled:opacity-35"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <span className="ml-1.5 font-mono-num text-[#cbead2] whitespace-nowrap">
              Slide {safeIdx + 1}/{scenes.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : 1))}
              aria-label="Velocidade de reprodução"
              className="rounded-lg border border-[rgba(255,255,255,0.16)] px-2.5 py-1.5 font-mono-num font-semibold text-[#d5f3dc] hover:border-[#8fe89c] whitespace-nowrap shrink-0"
            >
              {speed}x
            </button>

            <button
              type="button"
              onClick={() => {
                if (!muted) stopAudio();
                setMuted((m) => !m);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-[rgba(255,255,255,0.16)] px-2.5 py-1.5 font-semibold text-[#d5f3dc] hover:border-[#8fe89c] whitespace-nowrap shrink-0"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Sem áudio' : 'Áudio ativo'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowSubtitles((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold whitespace-nowrap shrink-0 ${
                showSubtitles
                  ? 'border-[#8fe89c] text-[#8fe89c]'
                  : 'border-[rgba(255,255,255,0.16)] text-[#d5f3dc]'
              }`}
            >
              <Captions className="h-3.5 w-3.5" />
              <span>Legendas</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              className="h-8 w-8 rounded-lg border border-[rgba(255,255,255,0.16)] grid place-items-center text-[#d5f3dc] hover:border-[#8fe89c]"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Custom Voice Studio Bar — No robotic voice */}
      <div className="px-4 py-3 bg-[var(--surface)] border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <strong className="text-xs font-bold text-[var(--ink)]">
              Usar a minha voz neste slide (Slide {safeIdx + 1}/{scenes.length})
            </strong>
            {sceneHasCustomVoice ? (
              <span className="text-[11px] font-bold text-[var(--accent)]">
                · Gravada (voz humana real)
              </span>
            ) : aiConfigured ? (
              <span className="text-[11px] text-[var(--muted)]">
                · Usando narração neural natural até você gravar a sua
              </span>
            ) : (
              <span className="text-[11px] text-[var(--muted)]">
                · Sem voz robotizada — grave ou envie seu áudio para narrar
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--muted)]">
            Leia a legenda exibida no vídeo acima ao gravar. Sua gravação fica salva neste navegador
            e também sai no vídeo baixado (.webm).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleUploadAudioFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleToggleRecordVoice}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              isRecordingCurrent
                ? 'bg-[var(--danger)] text-white'
                : 'bg-[var(--accent)] text-[var(--accent-ink)] hover:brightness-105'
            }`}
          >
            {isRecordingCurrent ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Parar gravação ({recordingSecs}s)</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                <span>{sceneHasCustomVoice ? 'Regravar minha voz' : 'Gravar minha voz'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Enviar áudio</span>
          </button>

          {sceneHasCustomVoice && (
            <>
              <button
                type="button"
                onClick={handlePreviewMyVoice}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--accent)] whitespace-nowrap shrink-0"
              >
                {previewingVoice ? (
                  <Pause className="h-3.5 w-3.5 text-[var(--accent)]" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[var(--accent)]" />
                )}
                <span>{previewingVoice ? 'Parar' : 'Ouvir minha voz'}</span>
              </button>

              <button
                type="button"
                onClick={handleDeleteMyVoice}
                aria-label="Remover gravação da cena"
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--danger)] hover:border-[var(--danger)] whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remover</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Chapter Timeline Buttons */}
      <div className="p-3 bg-[var(--surface-2)] border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {scenes.map((sc, i) => {
            const hasRec = Boolean(voiceUrls[sc.id]);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleGoScene(i)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-left transition-colors whitespace-nowrap shrink-0 ${
                  i === safeIdx
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {hasRec && <Mic className="h-3 w-3 text-[var(--accent)] shrink-0" />}
                <span>{sc.title}</span>
              </button>
            );
          })}
        </div>

        {onPracticeTour && (
          <button
            type="button"
            onClick={onPracticeTour}
            className="text-xs font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0"
          >
            Fazer passo a passo guiado →
          </button>
        )}
      </div>

      {voiceModalOpen && onUpdateVoiceProfile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configuração de voz da IA"
          className="fixed inset-0 z-[75] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setVoiceModalOpen(false);
          }}
        >
          <div className="w-full max-w-[760px] rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 md:p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <strong className="text-sm font-bold">Substituir voz padrão pela sua voz</strong>
              <button
                type="button"
                onClick={() => setVoiceModalOpen(false)}
                aria-label="Fechar"
                className="h-8 w-8 rounded-lg border border-[var(--line)] bg-[var(--surface)] grid place-items-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VoiceConfigPanel
              speakerName={speakerName}
              aiConfigured={aiConfigured}
              voiceProfile={voiceProfile}
              onUpdateVoiceProfile={onUpdateVoiceProfile}
              onToast={(msg) => onToast?.(msg)}
            />
          </div>
        </div>
      )}
    </section>
  );
}
