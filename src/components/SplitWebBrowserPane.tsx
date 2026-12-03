import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LibraryImageItem, WebImageResult } from '../types/editor';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardPaste,
  Compass,
  ExternalLink,
  Globe,
  Images,
  Link2,
  Loader2,
  LogIn,
  Magnet,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';

interface SplitWebBrowserPaneProps {
  panelWidth: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  activeTab?: 'pinterest' | 'browse' | 'library';
  onChangeActiveTab?: (tab: 'pinterest' | 'browse' | 'library') => void;
  isCtrlHeld: boolean;
  ctrlPressPulse: number;
  libraryImages: LibraryImageItem[];
  onCaptureToLibrary: (img: WebImageResult) => void;
  onInsertLibraryImage: (item: LibraryImageItem) => void;
  onDeleteLibraryImage: (id: string) => void;
  onUploadToLibrary: (file: File) => void;
  onClose: () => void;
}

type SearchSourceMode = 'all' | 'pinterest';

interface HistoryEntry {
  kind: 'search' | 'url';
  value: string;
  label: string;
  source: SearchSourceMode;
}

// Tactile Explore topics built on Leather, Embossed Paper, Stickers, Fur/Pelt, Tiger, Zebra (English + Arabic!)
const EXPLORE_TACTILE_TOPICS: { label: string; query: string }[] = [
  {
    label: 'خامات الكل',
    query: 'leather paper texture stickers خامات جلد ورق ملصقات',
  },
  {
    label: 'جلد وتضاريس',
    query: 'leather grain texture جلد طبيعي تضاريس',
  },
  {
    label: 'ورق وتضاريس',
    query: 'textured embossed paper ورق تضاريس خامة',
  },
  {
    label: 'ستيكر وملصقات',
    query: 'aesthetic stickers pack ستيكر ملصقات',
  },
  {
    label: 'وبر وفراء',
    query: 'animal fur pelt texture وبر فراء خامة',
  },
  {
    label: 'جلد نمر',
    query: 'tiger fur pattern texture جلد نمر وبر',
  },
  {
    label: 'حمار وحشي',
    query: 'zebra fur pattern texture جلد الحمار الوحشي',
  },
  {
    label: 'ملصقات ورقية',
    query: 'vintage paper stickers ملصقات ورق ستيكر',
  },
];

type TactileCategory =
  | 'leather'
  | 'paper'
  | 'sticker'
  | 'fur'
  | 'tiger'
  | 'zebra'
  | 'general';

const CATEGORY_AR_LABELS: Record<TactileCategory, string> = {
  leather: 'صف الجلد',
  paper: 'صف الورق والتضاريس',
  sticker: 'صف الستيكر والملصقات',
  fur: 'صف الوبر والفراء',
  tiger: 'صف جلد النمر',
  zebra: 'صف الحمار الوحشي',
  general: 'صف متناسق لونياً',
};

interface VisualSignature {
  category: TactileCategory;
  r: number;
  g: number;
  b: number;
  lum: number;
  sat: number;
}

interface MagneticRow {
  id: string;
  label: string;
  category: TactileCategory;
  items: LibraryImageItem[];
  isManualBreak: boolean;
  chainScore?: number; // 0..100 similarity pulled from previous row
}

function detectTactileCategory(title: string): TactileCategory {
  const t = title.toLowerCase();
  if (/zebra|حمار وحشي|وحشي|حمار/.test(t)) return 'zebra';
  if (/tiger|نمر|نمري/.test(t)) return 'tiger';
  if (/sticker|ستيكر|ملصق|ملصقات|scrapbook|decal|collage/.test(t)) return 'sticker';
  if (/leather|cowhide|جلد|جلود|hide|suede/.test(t)) return 'leather';
  if (/fur|pelt|wool|fleece|وبر|فراء|فرو|صوف/.test(t)) return 'fur';
  if (/paper|card|kraft|ورق|تضاريس|كرافت|قرطاسية|emboss|parchment/.test(t)) return 'paper';
  return 'general';
}

function fallbackSignatureFromTitle(title: string): VisualSignature {
  const category = detectTactileCategory(title);
  const presets: Record<TactileCategory, [number, number, number]> = {
    leather: [122, 76, 48],
    paper: [226, 218, 204],
    sticker: [215, 130, 155],
    fur: [158, 138, 118],
    tiger: [204, 128, 46],
    zebra: [92, 92, 96],
    general: [130, 136, 146],
  };
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) | 0;
  }
  const [br, bg, bb] = presets[category];
  const jitter = (shift: number) => (((hash >> shift) & 31) - 16) * 1.1;
  const r = Math.max(0, Math.min(255, br + jitter(0)));
  const g = Math.max(0, Math.min(255, bg + jitter(5)));
  const b = Math.max(0, Math.min(255, bb + jitter(10)));
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const sat = max === 0 ? 0 : (max - min) / max;
  return { category, r, g, b, lum, sat };
}

function computeSignatureSimilarity(a: VisualSignature, b: VisualSignature): number {
  const dr = (a.r - b.r) / 255;
  const dg = (a.g - b.g) / 255;
  const db = (a.b - b.b) / 255;
  const colorDist = Math.sqrt(dr * dr + dg * dg + db * db) / Math.sqrt(3);
  const colorSim = Math.max(0, 1 - colorDist);
  const lumSim = 1 - Math.abs(a.lum - b.lum);
  const catBonus =
    a.category === b.category
      ? a.category === 'general'
        ? 0.12
        : 0.48
      : (a.category === 'tiger' || a.category === 'zebra' || a.category === 'fur') &&
          (b.category === 'tiger' || b.category === 'zebra' || b.category === 'fur')
        ? 0.18
        : 0;
  return Math.min(1, colorSim * 0.42 + lumSim * 0.15 + catBonus);
}

function averageRowSignature(
  items: LibraryImageItem[],
  sigMap: Record<string, VisualSignature>
): VisualSignature {
  if (items.length === 0) return fallbackSignatureFromTitle('');
  let r = 0;
  let g = 0;
  let b = 0;
  let lum = 0;
  let sat = 0;
  const counts = new Map<TactileCategory, number>();
  for (const it of items) {
    const s = sigMap[it.id] ?? fallbackSignatureFromTitle(it.title);
    r += s.r;
    g += s.g;
    b += s.b;
    lum += s.lum;
    sat += s.sat;
    counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  }
  let topCat: TactileCategory = 'general';
  let topCount = -1;
  for (const [cat, cnt] of counts.entries()) {
    if (cat !== 'general' && cnt > topCount) {
      topCat = cat;
      topCount = cnt;
    }
  }
  const n = items.length;
  return { category: topCat, r: r / n, g: g / n, b: b / n, lum: lum / n, sat: sat / n };
}

function isSafeImageSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('/api/web-images/proxy?')) return true;
  if (src.startsWith('data:image/')) return true;
  try {
    const u = new URL(src);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function looksLikeWebUrl(input: string): boolean {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^www\.[^\s]+\.[^\s]+$/i.test(trimmed)) return true;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed) && !/\s/.test(trimmed)) {
    return true;
  }
  return false;
}

async function clientFallbackSearch(query: string, page: number): Promise<WebImageResult[]> {
  const offset = Math.max(0, (page - 1) * 20);
  const latinOnly = query
    .replace(/[\u0600-\u06FF\u064B-\u065F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const effectiveQ = latinOnly.length >= 3 ? latinOnly : query;

  const items: WebImageResult[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: WebImageResult) => {
    if (!item.url || seen.has(item.url) || !isSafeImageSrc(item.url)) return;
    seen.add(item.url);
    items.push(item);
  };

  const [ovRes, wmRes] = await Promise.allSettled([
    fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
        effectiveQ
      )}&page=${page}&page_size=20&mature=false`
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://commons.wikimedia.org/w/api.php?action=query&origin=*&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        effectiveQ
      )}&gsrlimit=20&gsroffset=${offset}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=560&format=json`
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  if (ovRes.status === 'fulfilled' && ovRes.value?.results) {
    for (const r of ovRes.value.results) {
      if (typeof r?.url !== 'string') continue;
      pushUnique({
        id: `ov_${r.id || Math.random().toString(36).slice(2)}`,
        title: String(r.title || query).slice(0, 80),
        url: r.url,
        thumbUrl: typeof r.thumbnail === 'string' && r.thumbnail ? r.thumbnail : r.url,
        source: String(r.source || 'Openverse'),
        width: typeof r.width === 'number' ? r.width : undefined,
        height: typeof r.height === 'number' ? r.height : undefined,
      });
    }
  }

  if (wmRes.status === 'fulfilled' && wmRes.value?.query?.pages) {
    for (const p of Object.values(wmRes.value.query.pages) as Array<{
      pageid?: number;
      title?: string;
      imageinfo?: Array<{
        url?: string;
        thumburl?: string;
        mime?: string;
        width?: number;
        height?: number;
      }>;
    }>) {
      const info = p.imageinfo?.[0];
      if (!info?.url) continue;
      if (info.mime && !/^image\/(jpeg|jpg|png|webp|gif|avif)$/i.test(info.mime)) continue;
      pushUnique({
        id: `wm_${p.pageid || Math.random().toString(36).slice(2)}`,
        title: String(p.title || query)
          .replace(/^File:/i, '')
          .replace(/\.[^.]+$/, '')
          .slice(0, 80),
        url: info.url,
        thumbUrl: info.thumburl || info.url,
        source: 'Wikimedia',
        width: info.width,
        height: info.height,
      });
    }
  }

  return items;
}

export const SplitWebBrowserPane: React.FC<SplitWebBrowserPaneProps> = ({
  panelWidth,
  isExpanded,
  onToggleExpand,
  activeTab: controlledTab,
  onChangeActiveTab,
  isCtrlHeld,
  ctrlPressPulse,
  libraryImages,
  onCaptureToLibrary,
  onInsertLibraryImage,
  onDeleteLibraryImage,
  onUploadToLibrary,
  onClose,
}) => {
  const [internalTab, setInternalTab] = useState<'pinterest' | 'browse' | 'library'>(
    controlledTab ?? 'pinterest'
  );
  const paneTab = controlledTab ?? internalTab;
  const setPaneTab = useCallback(
    (next: 'pinterest' | 'browse' | 'library') => {
      setInternalTab(next);
      onChangeActiveTab?.(next);
    },
    [onChangeActiveTab]
  );
  const [pinterestHandle, setPinterestHandle] = useState<string>(() => {
    try {
      return window.localStorage.getItem('lama_pinterest_handle_v1') || '';
    } catch {
      return '';
    }
  });
  const [pinterestDropStatus, setPinterestDropStatus] = useState<string | null>(null);
  const [isDraggingOverPinterest, setIsDraggingOverPinterest] = useState<boolean>(false);
  const [sourceMode, setSourceMode] = useState<SearchSourceMode>('all');
  const [omnibox, setOmnibox] = useState<string>(EXPLORE_TACTILE_TOPICS[0].query);
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      kind: 'search',
      value: EXPLORE_TACTILE_TOPICS[0].query,
      label: EXPLORE_TACTILE_TOPICS[0].label,
      source: 'all',
    },
  ]);
  const [historyIdx, setHistoryIdx] = useState<number>(0);

  const [results, setResults] = useState<WebImageResult[]>([]);
  const [page, setPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pageHeading, setPageHeading] = useState<string>('اكسبلور · خامات الكل');

  const [hoveredImage, setHoveredImage] = useState<WebImageResult | null>(null);
  const [selectedImage, setSelectedImage] = useState<WebImageResult | null>(null);
  const [justCapturedId, setJustCapturedId] = useState<string | null>(null);

  // Smart Magnetic Library states
  const [sigMap, setSigMap] = useState<Record<string, VisualSignature>>({});
  const [magnetAnchorId, setMagnetAnchorId] = useState<string | null>(null);
  const [rowBreakIds, setRowBreakIds] = useState<Set<string>>(() => new Set());
  const [magnetPulseRowId, setMagnetPulseRowId] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledPulseRef = useRef<number>(ctrlPressPulse);

  // Extract visual color + category signature for each image in Smart Magnetic Library
  useEffect(() => {
    let cancelled = false;
    for (const item of libraryImages) {
      if (sigMap[item.id]) continue;
      const base = fallbackSignatureFromTitle(item.title);
      setSigMap((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: base }));

      // Attempt fast 12x12 color extraction for true visual similarity magnetism
      const probeSrc =
        item.src.startsWith('data:') || item.src.startsWith('/api/')
          ? item.src
          : `/api/web-images/proxy?url=${encodeURIComponent(item.originalUrl || item.src)}`;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        try {
          const c = document.createElement('canvas');
          c.width = 12;
          c.height = 12;
          const ctx = c.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, 12, 12);
          const data = ctx.getImageData(0, 0, 12, 12).data;
          let r = 0;
          let g = 0;
          let b = 0;
          let count = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 20) continue;
            r += data[i];
            g += data[i + 1];
            b += data[i + 2];
            count++;
          }
          if (count > 0) {
            r /= count;
            g /= count;
            b /= count;
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const sat = max === 0 ? 0 : (max - min) / max;
            setSigMap((prev) => ({
              ...prev,
              [item.id]: {
                category: detectTactileCategory(item.title),
                r,
                g,
                b,
                lum,
                sat,
              },
            }));
          }
        } catch {
          // keep fallback signature
        }
      };
      img.src = probeSrc;
    }
    return () => {
      cancelled = true;
    };
  }, [libraryImages, sigMap]);

  // Build Magnetic Rows: pulls similar images up into the same row, chains each row to the next most similar row,
  // and cleanly respects user row breaks ("ولو انقطع وبنى صف ثاني عادي")!
  const magneticRows = useMemo<MagneticRow[]>(() => {
    if (libraryImages.length === 0) return [];
    const maxPerRow = panelWidth >= 600 ? 4 : 3;
    const pool = [...libraryImages];

    // If user clicked Magnet on a specific card, bring it to the front so it pulls its lookalikes up first!
    if (magnetAnchorId) {
      const idx = pool.findIndex((it) => it.id === magnetAnchorId);
      if (idx > 0) {
        const [anchor] = pool.splice(idx, 1);
        pool.unshift(anchor);
      }
    }

    const used = new Set<string>();
    const rawGroups: { items: LibraryImageItem[]; isManualBreak: boolean }[] = [];

    for (const seed of pool) {
      if (used.has(seed.id)) continue;
      const seedSig = sigMap[seed.id] ?? fallbackSignatureFromTitle(seed.title);
      const group: LibraryImageItem[] = [seed];
      used.add(seed.id);

      // Pull visually & thematically similar items up into this row like a magnet!
      const candidates = pool
        .filter((it) => !used.has(it.id) && !rowBreakIds.has(it.id))
        .map((it) => ({
          item: it,
          sim: computeSignatureSimilarity(
            seedSig,
            sigMap[it.id] ?? fallbackSignatureFromTitle(it.title)
          ),
        }))
        .sort((a, b) => b.sim - a.sim);

      for (const c of candidates) {
        if (group.length >= maxPerRow) break;
        if (c.sim >= 0.46) {
          group.push(c.item);
          used.add(c.item.id);
        }
      }

      rawGroups.push({
        items: group,
        isManualBreak: rowBreakIds.has(seed.id),
      });
    }

    // Chain rows so each row pulls the next most similar row beneath it ("وكل صف يجر صف")
    if (rawGroups.length <= 1) {
      return rawGroups.map((g, idx) => {
        const avg = averageRowSignature(g.items, sigMap);
        return {
          id: `mrow-${g.items[0].id}-${idx}`,
          label: CATEGORY_AR_LABELS[avg.category],
          category: avg.category,
          items: g.items,
          isManualBreak: g.isManualBreak,
        };
      });
    }

    const ordered: MagneticRow[] = [];
    const remaining = [...rawGroups];
    const first = remaining.shift()!;
    let prevSig = averageRowSignature(first.items, sigMap);
    ordered.push({
      id: `mrow-${first.items[0].id}-0`,
      label: CATEGORY_AR_LABELS[prevSig.category],
      category: prevSig.category,
      items: first.items,
      isManualBreak: first.isManualBreak,
    });

    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestSim = -1;
      for (let i = 0; i < remaining.length; i++) {
        const sig = averageRowSignature(remaining[i].items, sigMap);
        const sim = computeSignatureSimilarity(prevSig, sig);
        if (sim > bestSim) {
          bestSim = sim;
          bestIdx = i;
        }
      }
      const [chosen] = remaining.splice(bestIdx, 1);
      const chosenSig = averageRowSignature(chosen.items, sigMap);
      ordered.push({
        id: `mrow-${chosen.items[0].id}-${ordered.length}`,
        label: CATEGORY_AR_LABELS[chosenSig.category],
        category: chosenSig.category,
        items: chosen.items,
        isManualBreak: chosen.isManualBreak,
        chainScore: Math.round(bestSim * 100),
      });
      prevSig = chosenSig;
    }

    return ordered;
  }, [libraryImages, sigMap, magnetAnchorId, rowBreakIds, panelWidth]);

  const capturedUrlSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of libraryImages) {
      if (item.originalUrl) s.add(item.originalUrl);
      s.add(item.src);
    }
    return s;
  }, [libraryImages]);

  const triggerCapture = useCallback(
    (img: WebImageResult) => {
      onCaptureToLibrary(img);
      setJustCapturedId(img.id);
      window.setTimeout(() => {
        setJustCapturedId((prev) => (prev === img.id ? null : prev));
      }, 1200);
    },
    [onCaptureToLibrary]
  );

  // Instant Ctrl capture: whenever user presses physical Ctrl OR iPad on-screen Ctrl key while hovering/selecting a card!
  useEffect(() => {
    if (ctrlPressPulse === lastHandledPulseRef.current) return;
    lastHandledPulseRef.current = ctrlPressPulse;
    if (paneTab !== 'browse') return;
    const target = hoveredImage ?? selectedImage;
    if (target) {
      triggerCapture(target);
    }
  }, [ctrlPressPulse, paneTab, hoveredImage, selectedImage, triggerCapture]);

  const loadEntry = useCallback(async (entry: HistoryEntry, targetPage = 1, append = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setErrorMsg(null);
    }

    try {
      let fetched: WebImageResult[] = [];
      let heading =
        entry.kind === 'search'
          ? `اكسبلور · ${entry.label || entry.value}`
          : entry.label || entry.value;

      if (entry.kind === 'url') {
        const res = await fetch(`/api/web-images/extract?url=${encodeURIComponent(entry.value)}`);
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          throw new Error(payload.error || 'تعذر استخراج الصور من هذا الرابط');
        }
        const data = (await res.json()) as { pageTitle?: string; items?: WebImageResult[] };
        fetched = Array.isArray(data.items) ? data.items.filter((i) => isSafeImageSrc(i.url)) : [];
        heading = data.pageTitle || entry.value;
      } else {
        try {
          const res = await fetch(
            `/api/web-images/search?q=${encodeURIComponent(entry.value)}&page=${targetPage}&source=${entry.source}`
          );
          if (res.ok) {
            const data = (await res.json()) as { items?: WebImageResult[] };
            fetched = Array.isArray(data.items)
              ? data.items.filter((i) => isSafeImageSrc(i.url))
              : [];
          } else {
            fetched = await clientFallbackSearch(entry.value, targetPage);
          }
        } catch {
          fetched = await clientFallbackSearch(entry.value, targetPage);
        }
      }

      setPageHeading(heading);
      setPage(targetPage);
      if (append) {
        setResults((prev) => {
          const existing = new Set(prev.map((x) => x.url));
          const merged = [...prev];
          for (const item of fetched) {
            if (!existing.has(item.url)) {
              existing.add(item.url);
              merged.push(item);
            }
          }
          return merged;
        });
      } else {
        setResults(fetched);
        setSelectedImage(fetched[0] ?? null);
        if (fetched.length === 0) {
          setErrorMsg('لم يتم العثور على صور لهذا البحث أو الرابط — جرب كلمة أخرى.');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل الصور حالياً';
      setErrorMsg(msg);
      if (!append) setResults([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  // Initial load when split browser opens
  useEffect(() => {
    const initial = history[0];
    if (initial) {
      loadEntry(initial, 1, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigateTo = useCallback(
    (rawInput: string, customLabel?: string, overrideSource?: SearchSourceMode) => {
      const trimmed = rawInput.trim();
      if (!trimmed) return;
      const effectiveSource = overrideSource ?? sourceMode;
      const isUrl = looksLikeWebUrl(trimmed);
      const normalized = isUrl && !/^https?:\/\//i.test(trimmed) ? `https://${trimmed}` : trimmed;
      const entry: HistoryEntry = {
        kind: isUrl ? 'url' : 'search',
        value: normalized,
        label: customLabel || trimmed,
        source: effectiveSource,
      };
      setOmnibox(trimmed);
      setPaneTab('browse');
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        return [...sliced, entry];
      });
      setHistoryIdx((prev) => prev + 1);
      loadEntry(entry, 1, false);
    },
    [historyIdx, sourceMode, loadEntry]
  );

  const handleBack = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    const target = history[nextIdx];
    setHistoryIdx(nextIdx);
    setOmnibox(target.value);
    setSourceMode(target.source);
    setPaneTab('browse');
    loadEntry(target, 1, false);
  };

  const handleForward = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const target = history[nextIdx];
    setHistoryIdx(nextIdx);
    setOmnibox(target.value);
    setSourceMode(target.source);
    setPaneTab('browse');
    loadEntry(target, 1, false);
  };

  const handleRefresh = () => {
    const current = history[historyIdx];
    if (current) loadEntry(current, 1, false);
  };

  const handleMagnetPull = (itemId: string, rowId: string) => {
    setMagnetAnchorId(itemId);
    setRowBreakIds((prev) => {
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
    setMagnetPulseRowId(rowId);
    window.setTimeout(() => {
      setMagnetPulseRowId((prev) => (prev === rowId ? null : prev));
    }, 900);
  };

  const handleToggleRowBreak = (itemId: string) => {
    setRowBreakIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const currentEntry = history[historyIdx];
  const pinterestDirectSearchUrl = `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(
    omnibox.trim() || 'leather paper texture stickers'
  )}`;

  const flashPinterestStatus = useCallback((msg: string) => {
    setPinterestDropStatus(msg);
    window.setTimeout(() => {
      setPinterestDropStatus((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const importUrlOrFileToLibrary = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return false;

      // Extract image URL from HTML snippet (e.g. dragged/copied <img> from Pinterest)
      const imgMatch = text.match(/<img[^>]+src=["']([^"']+)["']/i);
      const candidate = imgMatch ? imgMatch[1] : text;

      if (!isSafeImageSrc(candidate)) return false;

      // If it looks like a direct image or pinimg URL, capture directly into Smart Library
      if (
        /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(candidate) ||
        /pinimg\.com/i.test(candidate)
      ) {
        const proxied = candidate.startsWith('data:')
          ? candidate
          : `/api/web-images/proxy?url=${encodeURIComponent(candidate)}`;
        onCaptureToLibrary({
          id: `pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: 'صورة من باينترست',
          url: proxied,
          thumbUrl: proxied,
          source: 'Pinterest',
          sourceUrl: candidate,
        });
        flashPinterestStatus('تم نقل الصورة من باينترست إلى المكتبة الذكية ✓');
        return true;
      }

      // If it's a Pinterest pin/board/profile page URL, open it in Explore view!
      if (/pinterest\.|pin\.it/i.test(candidate)) {
        navigateTo(candidate, 'باينترست', 'pinterest');
        flashPinterestStatus('تم فتح رابط باينترست — اضغط Ctrl على أي صورة لحفظها');
        return true;
      }

      return false;
    },
    [onCaptureToLibrary, navigateTo, flashPinterestStatus]
  );

  // Listen for Ctrl+V image paste directly from a logged-in Pinterest browser tab!
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              onUploadToLibrary(file);
              flashPinterestStatus('تم لصق الصورة من باينترست إلى المكتبة الذكية ✓');
              return;
            }
          }
        }
      }
      const html = e.clipboardData?.getData('text/html') || '';
      const text = e.clipboardData?.getData('text/plain') || '';
      if (html || text) {
        void importUrlOrFileToLibrary(html || text);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onUploadToLibrary, importUrlOrFileToLibrary, flashPinterestStatus]);

  const handleLoadPinterestAccountOrBoard = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = pinterestHandle.trim();
    if (!raw) return;
    try {
      window.localStorage.setItem('lama_pinterest_handle_v1', raw);
    } catch {
      // ignore storage errors
    }
    let targetUrl = raw;
    if (!/^https?:\/\//i.test(raw) && !/pinterest\.|pin\.it/i.test(raw)) {
      const cleanUser = raw.replace(/^@+/, '').replace(/^\/+|\/+$/g, '');
      targetUrl = `https://www.pinterest.com/${encodeURIComponent(cleanUser)}/`;
    } else if (!/^https?:\/\//i.test(raw)) {
      targetUrl = `https://${raw}`;
    }
    navigateTo(targetUrl, `باينترست · ${raw}`, 'pinterest');
  };

  const handlePasteFromClipboardButton = async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const clipItems = await navigator.clipboard.read();
        for (const clipItem of clipItems) {
          const imgType = clipItem.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await clipItem.getType(imgType);
            const file = new File([blob], `pinterest-${Date.now()}.png`, { type: imgType });
            onUploadToLibrary(file);
            flashPinterestStatus('تم لصق الصورة من باينترست إلى المكتبة الذكية ✓');
            return;
          }
        }
      }
      if (navigator.clipboard && 'readText' in navigator.clipboard) {
        const text = await navigator.clipboard.readText();
        const ok = await importUrlOrFileToLibrary(text);
        if (ok) return;
      }
      flashPinterestStatus('انسخ صورة أو رابط من باينترست ثم اضغط Ctrl + V');
    } catch {
      flashPinterestStatus('اضغط Ctrl + V مباشرة للصق الصورة المنسوخة من باينترست');
    }
  };

  const handlePinterestDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOverPinterest(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        if (files[i].type.startsWith('image/')) {
          onUploadToLibrary(files[i]);
        }
      }
      flashPinterestStatus('تمت إضافة الصورة المسحوبة إلى المكتبة الذكية ✓');
      return;
    }
    const html = e.dataTransfer?.getData('text/html') || '';
    const uri =
      e.dataTransfer?.getData('text/uri-list') || e.dataTransfer?.getData('text/plain') || '';
    void importUrlOrFileToLibrary(html || uri);
  };

  return (
    <section
      style={{ width: `${panelWidth}px` }}
      dir="rtl"
      className="flex flex-col shrink-0 h-full bg-[#1a1b1e] text-[#f1f3f5] border-r border-[#33363d] select-none overflow-hidden"
    >
      {/* Top Utility Row: Quick Official Pinterest Login Link + Expand + Close */}
      <div className="px-2.5 pt-2 pb-1.5 bg-[#111113] border-b border-[#252830] flex items-center justify-between gap-2 shrink-0">
        <a
          href="https://www.pinterest.com/login/"
          target="_blank"
          rel="noopener noreferrer"
          title="تسجيل الدخول إلى حسابك على موقع باينترست الرسمي"
          className="px-2.5 py-1 rounded-md bg-[#E60023] hover:bg-[#c8001e] text-white text-[10.5px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <LogIn className="w-3 h-3" />
          <span>دخول باينترست الرسمي</span>
          <ExternalLink className="w-3 h-3" />
        </a>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'إعادة الحجم العادي' : 'توسيع المتصفح الجانبي'}
            className="p-1 rounded-md text-[#a1a1aa] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            title="إغلاق تقسيم الشاشة"
            className="p-1 rounded-md text-[#9aa0ac] hover:text-white hover:bg-[#2a2d34] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Full-Width 3-Tab Strip (Browser & Library ONLY — Material Maker is completely separated!) */}
      <div className="px-2 py-1.5 bg-[#141518] border-b border-[#2c2f36] grid grid-cols-3 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setPaneTab('pinterest')}
          className={`px-2 py-1.5 rounded-md text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
            paneTab === 'pinterest'
              ? 'bg-[#E60023] text-white border border-[#ff4d67]'
              : 'bg-[#1c1e23] text-[#e5e7eb] hover:text-white border border-transparent'
          }`}
        >
          <span className="font-extrabold text-[11px] leading-none">P</span>
          <span className="truncate">باينترست</span>
        </button>

        <button
          type="button"
          onClick={() => setPaneTab('browse')}
          className={`px-2 py-1.5 rounded-md text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
            paneTab === 'browse'
              ? 'bg-[#2a2d34] text-white border border-[#525766]'
              : 'bg-[#1c1e23] text-[#9aa0ac] hover:text-white border border-transparent'
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-[#c8a96a] shrink-0" />
          <span className="truncate">اكسبلور</span>
        </button>

        <button
          type="button"
          onClick={() => setPaneTab('library')}
          className={`px-2 py-1.5 rounded-md text-[10.5px] font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
            paneTab === 'library'
              ? 'bg-[#2a2d34] text-white border border-[#525766]'
              : 'bg-[#1c1e23] text-[#9aa0ac] hover:text-white border border-transparent'
          }`}
        >
          <Magnet className="w-3.5 h-3.5 text-[#c8a96a] shrink-0" />
          <span className="truncate">مكتبة ذكية</span>
          <span className="px-1 rounded-full bg-[#c8a96a] text-[#18191c] text-[9px] font-mono font-bold shrink-0">
            {libraryImages.length}
          </span>
        </button>
      </div>

      {paneTab === 'pinterest' ? (
        <div className="flex-1 overflow-y-auto no-scrollbar p-3 flex flex-col gap-3">
          {/* Official Normal Pinterest Login Card */}
          <div className="rounded-xl bg-[#141518] border border-[#2d3038] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#E60023] text-white font-black text-base flex items-center justify-center shrink-0 shadow">
                P
              </div>
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-white leading-tight">
                  تسجيل الدخول إلى باينترست الطبيعي
                </div>
                <div className="text-[10px] text-[#9aa0ac] leading-snug mt-0.5">
                  سجل دخولك بحسابك الرسمي مباشرة في المتصفح (بريدك أو Google أو Apple)
                </div>
              </div>
            </div>

            <a
              href="https://www.pinterest.com/login/"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 px-3 rounded-lg bg-[#E60023] hover:bg-[#c8001e] text-white text-[12px] font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول إلى باينترست</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-90" />
            </a>

            <div className="grid grid-cols-3 gap-1.5">
              <a
                href="https://www.pinterest.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2 rounded-lg bg-[#22242b] hover:bg-[#2c2f38] border border-[#343844] text-[10px] font-semibold text-[#e5e7eb] flex items-center justify-center gap-1 transition-colors"
              >
                <span>الرئيسية</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-75" />
              </a>
              <a
                href="https://www.pinterest.com/me/"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2 rounded-lg bg-[#22242b] hover:bg-[#2c2f38] border border-[#343844] text-[10px] font-semibold text-[#e5e7eb] flex items-center justify-center gap-1 transition-colors"
              >
                <span>لوحاتي</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-75" />
              </a>
              <a
                href="https://www.pinterest.com/signup/"
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2 rounded-lg bg-[#22242b] hover:bg-[#2c2f38] border border-[#343844] text-[10px] font-semibold text-[#e5e7eb] flex items-center justify-center gap-1 transition-colors"
              >
                <span>حساب جديد</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-75" />
              </a>
            </div>

            <p className="text-[9.5px] text-[#8d94a3] leading-relaxed bg-[#1a1c21] rounded-lg px-2.5 py-2 border border-[#272a33]">
              موقع باينترست يمنع عرض شاشة تسجيل الدخول داخل إطار مضمّن لحماية حسابك، لذلك يُفتح في نافذة متصفحك العادية لتسجل دخولك بأمان وتبقى مسجلاً دائماً.
            </p>
          </div>

          {/* Connect Your Own Pinterest Username or Any Board / Pin URL */}
          <form
            onSubmit={handleLoadPinterestAccountOrBoard}
            className="rounded-xl bg-[#141518] border border-[#2d3038] p-3 flex flex-col gap-2"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#f1f3f5]">
              <User className="w-3.5 h-3.5 text-[#c8a96a]" />
              <span>اعرض حسابك أو لوحتك من باينترست هنا</span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={pinterestHandle}
                onChange={(e) => setPinterestHandle(e.target.value)}
                placeholder="@username أو رابط لوحة / بن من باينترست..."
                dir="ltr"
                className="flex-1 min-w-0 bg-[#101114] border border-[#343844] focus:border-[#E60023] rounded-lg px-2.5 py-1.5 text-[11px] text-white placeholder-[#7a8290] focus:outline-none text-left"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#c8a96a] hover:bg-[#d8bc82] text-[#141518] text-[10.5px] font-bold whitespace-nowrap transition-colors cursor-pointer"
              >
                عرض الصور
              </button>
            </div>
          </form>

          {/* Instant Transfer Dropzone from Logged-In Pinterest Window (Drag & Drop or Ctrl+V) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOverPinterest(true);
            }}
            onDragLeave={() => setIsDraggingOverPinterest(false)}
            onDrop={handlePinterestDrop}
            className={`rounded-xl border-2 border-dashed p-3.5 flex flex-col items-center justify-center gap-2 text-center transition-colors ${
              isDraggingOverPinterest
                ? 'border-[#c8a96a] bg-[#c8a96a]/15'
                : 'border-[#353944] bg-[#141518]'
            }`}
          >
            <Images className="w-6 h-6 text-[#c8a96a]" />
            <div className="text-[11.5px] font-bold text-white">
              اسحب أي صورة من باينترست وأفلتها هنا
            </div>
            <p className="text-[10px] text-[#9aa0ac] leading-relaxed max-w-[280px]">
              أو انسخ أي صورة من حسابك في باينترست ثم اضغط{' '}
              <span className="font-mono font-bold text-[#f5e1b5]" dir="ltr">
                Ctrl + V
              </span>{' '}
              لنقلها فوراً إلى المكتبة الذكية
            </p>
            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                onClick={handlePasteFromClipboardButton}
                className="px-3 py-1.5 rounded-lg bg-[#252831] hover:bg-[#313542] border border-[#3d4252] text-[10.5px] font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-[#c8a96a]" />
                <span>لصق من الحافظة</span>
              </button>
              <button
                type="button"
                onClick={() => setPaneTab('library')}
                className="px-3 py-1.5 rounded-lg bg-[#1d2027] hover:bg-[#272b35] border border-[#333845] text-[10.5px] font-semibold text-[#d6dae2] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Magnet className="w-3.5 h-3.5 text-[#c8a96a]" />
                <span>المكتبة ({libraryImages.length})</span>
              </button>
            </div>
            {pinterestDropStatus && (
              <div className="mt-1 px-2.5 py-1 rounded-md bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold">
                {pinterestDropStatus}
              </div>
            )}
          </div>
        </div>
      ) : paneTab === 'browse' ? (
        <>
          {/* Explore Bilingual Search Bar + Direct Pinterest.com Search Link */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigateTo(omnibox);
            }}
            className="px-2.5 py-2 bg-[#1e2024] border-b border-[#2d3038] flex items-center gap-1.5 shrink-0"
          >
            <div className="flex items-center gap-0.5 shrink-0" dir="ltr">
              <button
                type="button"
                onClick={handleBack}
                disabled={historyIdx <= 0}
                title="السابق"
                className="p-1.5 rounded bg-[#26282e] hover:bg-[#31343c] disabled:opacity-30 text-[#d1d5db] transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleForward}
                disabled={historyIdx >= history.length - 1}
                title="التالي"
                className="p-1.5 rounded bg-[#26282e] hover:bg-[#31343c] disabled:opacity-30 text-[#d1d5db] transition-colors"
              >
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={handleRefresh}
                title="تحديث"
                className="p-1.5 rounded bg-[#26282e] hover:bg-[#31343c] text-[#d1d5db] transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                value={omnibox}
                onChange={(e) => setOmnibox(e.target.value)}
                placeholder="ابحث عربي أو English (جلد، ورق، ستيكر، نمر، حمار وحشي) أو الصق رابط..."
                className="w-full bg-[#121316] border border-[#353942] focus:border-[#c8a96a] rounded-full pr-3 pl-8 py-1.5 text-[11px] text-white placeholder-[#7f8694] focus:outline-none"
              />
              <button
                type="submit"
                title="بحث في اكسبلور"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#c8a96a] hover:bg-[#26282e]"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>

            <a
              href={pinterestDirectSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="افتح نفس البحث في موقع باينترست العادي"
              className="p-1.5 rounded-full bg-[#E60023]/20 hover:bg-[#E60023] text-[#ff6b81] hover:text-white border border-[#E60023]/40 transition-colors shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </form>

          {/* Bilingual Tactile Material & Sticker Explore Pills (Zero Scrollbar) */}
          <div className="px-2.5 py-1.5 bg-[#191b1f] border-b border-[#292c34] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
            {EXPLORE_TACTILE_TOPICS.map((topic) => (
              <button
                key={topic.label}
                type="button"
                onClick={() => navigateTo(topic.query, topic.label, 'all')}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium whitespace-nowrap transition-colors border ${
                  currentEntry?.value === topic.query
                    ? 'bg-[#c8a96a] border-[#c8a96a] text-[#141518] font-bold'
                    : 'bg-[#23262c] border-[#333640] text-[#c8cdd6] hover:text-white hover:border-[#555b6a]'
                }`}
              >
                {topic.label}
              </button>
            ))}
          </div>

          {/* Live Ctrl-to-Library Status Banner */}
          <div
            className={`px-2.5 py-1.5 text-[10.5px] flex items-center justify-between gap-2 border-b transition-colors shrink-0 ${
              isCtrlHeld
                ? 'bg-[#c8a96a]/20 border-[#c8a96a]/60 text-[#f5e1b5]'
                : 'bg-[#16171a] border-[#262930] text-[#9ea4b0]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isCtrlHeld ? 'text-[#f5e1b5]' : 'text-[#c8a96a]'}`} />
              <span className="truncate font-medium">
                {isCtrlHeld
                  ? 'Ctrl نشط — اضغط أي صورة الآن لنقلها فوراً للمكتبة الذكية المغناطيسية!'
                  : 'اكسبلور خامات وملصقات (عربي + English) · اضغط Ctrl لنقل أي صورة للمكتبة الذكية'}
              </span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] font-bold shrink-0 border ${
                isCtrlHeld
                  ? 'bg-[#c8a96a] text-[#18191c] border-[#f5e1b5]'
                  : 'bg-[#24272d] text-[#d1d5db] border-[#3c404b]'
              }`}
              dir="ltr"
            >
              Ctrl
            </span>
          </div>

          {/* Tactile Explore Waterfall Masonry Grid (Zero Scrollbar) */}
          <div className="flex-1 overflow-y-auto no-scrollbar p-2.5">
            {loading ? (
              <div className="h-48 flex flex-col items-center justify-center gap-2 text-[#9aa0ac]">
                <Loader2 className="w-6 h-6 animate-spin text-[#c8a96a]" />
                <span className="text-[11px]">جاري تحميل خامات وملصقات اكسبلور...</span>
              </div>
            ) : errorMsg && results.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#22242a] border border-[#343842] text-center flex flex-col items-center gap-2">
                <Globe className="w-6 h-6 text-[#8b92a1]" />
                <p className="text-[11px] text-[#cfd4dc]">{errorMsg}</p>
                <a
                  href={pinterestDirectSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 px-3 py-1 rounded-full bg-[#E60023] text-white text-[10.5px] font-bold flex items-center gap-1"
                >
                  <span>افتح البحث في باينترست العادي</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-2 text-[10px] text-[#8d94a3]">
                  <span className="truncate font-medium">{pageHeading}</span>
                  <span className="font-mono shrink-0">{results.length} صورة</span>
                </div>

                <div className="columns-2 gap-2 space-y-2">
                  {results.map((img) => {
                    const isSaved = capturedUrlSet.has(img.url);
                    const isFlashing = justCapturedId === img.id;
                    const isSelected = selectedImage?.id === img.id;

                    return (
                      <div
                        key={img.id}
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredImage(img)}
                        onMouseLeave={() =>
                          setHoveredImage((prev) => (prev?.id === img.id ? null : prev))
                        }
                        onFocus={() => setHoveredImage(img)}
                        onClick={(e) => {
                          setSelectedImage(img);
                          if (isCtrlHeld || e.ctrlKey || e.metaKey) {
                            e.preventDefault();
                            triggerCapture(img);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Control' || e.key === 'Enter') {
                            e.preventDefault();
                            triggerCapture(img);
                          }
                        }}
                        className={`break-inside-avoid group relative rounded-xl overflow-hidden bg-[#121316] border transition-all cursor-pointer ${
                          isFlashing
                            ? 'border-[#f5e1b5] ring-2 ring-[#c8a96a] scale-[0.98]'
                            : isSelected
                              ? 'border-[#c8a96a] ring-1 ring-[#c8a96a]/70'
                              : 'border-[#2b2e36] hover:border-[#c8a96a]/80'
                        }`}
                      >
                        <img
                          src={img.thumbUrl}
                          alt={img.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-auto block object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />

                        {(isSaved || isFlashing) && (
                          <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full bg-emerald-600/95 text-white text-[9px] font-bold flex items-center gap-0.5 shadow">
                            <Check className="w-2.5 h-2.5" />
                            <span>في المكتبة</span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedImage(img);
                            triggerCapture(img);
                          }}
                          title="انقل للمكتبة الذكية فوراً (Ctrl)"
                          className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9.5px] font-bold flex items-center gap-1 shadow transition-opacity ${
                            isCtrlHeld || isSelected
                              ? 'opacity-100 bg-[#c8a96a] text-[#141518]'
                              : 'opacity-0 group-hover:opacity-100 bg-[#c8a96a]/95 text-[#141518]'
                          }`}
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span dir="ltr">Ctrl</span>
                        </button>

                        <div className="px-2 py-1 bg-[#181a1e] border-t border-[#262932] flex items-center justify-between gap-1">
                          <span className="text-[9.5px] text-[#d5d9e0] truncate">{img.title}</span>
                          <span className="text-[8.5px] text-[#8d94a3] shrink-0">
                            {img.source}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {currentEntry?.kind === 'search' && results.length > 0 && (
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => loadEntry(currentEntry, page + 1, true)}
                    className="mt-3 w-full py-1.5 rounded-full bg-[#252830] hover:bg-[#30343e] border border-[#3a3e49] text-[11px] font-semibold text-[#e2e5ec] flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>تحميل المزيد من الخامات والملصقات</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Live Compact Captured Library Strip at bottom of Explore Pane */}
          <div className="px-2.5 py-2 bg-[#141518] border-t border-[#2c2f36] shrink-0">
            <div className="flex items-center justify-between mb-1.5">
              <button
                type="button"
                onClick={() => setPaneTab('library')}
                className="text-[10.5px] font-semibold text-[#e5e7eb] hover:text-[#f5e1b5] flex items-center gap-1"
              >
                <Magnet className="w-3 h-3 text-[#c8a96a]" />
                <span>المكتبة الذكية ({libraryImages.length})</span>
              </button>
              <span className="text-[9.5px] text-[#8d94a3]">اضغط أي صورة لإدراجها في التصميم</span>
            </div>

            {libraryImages.length === 0 ? (
              <div className="h-11 rounded-md border border-dashed border-[#343842] flex items-center justify-center text-[10px] text-[#808795]">
                اضغط Ctrl على أي صورة بالأعلى لتظهر هنا وتتجمع مغناطيسياً
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {libraryImages.slice(0, 12).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onInsertLibraryImage(item)}
                    title={`إدراج "${item.title}" في لوحة العمل`}
                    className="relative w-12 h-11 rounded-md overflow-hidden border border-[#393d47] hover:border-[#c8a96a] shrink-0 bg-[#111215] transition-transform active:scale-95"
                  >
                    <img
                      src={item.src}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        /* Smart Magnetic Library: Pulls similar images into rows, chains row-to-row, allows breaking into a 2nd row freely! */
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-2.5 py-2 bg-[#1e2024] border-b border-[#2d3038] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <Magnet className="w-3.5 h-3.5 text-[#c8a96a] shrink-0" />
              <span className="text-[10.5px] text-[#e4e7ee] font-semibold truncate">
                المغناطيس الذكي — كل صف يرفع المتشابه ويجر الصف التالي
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(magnetAnchorId || rowBreakIds.size > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setMagnetAnchorId(null);
                    setRowBreakIds(new Set());
                  }}
                  title="إعادة وصل جميع الصفوف مغناطيسياً"
                  className="px-2 py-1 rounded-md bg-[#c8a96a]/15 hover:bg-[#c8a96a]/25 border border-[#c8a96a]/45 text-[9.5px] font-semibold text-[#f5e1b5] flex items-center gap-1"
                >
                  <Link2 className="w-3 h-3" />
                  <span>إعادة مغنطة</span>
                </button>
              )}

              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadToLibrary(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="px-2 py-1 rounded-md bg-[#2a2d35] hover:bg-[#353944] border border-[#434855] text-[10px] font-semibold text-white flex items-center gap-1 shrink-0"
              >
                <Upload className="w-3 h-3 text-[#c8a96a]" />
                <span>رفع</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar p-2.5 flex flex-col gap-2">
            {libraryImages.length === 0 ? (
              <div className="h-56 rounded-xl border border-dashed border-[#363a44] flex flex-col items-center justify-center gap-2 text-center p-4">
                <Magnet className="w-7 h-7 text-[#c8a96a]" />
                <div className="text-[11.5px] font-semibold text-[#d6dae2]">
                  المكتبة الذكية المغناطيسية فارغة
                </div>
                <p className="text-[10.5px] text-[#8c93a3] max-w-[260px]">
                  احفظ صوراً من «اكسبلور» أو «مولد الخامات» لتتجمع تلقائياً في صفوف متشابهة، وكل صف يجر الصف الذي يشبهه، ويمكنك قطع أي صف لبدء صف ثانٍ بحرية.
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => setPaneTab('browse')}
                    className="px-3 py-1 rounded-full bg-[#c8a96a] text-[#141518] text-[10.5px] font-bold"
                  >
                    افتح اكسبلور
                  </button>
                  <a
                    href="https://www.pinterest.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded-full bg-[#E60023] text-white text-[10.5px] font-bold flex items-center gap-1"
                  >
                    <span>باينترست العادي</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ) : (
              magneticRows.map((row, rowIdx) => {
                const isPulsing = magnetPulseRowId === row.id;
                const avg = averageRowSignature(row.items, sigMap);
                const swatchRgb = `rgb(${Math.round(avg.r)}, ${Math.round(avg.g)}, ${Math.round(avg.b)})`;

                return (
                  <div key={row.id} className="flex flex-col gap-1">
                    {/* Magnetic Chain Link Connector between consecutive rows ("كل صف يجر صف" vs "انقطاع وبنى صف ثاني") */}
                    {rowIdx > 0 && (
                      <div className="flex items-center justify-center gap-2 py-0.5 text-[9px]">
                        <div className="flex-1 h-px bg-[#2d3039]" />
                        {row.isManualBreak ? (
                          <span className="px-2 py-0.5 rounded-full bg-[#242730] border border-dashed border-[#5b6170] text-[#b4bac8] flex items-center gap-1">
                            <Scissors className="w-2.5 h-2.5 text-[#c8a96a]" />
                            <span>انقطاع صف · صف ثانٍ مستقل</span>
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-[#c8a96a]/12 border border-[#c8a96a]/35 text-[#e6ca8d] flex items-center gap-1">
                            <Magnet className="w-2.5 h-2.5" />
                            <span>صف يجر صف · تشابه {row.chainScore ?? 75}%</span>
                          </span>
                        )}
                        <div className="flex-1 h-px bg-[#2d3039]" />
                      </div>
                    )}

                    {/* Magnetic Row Container */}
                    <div
                      className={`rounded-xl p-2 border transition-all ${
                        isPulsing
                          ? 'bg-[#c8a96a]/15 border-[#c8a96a] ring-1 ring-[#c8a96a]/70'
                          : 'bg-[#15171b] border-[#2b2e37]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5 text-[9.5px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/25 shrink-0"
                            style={{ backgroundColor: swatchRgb }}
                          />
                          <span className="font-semibold text-[#e2e5ec] truncate">
                            {row.label}
                          </span>
                          <span className="text-[#8a91a0] font-mono">
                            ({row.items.length})
                          </span>
                        </div>
                        <span className="text-[8.5px] text-[#8a91a0]">
                          صف #{rowIdx + 1}
                        </span>
                      </div>

                      <div
                        className={`grid gap-1.5 ${
                          panelWidth >= 460 ? 'grid-cols-3' : 'grid-cols-2'
                        }`}
                      >
                        {row.items.map((item) => {
                          const isBrokenHere = rowBreakIds.has(item.id);
                          const isAnchor = magnetAnchorId === item.id;
                          return (
                            <div
                              key={item.id}
                              className={`group relative rounded-lg overflow-hidden bg-[#101114] border transition-colors ${
                                isAnchor
                                  ? 'border-[#c8a96a] ring-1 ring-[#c8a96a]'
                                  : 'border-[#2f333d] hover:border-[#c8a96a]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => onInsertLibraryImage(item)}
                                title={`إدراج "${item.title}" في اللوحة`}
                                className="block w-full text-right"
                              >
                                <img
                                  src={item.src}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-24 object-cover block group-hover:scale-[1.04] transition-transform"
                                />
                                <div className="px-1.5 py-1 bg-[#1b1d22] flex items-center justify-between gap-1">
                                  <span className="text-[9px] text-[#e2e5ec] truncate">
                                    {item.title}
                                  </span>
                                  <span className="text-[8.5px] text-[#c8a96a] font-semibold shrink-0">
                                    إدراج
                                  </span>
                                </div>
                              </button>

                              {/* Quick Magnetic Pull / Break Row / Delete overlay actions */}
                              <div className="absolute top-1 left-1 right-1 flex items-center justify-between gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMagnetPull(item.id, row.id);
                                    }}
                                    title="مغناطيس: ارفع الصور المشابهة إلى صف هذه الصورة"
                                    className="p-1 rounded-full bg-black/80 hover:bg-[#c8a96a] text-[#f5e1b5] hover:text-[#141518] transition-colors"
                                  >
                                    <Magnet className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleRowBreak(item.id);
                                    }}
                                    title={
                                      isBrokenHere
                                        ? 'إعادة دمج مع الصف المغناطيسي'
                                        : 'قطع الصف هنا وبناء صف ثانٍ مستقل'
                                    }
                                    className={`p-1 rounded-full transition-colors ${
                                      isBrokenHere
                                        ? 'bg-[#c8a96a] text-[#141518]'
                                        : 'bg-black/80 hover:bg-white/25 text-white'
                                    }`}
                                  >
                                    <Scissors className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteLibraryImage(item.id);
                                  }}
                                  title="حذف من المكتبة"
                                  className="p-1 rounded-full bg-black/80 hover:bg-rose-600 text-white transition-colors"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
};
