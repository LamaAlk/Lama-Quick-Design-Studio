import { PixelStandardDpi, StrapLengthPreset } from '../types/studio';

export interface StrapLengthPresetMeta {
  id: StrapLengthPreset;
  labelAr: string;
  lengthCm: number;
  noteAr: string;
}

export const STRAP_LENGTH_PRESETS: StrapLengthPresetMeta[] = [
  { id: 'very_short', labelAr: 'قصير جداً', lengthCm: 10, noteAr: 'تعليقة مفاتيح مدمجة' },
  { id: 'short', labelAr: 'قصير', lengthCm: 18, noteAr: 'شريط معصم قصير' },
  { id: 'medium', labelAr: 'وسط', lengthCm: 34, noteAr: 'شريط قياسي متوسط' },
  { id: 'long', labelAr: 'طويل', lengthCm: 52, noteAr: 'حزام طويل للرقبة أو الحقيبة' },
  { id: 'very_long', labelAr: 'طويل جداً', lengthCm: 76, noteAr: 'شريط تعليق طويل جداً' },
];

export const PIXEL_DPI_OPTIONS: Array<{ dpi: PixelStandardDpi; label: string; shortLabel: string }> = [
  { dpi: 96, label: '96 PPI (شاشة معياري)', shortLabel: '96 PPI' },
  { dpi: 150, label: '150 DPI (دقة عرض عالية)', shortLabel: '150 DPI' },
  { dpi: 300, label: '300 DPI (طباعة معياري)', shortLabel: '300 DPI' },
];

export function cmToPx(cm: number, dpi: PixelStandardDpi): number {
  return Math.max(1, Math.round((cm / 2.54) * dpi));
}

export function mmToPx(mm: number, dpi: PixelStandardDpi): number {
  return Math.max(1, Math.round((mm / 25.4) * dpi));
}

export function pxToCm(px: number, dpi: PixelStandardDpi): number {
  return Number(((px / dpi) * 2.54).toFixed(1));
}

export function pxToMm(px: number, dpi: PixelStandardDpi): number {
  return Number(((px / dpi) * 25.4).toFixed(1));
}

export function inferStrapPreset(lengthCm: number): StrapLengthPreset {
  if (lengthCm <= 13) return 'very_short';
  if (lengthCm <= 25) return 'short';
  if (lengthCm <= 42) return 'medium';
  if (lengthCm <= 63) return 'long';
  return 'very_long';
}

export function getStrapPresetLabel(preset: StrapLengthPreset): string {
  return STRAP_LENGTH_PRESETS.find((p) => p.id === preset)?.labelAr ?? 'وسط';
}
