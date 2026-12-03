import React, { useEffect, useRef, useState } from 'react';
import {
  BLEND_MODES,
  BlendModeId,
  CodeStylePreset,
  DEFAULT_EFFECTS,
  EditorLayer,
  EffectMaskShape,
  LayerEffects,
  RasterLayer,
  SVG_MASK_PRESETS,
  ToolId,
  Transform3D,
} from '../types/editor';
import { hasActive3DTransform } from '../utils/canvasOps';
import { SvgShapePreset } from '../utils/codeStyleEngine';
import {
  KeySoundVariant,
  playMechanicalKeyDown,
  playMechanicalKeyUp,
} from '../utils/keyboardSound';
import { Transform3DPanel } from './Transform3DPanel';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Lock,
  MousePointer2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface RightLayersSidebarProps {
  layers: EditorLayer[];
  activeLayerId: string | null;
  revision: number;
  onSelectLayer: (id: string | null) => void;
  onAddRasterLayer: () => void;
  onAddEffectLayer: (shape: EffectMaskShape) => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onMoveLayerOrder: (id: string, dir: 'up' | 'down') => void;
  onUpdateLayer: (id: string, patch: Partial<EditorLayer>) => void;
  onUpdateLayerEffects: (id: string, patch: Partial<LayerEffects>) => void;
  onUpdateEffectMask: (
    id: string,
    patch: Partial<{
      shape: EffectMaskShape;
      width: number;
      height: number;
      borderRadius: number;
      svgPath: string;
      svgPresetName: string;
      feather: number;
      invertMask: boolean;
    }>
  ) => void;
  onToggleMaskEdit: (id: string) => void;
  onClearLayerMask: (id: string) => void;
  onInvertLayerMask: (id: string) => void;
  // 3D Angles Manager & Code Style Engine callbacks
  onUpdateLayer3D: (id: string, patch: Partial<Transform3D>) => void;
  onResetLayer3D: (id: string) => void;
  onApply3DToAllCards: (t3d: Transform3D) => void;
  onApplyCodeStyleSvg: (
    preset: CodeStylePreset,
    svgInput: string,
    options: { separateLayers: boolean; targetSize: number; fallbackPreset?: SvgShapePreset }
  ) => void;
  onApplyCodeStyleToActiveLayer: (
    preset: CodeStylePreset,
    separateLayers: boolean
  ) => void;
  // Interactive Keycap Command Pad + Nudge Step props
  nudgeStep: number;
  onChangeNudgeStep: (step: number) => void;
  pressedKeys: Set<string>;
  virtualCtrl: boolean;
  virtualShift: boolean;
  dupChordArmed: boolean;
  onSetVirtualCtrl: (active: boolean) => void;
  onSetVirtualShift: (active: boolean) => void;
  onSetDupChordHeld: (active: boolean) => void;
  onKeyCommand: (
    cmd:
      | 'copy'
      | 'paste'
      | 'duplicate-arm'
      | 'select-all'
      | 'escape-to-arrow'
      | 'delete'
      | 'arrow-up'
      | 'arrow-down'
      | 'arrow-left'
      | 'arrow-right',
    multiplier?: number
  ) => void;
  activeTool?: ToolId;
  initialTab?: 'layers' | 'effects' | '3d' | 'code';
  onChangeDrawerTab?: (tab: 'layers' | 'effects' | '3d' | 'code') => void;
  zoom?: number;
  onChangeZoom?: (next: number) => void;
  panelWidth?: number;
  compact?: boolean;
  onlyKeycaps?: boolean;
}

export const RightLayersSidebar: React.FC<RightLayersSidebarProps> = ({
  layers,
  activeLayerId,
  revision,
  onSelectLayer,
  onAddRasterLayer,
  onAddEffectLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onMoveLayerOrder,
  onUpdateLayer,
  onUpdateLayerEffects,
  onUpdateEffectMask,
  onToggleMaskEdit,
  onClearLayerMask,
  onInvertLayerMask,
  onUpdateLayer3D,
  onResetLayer3D,
  onApply3DToAllCards,
  onApplyCodeStyleSvg,
  onApplyCodeStyleToActiveLayer,
  nudgeStep,
  onChangeNudgeStep,
  pressedKeys,
  virtualCtrl,
  virtualShift,
  dupChordArmed,
  onSetVirtualCtrl,
  onSetVirtualShift,
  onSetDupChordHeld,
  onKeyCommand,
  activeTool,
  initialTab = 'layers',
  onChangeDrawerTab,
  zoom = 1,
  onChangeZoom,
  panelWidth = 310,
  compact = false,
  onlyKeycaps = false,
}) => {
  const [drawerTab, setDrawerTabState] = useState<'layers' | 'effects' | '3d' | 'code'>(initialTab);
  const setDrawerTab = (next: 'layers' | 'effects' | '3d' | 'code') => {
    setDrawerTabState(next);
    onChangeDrawerTab?.(next);
  };
  const [stepDraft, setStepDraft] = useState<string>(String(nudgeStep));
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [heldKeys, setHeldKeys] = useState<Set<string>>(() => new Set());
  const keyPointersRef = useRef<Map<string, Set<number>>>(new Map());
  const holdTimerRef = useRef<number | null>(null);
  const holdCountRef = useRef<number>(0);
  const activeArrowKeyRef = useRef<string | null>(null);

  // Live refs so multi-touch chording on iPad (holding Ctrl / Ctrl+D while tapping arrows) never reads stale values
  const virtualCtrlRef = useRef(virtualCtrl);
  virtualCtrlRef.current = virtualCtrl;
  const dupChordArmedRef = useRef(dupChordArmed);
  dupChordArmedRef.current = dupChordArmed;
  const onKeyCommandRef = useRef(onKeyCommand);
  onKeyCommandRef.current = onKeyCommand;

  const playDown = (variant: KeySoundVariant = 'standard', vol = 1) => {
    if (soundEnabled) playMechanicalKeyDown(variant, vol);
  };
  const playUp = (variant: KeySoundVariant = 'standard') => {
    if (soundEnabled) playMechanicalKeyUp(variant);
  };

  useEffect(() => {
    setDrawerTabState(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setStepDraft(String(nudgeStep));
  }, [nudgeStep]);

  const setKeyHeld = (keyId: string, pointerId: number, active: boolean): boolean => {
    let set = keyPointersRef.current.get(keyId);
    if (!set) {
      set = new Set();
      keyPointersRef.current.set(keyId, set);
    }
    const wasEmpty = set.size === 0;
    if (active) {
      set.add(pointerId);
    } else {
      set.delete(pointerId);
    }
    const isNowEmpty = set.size === 0;
    if (wasEmpty !== isNowEmpty) {
      setHeldKeys((prev) => {
        const next = new Set(prev);
        if (isNowEmpty) next.delete(keyId);
        else next.add(keyId);
        return next;
      });
      return true;
    }
    return false;
  };

  const stopArrowHold = (withUpSound = false) => {
    const wasHolding =
      holdTimerRef.current !== null ||
      holdCountRef.current > 0 ||
      activeArrowKeyRef.current !== null;
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdCountRef.current = 0;
    activeArrowKeyRef.current = null;
    if (withUpSound && wasHolding) {
      playUp('arrow');
    }
  };

  useEffect(() => {
    return () => {
      stopArrowHold(false);
      onSetVirtualCtrl(false);
      onSetVirtualShift(false);
      onSetDupChordHeld(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capturePointerSafe = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unavailable
    }
  };

  const releasePointerSafe = (e: React.PointerEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleActionKeyDown = (
    keyId: string,
    cmd: 'copy' | 'paste' | 'select-all' | 'escape-to-arrow' | 'delete',
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    capturePointerSafe(e);
    const changed = setKeyHeld(keyId, e.pointerId, true);
    if (changed) {
      playDown('standard');
      onKeyCommandRef.current(cmd);
    }
  };

  const handleActionKeyUp = (
    keyId: string,
    e: React.PointerEvent<HTMLButtonElement>,
    withSound: boolean
  ) => {
    releasePointerSafe(e);
    const changed = setKeyHeld(keyId, e.pointerId, false);
    if (changed && withSound) {
      playUp('standard');
    }
  };

  const handleModifierKeyDown = (
    keyId: 'shift' | 'ctrl' | 'dup',
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    capturePointerSafe(e);
    const changed = setKeyHeld(keyId, e.pointerId, true);
    if (changed) {
      playDown(keyId === 'dup' ? 'standard' : 'modifier');
      if (keyId === 'shift') onSetVirtualShift(true);
      else if (keyId === 'ctrl') onSetVirtualCtrl(true);
      else onSetDupChordHeld(true);
    }
  };

  const handleModifierKeyUp = (
    keyId: 'shift' | 'ctrl' | 'dup',
    e: React.PointerEvent<HTMLButtonElement>,
    withSound: boolean
  ) => {
    releasePointerSafe(e);
    const changed = setKeyHeld(keyId, e.pointerId, false);
    if (changed) {
      if (withSound) playUp(keyId === 'dup' ? 'standard' : 'modifier');
      if (keyId === 'shift') onSetVirtualShift(false);
      else if (keyId === 'ctrl') onSetVirtualCtrl(false);
      else onSetDupChordHeld(false);
    }
  };

  const startArrowHold = (
    cmd: 'arrow-up' | 'arrow-down' | 'arrow-left' | 'arrow-right',
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    capturePointerSafe(e);
    setKeyHeld(cmd, e.pointerId, true);

    stopArrowHold(false);
    activeArrowKeyRef.current = cmd;
    playDown('arrow', 1);
    // Immediate single press at 1x step (or Ctrl / Ctrl+D multi-touch chord command)
    onKeyCommandRef.current(cmd, 1);
    if (virtualCtrlRef.current || dupChordArmedRef.current) {
      holdCountRef.current = 1;
      return;
    }

    holdCountRef.current = 1;
    holdTimerRef.current = window.setInterval(() => {
      if (virtualCtrlRef.current || dupChordArmedRef.current) return;
      holdCountRef.current += 1;
      const ticks = holdCountRef.current;
      // Progressive acceleration while finger stays resting on the arrow key
      const mult =
        ticks < 5
          ? 1
          : ticks < 10
          ? 3
          : ticks < 18
          ? 8
          : ticks < 28
          ? 18
          : 35;
      if (ticks % 2 === 0) playDown('arrow', 0.42);
      onKeyCommandRef.current(cmd, mult);
    }, 65);
  };

  const endArrowHold = (
    cmd: 'arrow-up' | 'arrow-down' | 'arrow-left' | 'arrow-right',
    e: React.PointerEvent<HTMLButtonElement>,
    withSound: boolean
  ) => {
    releasePointerSafe(e);
    const changed = setKeyHeld(cmd, e.pointerId, false);
    if (changed && activeArrowKeyRef.current === cmd) {
      stopArrowHold(withSound);
    }
  };

  const activeLayer = layers.find((l) => l.id === activeLayerId) ?? null;

  const holdStatusLabel =
    virtualCtrl && virtualShift
      ? 'Ctrl + Shift نشط'
      : dupChordArmed
      ? 'Ctrl+D: ← / → أو اسحب'
      : virtualShift
      ? 'Shift مضغوط'
      : virtualCtrl
      ? 'Ctrl مضغوط'
      : 'اضغط مطوّلاً · iPad';

  const keycapSection = (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className={`shrink-0 keyboard-deck text-[#e4e6eb] p-2.5 flex flex-col gap-2 ${
        onlyKeycaps ? 'rounded-xl' : ''
      }`}
    >
      {/* Editable Step Input Box + Hold Status + Mechanical Audio Toggle inside Dark Gray Keyboard Deck */}
      <div className="flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1.5">
          <span className="text-[#b6bcc8] font-medium whitespace-nowrap">
            خطوة السهم
          </span>
          <input
            type="number"
            min={0.05}
            max={100}
            step={0.1}
            value={stepDraft}
            onChange={(e) => {
              setStepDraft(e.target.value);
              const parsed = parseFloat(e.target.value);
              if (!isNaN(parsed) && parsed > 0) {
                onChangeNudgeStep(Math.min(200, Math.max(0.01, parsed)));
              }
            }}
            title="مقدار حركة العنصر بالبكسل مع كل ضغطة سهم (يتسارع تلقائياً مع الضغط المستمر)"
            className="w-14 bg-[#15171a] border border-[#3a3e46] rounded px-1.5 py-0.5 font-mono text-[11px] text-[#f4f5f7] tabular-nums text-center focus:outline-none focus:border-[#c8a96a]"
          />
          <span className="font-mono text-[#9ca3af]">px</span>
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`text-[9.5px] truncate ${
              virtualCtrl || virtualShift || dupChordArmed
                ? 'text-[#e8c98a] font-semibold'
                : 'text-[#9ca3af]'
            }`}
          >
            {holdStatusLabel}
          </span>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            title={soundEnabled ? 'كتم صوت الكيبورد' : 'تشغيل صوت الكيبورد الميكانيكي'}
            className={`p-1 rounded border transition-colors shrink-0 ${
              soundEnabled
                ? 'bg-[#32363e] border-[#4b505c] text-[#e8c98a]'
                : 'bg-[#1a1c20] border-[#2e3138] text-[#727885]'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-3 h-3" />
            ) : (
              <VolumeX className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>

      {/* Recessed Dark Gray Mechanical Keyboard Tray (All Keys True iPad Press-and-Hold Multi-Touch) */}
      <div className="keyboard-tray flex flex-col gap-2">
        {/* Row 1: Ctrl+V, Ctrl+C, Ctrl+D (Hold), Ctrl+A */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleActionKeyDown('v', 'paste', e)}
            onPointerUp={(e) => handleActionKeyUp('v', e, true)}
            onPointerCancel={(e) => handleActionKeyUp('v', e, false)}
            onLostPointerCapture={(e) => handleActionKeyUp('v', e, false)}
            title="لصق فوري بالضغط (Ctrl + V)"
            className={`studio-keycap h-10 text-[11px] font-semibold flex items-center justify-center gap-0.5 ${
              heldKeys.has('v') || pressedKeys.has('v') ? 'is-active' : ''
            }`}
          >
            <span className="text-[9px] opacity-75">Ctrl</span>V
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleActionKeyDown('c', 'copy', e)}
            onPointerUp={(e) => handleActionKeyUp('c', e, true)}
            onPointerCancel={(e) => handleActionKeyUp('c', e, false)}
            onLostPointerCapture={(e) => handleActionKeyUp('c', e, false)}
            title="نسخ فوري بالضغط (Ctrl + C)"
            className={`studio-keycap h-10 text-[11px] font-semibold flex items-center justify-center gap-0.5 ${
              heldKeys.has('c') || pressedKeys.has('c') ? 'is-active' : ''
            }`}
          >
            <span className="text-[9px] opacity-75">Ctrl</span>C
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleModifierKeyDown('dup', e)}
            onPointerUp={(e) => handleModifierKeyUp('dup', e, true)}
            onPointerCancel={(e) => handleModifierKeyUp('dup', e, false)}
            onLostPointerCapture={(e) => handleModifierKeyUp('dup', e, false)}
            title="اضغط مع الاستمرار على Ctrl+D ثم اضغط ← أو → أو اسحب العنصر للتكرار"
            className={`studio-keycap h-10 text-[11px] font-semibold flex items-center justify-center gap-0.5 ${
              heldKeys.has('dup') || dupChordArmed || pressedKeys.has('d') ? 'is-active' : ''
            }`}
          >
            <span className="text-[9px] opacity-75">Ctrl</span>D
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleActionKeyDown('a', 'select-all', e)}
            onPointerUp={(e) => handleActionKeyUp('a', e, true)}
            onPointerCancel={(e) => handleActionKeyUp('a', e, false)}
            onLostPointerCapture={(e) => handleActionKeyUp('a', e, false)}
            title="تحديد الكل بالضغط (Ctrl + A)"
            className={`studio-keycap h-10 text-[11px] font-semibold flex items-center justify-center gap-0.5 ${
              heldKeys.has('a') || pressedKeys.has('a') ? 'is-active' : ''
            }`}
          >
            <span className="text-[9px] opacity-75">Ctrl</span>A
          </button>
        </div>

        {/* Row 2 & 3: Sculpted 3D Hold Shift + Hold Ctrl + Obsidian Accelerating Arrow Pad */}
        <div className="grid grid-cols-5 gap-1.5 items-center">
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleModifierKeyDown('shift', e)}
            onPointerUp={(e) => handleModifierKeyUp('shift', e, true)}
            onPointerCancel={(e) => handleModifierKeyUp('shift', e, false)}
            onLostPointerCapture={(e) => handleModifierKeyUp('shift', e, false)}
            title="اضغط مع الاستمرار أثناء العمل (إضافة تحديد · قفل المحاور · قفل النسبة)"
            className={`studio-keycap-dark col-span-2 h-10 text-[11px] font-semibold flex items-center justify-center gap-1 ${
              heldKeys.has('shift') || virtualShift || pressedKeys.has('shift') ? 'is-active' : ''
            }`}
          >
            <span>Shift</span>
            <span className="text-[11px] opacity-85">⇧</span>
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleActionKeyDown('esc', 'escape-to-arrow', e)}
            onPointerUp={(e) => handleActionKeyUp('esc', e, true)}
            onPointerCancel={(e) => handleActionKeyUp('esc', e, false)}
            onLostPointerCapture={(e) => handleActionKeyUp('esc', e, false)}
            title="الخروج من أي وضع والعودة لأداة السهم / التحديد (Esc)"
            className={`studio-keycap-dark h-10 flex items-center justify-center touch-none ${
              heldKeys.has('esc') || pressedKeys.has('escape') || activeTool === 'move'
                ? 'is-active'
                : ''
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => startArrowHold('arrow-up', e)}
            onPointerUp={(e) => endArrowHold('arrow-up', e, true)}
            onPointerCancel={(e) => endArrowHold('arrow-up', e, false)}
            onLostPointerCapture={(e) => endArrowHold('arrow-up', e, false)}
            title="تحريك للأعلى (الضغط المستمر يسرّع الحركة) · مع Ctrl: قص بخط"
            className={`studio-keycap-dark h-10 flex items-center justify-center touch-none ${
              heldKeys.has('arrow-up') || pressedKeys.has('arrowup') ? 'is-active' : ''
            }`}
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleActionKeyDown('del', 'delete', e)}
            onPointerUp={(e) => handleActionKeyUp('del', e, true)}
            onPointerCancel={(e) => handleActionKeyUp('del', e, false)}
            onLostPointerCapture={(e) => handleActionKeyUp('del', e, false)}
            title="حذف التحديد أو الطبقة النشطة (Delete)"
            className={`studio-keycap-dark h-10 flex flex-col items-center justify-center gap-0.5 touch-none text-rose-200 ${
              heldKeys.has('del') ||
              pressedKeys.has('delete') ||
              pressedKeys.has('backspace')
                ? 'is-active'
                : ''
            }`}
          >
            <Trash2 className="w-3 h-3" />
            <span className="text-[8px] font-bold leading-none">Del</span>
          </button>

          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => handleModifierKeyDown('ctrl', e)}
            onPointerUp={(e) => handleModifierKeyUp('ctrl', e, true)}
            onPointerCancel={(e) => handleModifierKeyUp('ctrl', e, false)}
            onLostPointerCapture={(e) => handleModifierKeyUp('ctrl', e, false)}
            title="اضغط مع الاستمرار أثناء العمل (طرح تحديد · تنقّل صفحات · قص · إلغاء تحديد)"
            className={`studio-keycap col-span-2 h-10 text-[11px] font-semibold ${
              heldKeys.has('ctrl') || virtualCtrl || pressedKeys.has('control') ? 'is-active' : ''
            }`}
          >
            Ctrl
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => startArrowHold('arrow-left', e)}
            onPointerUp={(e) => endArrowHold('arrow-left', e, true)}
            onPointerCancel={(e) => endArrowHold('arrow-left', e, false)}
            onLostPointerCapture={(e) => endArrowHold('arrow-left', e, false)}
            title="تحريك لليسار (الضغط المستمر يسرّع الحركة) · مع Ctrl: صفحة سابقة · مع Ctrl+D: تكرار يسار"
            className={`studio-keycap-dark h-10 flex items-center justify-center touch-none ${
              heldKeys.has('arrow-left') || pressedKeys.has('arrowleft') ? 'is-active' : ''
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => startArrowHold('arrow-down', e)}
            onPointerUp={(e) => endArrowHold('arrow-down', e, true)}
            onPointerCancel={(e) => endArrowHold('arrow-down', e, false)}
            onLostPointerCapture={(e) => endArrowHold('arrow-down', e, false)}
            title="تحريك للأسفل (الضغط المستمر يسرّع الحركة) · مع Ctrl: قص بمضلع"
            className={`studio-keycap-dark h-10 flex items-center justify-center touch-none ${
              heldKeys.has('arrow-down') || pressedKeys.has('arrowdown') ? 'is-active' : ''
            }`}
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => startArrowHold('arrow-right', e)}
            onPointerUp={(e) => endArrowHold('arrow-right', e, true)}
            onPointerCancel={(e) => endArrowHold('arrow-right', e, false)}
            onLostPointerCapture={(e) => endArrowHold('arrow-right', e, false)}
            title="تحريك لليمين (الضغط المستمر يسرّع الحركة) · مع Ctrl: صفحة تالية · مع Ctrl+D: تكرار يمين"
            className={`studio-keycap-dark h-10 flex items-center justify-center touch-none ${
              heldKeys.has('arrow-right') || pressedKeys.has('arrowright') ? 'is-active' : ''
            }`}
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  if (onlyKeycaps) {
    return keycapSection;
  }

  return (
    <aside
      style={!compact ? { width: `${panelWidth}px` } : undefined}
      className={`right-dark-panel ${
        compact ? 'w-full h-full' : 'shrink-0 border-l border-[var(--studio-border)]'
      } bg-[var(--studio-panel)] text-[var(--studio-text)] flex flex-col justify-between overflow-hidden select-none`}
    >
      {/* Main Upper Area: Vertical Studio Strip + Layers/Effects Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!compact && (
          <div className="w-10 shrink-0 bg-[var(--studio-strip-bg)] border-r border-[var(--studio-strip-border)] flex flex-col items-center py-3 gap-3">
            <button
              type="button"
              onClick={() => setDrawerTab('layers')}
              title="Layers Stack"
              className={`w-8 py-2.5 rounded flex flex-col items-center gap-1 transition-colors ${
                drawerTab === 'layers'
                  ? 'bg-white/20 text-white'
                  : 'text-[var(--studio-strip-text)]/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span className="text-[9px] font-semibold">Layers</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerTab('effects')}
              title="Element & Independent Effect Layers"
              className={`w-8 py-2 rounded flex flex-col items-center gap-0.5 transition-colors ${
                drawerTab === 'effects'
                  ? 'bg-white/20 text-white'
                  : 'text-[var(--studio-strip-text)]/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="text-[9px] font-semibold">FX</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerTab('3d')}
              title="إدارة الزوايا ثلاثية الأبعاد (3D Angles)"
              className={`w-8 py-2 rounded flex flex-col items-center gap-0.5 transition-colors ${
                drawerTab === '3d'
                  ? 'bg-white/20 text-white'
                  : 'text-[var(--studio-strip-text)]/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Box className="w-4 h-4" />
              <span className="text-[9px] font-semibold">3D</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerTab('code')}
              title="الأنماط الكودية للأشكال و SVG (Code Styles)"
              className={`w-8 py-2 rounded flex flex-col items-center gap-0.5 transition-colors ${
                drawerTab === 'code'
                  ? 'bg-white/20 text-white'
                  : 'text-[var(--studio-strip-text)]/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span className="text-[9px] font-semibold">Code</span>
            </button>

            <div className="mt-auto flex flex-col items-center gap-2 pb-1">
              {onChangeZoom && (
                <div className="flex flex-col items-center gap-0.5 bg-[#2a2c32] border border-[#3d414a] text-[#f3f4f6] rounded-md py-1 px-0.5 shadow-sm mb-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeZoom(Math.min(2.5, +(zoom + 0.15).toFixed(2)))
                    }
                    title="Zoom In"
                    className="p-0.5 rounded hover:bg-white/15"
                  >
                    <ZoomIn className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeZoom(1)}
                    title="Reset Zoom to 100%"
                    className="font-mono text-[8.5px] font-bold tabular-nums leading-none py-0.5 text-white"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeZoom(Math.max(0.25, +(zoom - 0.15).toFixed(2)))
                    }
                    title="Zoom Out"
                    className="p-0.5 rounded hover:bg-white/15"
                  >
                    <ZoomOut className="w-3 h-3" />
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={onAddRasterLayer}
                title="Add New Raster Layer"
                className="w-7 h-7 rounded bg-white/15 hover:bg-white/25 text-[var(--studio-strip-text)] flex items-center justify-center transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddEffectLayer('circle');
                  setDrawerTab('effects');
                }}
                title="Add Independent Effect Layer"
                className="w-7 h-7 rounded bg-white/15 hover:bg-white/25 text-[var(--studio-strip-text)] flex items-center justify-center transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Blend Mode & Opacity Bar */}
          <div className="p-2.5 bg-[var(--studio-panel-alt)] border-b border-[var(--studio-border)] flex flex-col gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <select
                value={activeLayer?.blendMode ?? 'source-over'}
                disabled={!activeLayer}
                onChange={(e) => {
                  if (activeLayer) {
                    onUpdateLayer(activeLayer.id, {
                      blendMode: e.target.value as BlendModeId,
                    });
                  }
                }}
                aria-label="Blend Mode"
                className="flex-1 bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-2 py-1 text-[10px] text-[var(--studio-text)] focus:outline-none focus:border-[var(--studio-accent)] disabled:opacity-40"
              >
                {BLEND_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <span className="font-mono text-[10px] text-[var(--studio-text-muted)] tabular-nums w-9 text-right">
                {activeLayer ? `${activeLayer.opacity}%` : '--'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[var(--studio-text-muted)]">Opacity</span>
              <input
                type="range"
                min={0}
                max={100}
                disabled={!activeLayer}
                value={activeLayer?.opacity ?? 100}
                onChange={(e) => {
                  if (activeLayer) {
                    onUpdateLayer(activeLayer.id, { opacity: Number(e.target.value) });
                  }
                }}
                className="studio-slider flex-1"
              />
            </div>
          </div>

          {drawerTab === 'layers' ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-2.5 py-1.5 border-b border-[var(--studio-border-subtle)] flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => onSelectLayer(null)}
                  className="text-[var(--studio-text-muted)] hover:text-[var(--studio-text)] text-[10px]"
                  title="Deselect active layer"
                >
                  {activeLayer ? 'Clear Selection' : 'No Layer Selected'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={onAddRasterLayer}
                    className="px-2 py-0.5 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[10px] text-[var(--studio-text)] flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Layer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onAddEffectLayer('circle');
                      setDrawerTab('effects');
                    }}
                    className="px-2 py-0.5 rounded bg-[var(--studio-accent-soft)] hover:opacity-90 border border-[var(--studio-accent)] text-[10px] text-[var(--studio-accent-text)] flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    FX Layer
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto studio-scrollbar p-2 flex flex-col gap-1.5">
                {layers.map((layer, index) => (
                  <LayerCard
                    key={layer.id}
                    layer={layer}
                    isActive={layer.id === activeLayerId}
                    isFirst={index === 0}
                    isLast={index === layers.length - 1}
                    revision={revision}
                    onSelect={() => onSelectLayer(layer.id)}
                    onToggleVisible={() =>
                      onUpdateLayer(layer.id, { visible: !layer.visible })
                    }
                    onToggleLock={() =>
                      onUpdateLayer(layer.id, { locked: !layer.locked })
                    }
                    onMoveUp={() => onMoveLayerOrder(layer.id, 'up')}
                    onMoveDown={() => onMoveLayerOrder(layer.id, 'down')}
                    onDuplicate={() => onDuplicateLayer(layer.id)}
                    onDelete={() => onDeleteLayer(layer.id)}
                    onOpenEffects={() => {
                      onSelectLayer(layer.id);
                      setDrawerTab('effects');
                    }}
                    onToggleMaskEdit={() => onToggleMaskEdit(layer.id)}
                    onInvertMask={() => onInvertLayerMask(layer.id)}
                    onClearMask={() => onClearLayerMask(layer.id)}
                  />
                ))}
              </div>
            </div>
          ) : drawerTab === '3d' || drawerTab === 'code' ? (
            <Transform3DPanel
              mode={drawerTab}
              activeLayer={activeLayer}
              onUpdateLayer3D={onUpdateLayer3D}
              onResetLayer3D={onResetLayer3D}
              onApply3DToAllCards={onApply3DToAllCards}
              onApplyCodeStyleSvg={onApplyCodeStyleSvg}
              onApplyCodeStyleToActiveLayer={onApplyCodeStyleToActiveLayer}
            />
          ) : (
            <div className="flex-1 overflow-y-auto studio-scrollbar p-2.5 flex flex-col gap-3">
              {!activeLayer ? (
                <div className="text-xs text-[var(--studio-text-muted)] text-center py-8">
                  Select a Raster Layer or an Independent Effect Layer to edit effects.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-semibold text-[var(--studio-accent-text)]">
                      {activeLayer.type === 'effect'
                        ? 'Scope B · Independent Effect Layer'
                        : 'Scope A · Element-Level Effects'}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayerEffects(activeLayer.id, { ...DEFAULT_EFFECTS })
                      }
                      title="Reset all effects"
                      className="p-1.5 rounded bg-[var(--studio-surface)] hover:bg-[var(--studio-surface-hover)] border border-[var(--studio-border)] text-[var(--studio-text)]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {activeLayer.type === 'effect' && (
                    <div className="bg-[var(--studio-surface)] border border-[var(--studio-border)] rounded-md p-2 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[10px] font-semibold text-[var(--studio-text-muted)]">
                          Effect Mask Shape
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateEffectMask(activeLayer.id, {
                              shape: 'rect',
                              borderRadius: 26,
                              feather: 0,
                              invertMask: false,
                            });
                            onUpdateLayerEffects(activeLayer.id, {
                              ...DEFAULT_EFFECTS,
                              blur: 22,
                              brightness: 90,
                              contrast: 106,
                              saturate: 128,
                              tintColor: '#1f1a17',
                              tintAmount: 38,
                            });
                          }}
                          className="px-2 py-0.5 rounded bg-[#c8a96a]/15 hover:bg-[#c8a96a]/25 border border-[#c8a96a]/45 text-[9.5px] font-bold text-[#e7cf9c] whitespace-nowrap cursor-pointer transition-colors"
                        >
                          نمط نافذة بلر جاهز
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {(
                          [
                            { id: 'rect', label: 'Rectangle' },
                            { id: 'circle', label: 'Circle' },
                            { id: 'svg', label: 'SVG Path' },
                            { id: 'custom-selection', label: 'Custom Crop' },
                          ] as { id: EffectMaskShape; label: string }[]
                        ).map((sh) => (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() =>
                              onUpdateEffectMask(activeLayer.id, { shape: sh.id })
                            }
                            className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                              activeLayer.mask.shape === sh.id
                                ? 'bg-[var(--studio-accent)] text-white'
                                : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
                            }`}
                          >
                            {sh.label}
                          </button>
                        ))}
                      </div>

                      {activeLayer.mask.shape === 'svg' && (
                        <div className="flex flex-col gap-1.5">
                          <div className="grid grid-cols-3 gap-1">
                            {SVG_MASK_PRESETS.map((preset) => (
                              <button
                                key={preset.name}
                                type="button"
                                onClick={() =>
                                  onUpdateEffectMask(activeLayer.id, {
                                    svgPath: preset.path,
                                    svgPresetName: preset.name,
                                  })
                                }
                                className={`px-1.5 py-1 rounded text-[10px] truncate ${
                                  activeLayer.mask.svgPresetName === preset.name
                                    ? 'bg-[var(--studio-accent)] text-white'
                                    : 'bg-[var(--studio-panel-alt)] text-[var(--studio-text-muted)]'
                                }`}
                              >
                                {preset.name}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={activeLayer.mask.svgPath}
                            onChange={(e) =>
                              onUpdateEffectMask(activeLayer.id, {
                                svgPath: e.target.value,
                                svgPresetName: 'Custom',
                              })
                            }
                            placeholder="SVG path d (0..100 viewBox)"
                            className="w-full bg-[var(--studio-input)] border border-[var(--studio-border)] rounded px-2 py-1 font-mono text-[10px] text-[var(--studio-text)]"
                          />
                        </div>
                      )}

                      {activeLayer.mask.shape !== 'custom-selection' && (
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <label className="flex flex-col gap-0.5 text-[var(--studio-text-muted)]">
                            Width ({Math.round(activeLayer.mask.width)}px)
                            <input
                              type="range"
                              min={40}
                              max={900}
                              value={activeLayer.mask.width}
                              onChange={(e) =>
                                onUpdateEffectMask(activeLayer.id, {
                                  width: Number(e.target.value),
                                })
                              }
                              className="studio-slider"
                            />
                          </label>
                          <label className="flex flex-col gap-0.5 text-[var(--studio-text-muted)]">
                            Height ({Math.round(activeLayer.mask.height)}px)
                            <input
                              type="range"
                              min={40}
                              max={620}
                              value={activeLayer.mask.height}
                              onChange={(e) =>
                                onUpdateEffectMask(activeLayer.id, {
                                  height: Number(e.target.value),
                                })
                              }
                              className="studio-slider"
                            />
                          </label>
                        </div>
                      )}

                      {activeLayer.mask.shape === 'rect' && (
                        <label className="flex flex-col gap-0.5 text-[10px] text-[var(--studio-text-muted)]">
                          <span className="flex items-center justify-between">
                            <span>استدارة الزوايا (Corner Radius)</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(activeLayer.mask.borderRadius ?? 0)}px
                            </span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={80}
                            value={activeLayer.mask.borderRadius ?? 0}
                            onChange={(e) =>
                              onUpdateEffectMask(activeLayer.id, {
                                borderRadius: Number(e.target.value),
                              })
                            }
                            className="studio-slider"
                          />
                        </label>
                      )}

                      <div className="flex items-center justify-between text-[10px] pt-0.5">
                        <label className="flex items-center gap-1.5 text-[var(--studio-text)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={activeLayer.mask.invertMask}
                            onChange={(e) =>
                              onUpdateEffectMask(activeLayer.id, {
                                invertMask: e.target.checked,
                              })
                            }
                            className="accent-[var(--studio-accent)]"
                          />
                          Invert Mask
                        </label>
                        <span className="font-mono text-[var(--studio-text-muted)]">
                          Feather {activeLayer.mask.feather}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={28}
                        value={activeLayer.mask.feather}
                        onChange={(e) =>
                          onUpdateEffectMask(activeLayer.id, {
                            feather: Number(e.target.value),
                          })
                        }
                        className="studio-slider"
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-2">
                    <EffectSlider
                      label="Brightness"
                      value={activeLayer.effects.brightness}
                      min={20}
                      max={200}
                      unit="%"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { brightness: v })
                      }
                    />
                    <EffectSlider
                      label="Contrast"
                      value={activeLayer.effects.contrast}
                      min={20}
                      max={200}
                      unit="%"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { contrast: v })
                      }
                    />
                    <EffectSlider
                      label="Saturation"
                      value={activeLayer.effects.saturate}
                      min={0}
                      max={200}
                      unit="%"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { saturate: v })
                      }
                    />
                    <EffectSlider
                      label="Hue Shift"
                      value={activeLayer.effects.hueRotate}
                      min={-180}
                      max={180}
                      unit="°"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { hueRotate: v })
                      }
                    />
                    <EffectSlider
                      label="Gaussian Blur"
                      value={activeLayer.effects.blur}
                      min={0}
                      max={36}
                      unit="px"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { blur: v })
                      }
                    />
                    <EffectSlider
                      label="Invert"
                      value={activeLayer.effects.invert}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { invert: v })
                      }
                    />
                    <EffectSlider
                      label="Sepia"
                      value={activeLayer.effects.sepia}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { sepia: v })
                      }
                    />
                    <EffectSlider
                      label="Grayscale"
                      value={activeLayer.effects.grayscale}
                      min={0}
                      max={100}
                      unit="%"
                      onChange={(v) =>
                        onUpdateLayerEffects(activeLayer.id, { grayscale: v })
                      }
                    />
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <span className="text-[var(--studio-text-muted)]">Color Tint</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={activeLayer.effects.tintColor}
                          onChange={(e) =>
                            onUpdateLayerEffects(activeLayer.id, {
                              tintColor: e.target.value,
                            })
                          }
                          className="w-5 h-5 rounded border border-[var(--studio-border)] bg-transparent cursor-pointer"
                        />
                        <span className="font-mono text-[10px] tabular-nums w-8 text-right">
                          {activeLayer.effects.tintAmount}%
                        </span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={activeLayer.effects.tintAmount}
                      onChange={(e) =>
                        onUpdateLayerEffects(activeLayer.id, {
                          tintAmount: Number(e.target.value),
                        })
                      }
                      className="studio-slider"
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {!compact && keycapSection}
    </aside>
  );
};

interface LayerCardProps {
  layer: EditorLayer;
  isActive: boolean;
  isFirst: boolean;
  isLast: boolean;
  revision: number;
  onSelect: () => void;
  onToggleVisible: () => void;
  onToggleLock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenEffects: () => void;
  onToggleMaskEdit: () => void;
  onInvertMask: () => void;
  onClearMask: () => void;
}

const LayerCard: React.FC<LayerCardProps> = ({
  layer,
  isActive,
  isFirst,
  isLast,
  revision,
  onSelect,
  onToggleVisible,
  onToggleLock,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
  onOpenEffects,
  onToggleMaskEdit,
  onInvertMask,
  onClearMask,
}) => {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = thumbRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (layer.type === 'raster') {
      ctx.drawImage(layer.canvas, 0, 0, c.width, c.height);
    } else {
      ctx.fillStyle = '#1b6d96';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#ffffff';
      if (layer.mask.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(c.width / 2, c.height / 2, c.height * 0.36, 0, Math.PI * 2);
        ctx.fill();
      } else if (layer.mask.shape === 'rect') {
        ctx.fillRect(10, 10, c.width - 20, c.height - 20);
      } else if (layer.mask.shape === 'svg') {
        ctx.save();
        ctx.translate(8, 4);
        ctx.scale((c.width - 16) / 100, (c.height - 8) / 100);
        try {
          ctx.fill(new Path2D(layer.mask.svgPath));
        } catch {
          ctx.fillRect(10, 10, 80, 80);
        }
        ctx.restore();
      } else if (layer.mask.customMaskCanvas) {
        ctx.drawImage(layer.mask.customMaskCanvas, 0, 0, c.width, c.height);
      }
    }
  }, [layer, revision]);

  const rasterLayer = layer.type === 'raster' ? (layer as RasterLayer) : null;

  return (
    <div
      onClick={onSelect}
      className={`rounded-md border p-2 flex flex-col gap-1.5 cursor-pointer transition-colors ${
        isActive
          ? 'bg-[var(--studio-accent-soft)] border-[var(--studio-accent)]'
          : 'bg-[var(--studio-surface)] border-[var(--studio-border)] hover:border-[var(--studio-accent)]/60'
      }`}
    >
      <div className="flex items-start gap-2">
        <div className="w-16 h-12 rounded overflow-hidden checkerboard-sm border border-[var(--studio-border)] shrink-0 relative">
          <canvas ref={thumbRef} width={64} height={48} className="w-full h-full object-contain" />
          {layer.type === 'effect' && (
            <span className="absolute bottom-0.5 right-0.5 bg-[#0f172a]/90 text-[#7dd3fc] text-[9px] font-mono px-1 rounded">
              FX
            </span>
          )}
          {layer.type === 'raster' && hasActive3DTransform(layer.transform3d) && (
            <span className="absolute bottom-0.5 right-0.5 bg-[#4c1d95]/90 text-[#ddd6fe] text-[9px] font-mono px-1 rounded">
              3D
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
          <div className="text-[10px] text-[var(--studio-text-muted)] font-mono tabular-nums flex items-center gap-1.5">
            <span>{BLEND_MODES.find((b) => b.id === layer.blendMode)?.shortLabel ?? 'Normal'}</span>
            <span>·</span>
            <span>{layer.opacity}%</span>
          </div>

          <div className="flex items-center gap-1 pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMoveUp();
              }}
              disabled={isFirst}
              title="Move Layer Up"
              className="p-0.5 rounded hover:bg-white/10 text-[var(--studio-text-muted)] disabled:opacity-25"
            >
              <ChevronUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMoveDown();
              }}
              disabled={isLast}
              title="Move Layer Down"
              className="p-0.5 rounded hover:bg-white/10 text-[var(--studio-text-muted)] disabled:opacity-25"
            >
              <ChevronDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEffects();
              }}
              title="Edit Effects"
              className="p-0.5 rounded hover:bg-white/10 text-[var(--studio-accent-text)]"
            >
              <SlidersHorizontal className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
              }}
              title="Duplicate Layer"
              className="p-0.5 rounded hover:bg-white/10 text-[var(--studio-text-muted)]"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              title="Delete Layer"
              className="p-0.5 rounded hover:bg-white/10 text-rose-500 ml-auto"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleVisible();
            }}
            title={layer.visible ? 'Hide Layer' : 'Show Layer'}
            className={`p-1 rounded transition-colors ${
              layer.visible
                ? 'text-[var(--studio-text)] hover:bg-white/10'
                : 'text-[var(--studio-text-muted)] opacity-50'
            }`}
          >
            {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLock();
            }}
            title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
            className={`p-1 rounded transition-colors ${
              layer.locked
                ? 'text-amber-500'
                : 'text-[var(--studio-text-muted)] hover:bg-white/10'
            }`}
          >
            {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {rasterLayer && rasterLayer.maskCanvas && (
        <div className="flex items-center justify-between gap-1 bg-[var(--studio-panel-alt)] rounded px-2 py-1 text-[10px] border border-[var(--studio-border)]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMaskEdit();
            }}
            className={`font-medium ${
              rasterLayer.editMaskMode
                ? 'text-[var(--studio-accent-text)]'
                : 'text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]'
            }`}
          >
            {rasterLayer.editMaskMode ? 'Painting Mask' : 'Layer Mask'}
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInvertMask();
              }}
              className="text-[var(--studio-text-muted)] hover:text-[var(--studio-text)]"
            >
              Invert
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearMask();
              }}
              className="text-rose-500 hover:underline"
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const EffectSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex flex-col gap-0.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[var(--studio-text-muted)]">{label}</span>
      <span className="font-mono text-[10px] text-[var(--studio-text)] tabular-nums">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="studio-slider w-full"
    />
  </div>
);
