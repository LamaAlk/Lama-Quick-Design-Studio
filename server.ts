import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Lightweight .env loader (no external dotenv dependency required)
try {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (key && !(key in process.env)) process.env[key] = val;
    }
  }
} catch {
  // ignore local .env load errors
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/bmp',
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_HTML_BYTES = 1_800_000; // ~1.8 MB
const FETCH_TIMEOUT_MS = 8500;
const USER_AGENT = 'LamaQuickDesignStudio/1.0 (Web Image Picker; +https://aistudio.google.com)';
const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

interface WebImageItem {
  id: string;
  title: string;
  url: string;
  thumbUrl: string;
  source: string;
  sourceUrl?: string;
  width?: number;
  height?: number;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase();
  const family = net.isIP(ip);
  if (family === 4) {
    return isPrivateOrReservedIpv4(ip);
  }
  if (family === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIpv4(mapped);
    }
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local fc00::/7
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP/HTTPS URLs are allowed');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed');
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Private or internal hosts are blocked');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('Private or loopback IP addresses are blocked');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Host could not be resolved');
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error('Host resolves to a restricted network address');
    }
  }

  return parsed;
}

async function safeFetchPublic(
  rawUrl: string,
  acceptHeader: string,
  maxRedirects = 3
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let currentUrl = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const validated = await assertPublicHttpUrl(currentUrl);
    const res = await fetch(validated.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: acceptHeader,
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) {
        throw new Error('Redirect without Location header');
      }
      currentUrl = new URL(location, validated).toString();
      continue;
    }

    return { response: res, finalUrl: validated.toString() };
  }

  throw new Error('Too many redirects');
}

async function readResponseWithLimit(
  response: globalThis.Response,
  maxBytes: number
): Promise<Buffer> {
  const contentLength = Number(response.headers.get('content-length') || '0');
  if (contentLength > maxBytes) {
    throw new Error('File exceeds maximum allowed size');
  }
  if (!response.body) {
    const ab = await response.arrayBuffer();
    if (ab.byteLength > maxBytes) throw new Error('File exceeds maximum allowed size');
    return Buffer.from(ab);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('File exceeds maximum allowed size');
      }
      chunks.push(value);
    }
  }
  return Buffer.concat(chunks);
}

function isSafeDisplayImageUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const lowerPath = u.pathname.toLowerCase();
    if (
      lowerPath.endsWith('.svg') ||
      lowerPath.endsWith('.pdf') ||
      lowerPath.endsWith('.ogv') ||
      lowerPath.endsWith('.webm') ||
      lowerPath.endsWith('.mp4') ||
      lowerPath.endsWith('.tif') ||
      lowerPath.endsWith('.tiff')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function searchOpenverse(query: string, page: number): Promise<WebImageItem[]> {
  const apiUrl = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
    query
  )}&page=${page}&page_size=24&mature=false`;

  const res = await fetch(apiUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{
      id?: string;
      title?: string;
      url?: string;
      thumbnail?: string;
      source?: string;
      foreign_landing_url?: string;
      width?: number;
      height?: number;
    }>;
  };

  const results = Array.isArray(data.results) ? data.results : [];
  const items: WebImageItem[] = [];
  for (const r of results) {
    const fullUrl = typeof r.url === 'string' ? r.url : '';
    const thumbUrl = typeof r.thumbnail === 'string' && r.thumbnail ? r.thumbnail : fullUrl;
    if (!fullUrl || !isSafeDisplayImageUrl(fullUrl)) continue;
    items.push({
      id: `ov_${r.id || Math.random().toString(36).slice(2)}`,
      title: (r.title || query).slice(0, 80),
      url: fullUrl,
      thumbUrl: isSafeDisplayImageUrl(thumbUrl) ? thumbUrl : fullUrl,
      source: r.source || 'Openverse',
      sourceUrl: typeof r.foreign_landing_url === 'string' ? r.foreign_landing_url : undefined,
      width: typeof r.width === 'number' ? r.width : undefined,
      height: typeof r.height === 'number' ? r.height : undefined,
    });
  }
  return items;
}

async function searchWikimedia(query: string, page: number): Promise<WebImageItem[]> {
  const offset = Math.max(0, (page - 1) * 20);
  const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
    query
  )}&gsrlimit=24&gsroffset=${offset}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=560&format=json`;

  const res = await fetch(apiUrl, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          pageid?: number;
          title?: string;
          imageinfo?: Array<{
            url?: string;
            thumburl?: string;
            descriptionurl?: string;
            mime?: string;
            width?: number;
            height?: number;
          }>;
        }
      >;
    };
  };

  const pages = data.query?.pages ? Object.values(data.query.pages) : [];
  const items: WebImageItem[] = [];
  for (const p of pages) {
    const info = p.imageinfo?.[0];
    if (!info || !info.url) continue;
    const mime = (info.mime || '').toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(mime)) continue;
    if (!isSafeDisplayImageUrl(info.url)) continue;
    const cleanTitle = (p.title || query)
      .replace(/^File:/i, '')
      .replace(/\.[^.]+$/, '')
      .slice(0, 80);
    items.push({
      id: `wm_${p.pageid || Math.random().toString(36).slice(2)}`,
      title: cleanTitle,
      url: info.url,
      thumbUrl: info.thumburl && isSafeDisplayImageUrl(info.thumburl) ? info.thumburl : info.url,
      source: 'Wikimedia',
      sourceUrl: info.descriptionurl,
      width: info.width,
      height: info.height,
    });
  }
  return items;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function upgradePinimgResolution(url: string): string {
  if (/^https?:\/\/i\.pinimg\.com\/236x\//i.test(url)) {
    return url.replace(/^https?:\/\/i\.pinimg\.com\/236x\//i, 'https://i.pinimg.com/736x/');
  }
  return url;
}

async function fetchBingPinterestBatch(searchExpr: string, first: number): Promise<WebImageItem[]> {
  const apiUrl = `https://www.bing.com/images/async?q=${encodeURIComponent(
    searchExpr
  )}&first=${first}&count=45&mmasync=1`;

  const res = await fetch(apiUrl, {
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
      'Accept-Language': 'ar,en-US;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) return [];
  const html = await res.text();
  const items: WebImageItem[] = [];
  const seen = new Set<string>();

  const metaRegex = /\bm="(\{[^"]+\})"/g;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    try {
      const decoded = decodeHtmlEntities(match[1]);
      const obj = JSON.parse(decoded) as {
        murl?: string;
        turl?: string;
        purl?: string;
        t?: string;
        mid?: string;
      };
      const rawUrl = typeof obj.murl === 'string' ? obj.murl : '';
      const pageUrl = typeof obj.purl === 'string' ? obj.purl : '';
      if (!rawUrl || !isSafeDisplayImageUrl(rawUrl)) continue;

      const isPinimg = /^https?:\/\/i\.pinimg\.com\//i.test(rawUrl);
      const isPinterestPage = /pinterest\./i.test(pageUrl);
      if (!isPinimg && !isPinterestPage) continue;

      const fullUrl = upgradePinimgResolution(rawUrl);
      if (seen.has(fullUrl)) continue;
      seen.add(fullUrl);

      const thumbCandidate =
        typeof obj.turl === 'string' && isSafeDisplayImageUrl(obj.turl) ? obj.turl : fullUrl;

      items.push({
        id: `pin_${obj.mid || Math.random().toString(36).slice(2, 9)}`,
        title: (obj.t || 'Pinterest Pin').replace(/\s*\|\s*Pinterest.*$/i, '').trim().slice(0, 80),
        url: fullUrl,
        thumbUrl: isPinimg ? fullUrl : thumbCandidate,
        source: 'Pinterest',
        sourceUrl: isPinterestPage ? pageUrl : undefined,
      });
    } catch {
      // ignore malformed card JSON
    }
  }

  const pinimgRegex =
    /https:\/\/i\.pinimg\.com\/(?:originals|736x|564x|474x)\/[0-9a-zA-Z/_.-]+\.(?:jpg|jpeg|png|webp)/gi;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pinimgRegex.exec(html)) !== null && items.length < 40) {
    const u = pMatch[0];
    if (seen.has(u) || !isSafeDisplayImageUrl(u)) continue;
    seen.add(u);
    items.push({
      id: `pin_raw_${items.length}_${Math.random().toString(36).slice(2, 7)}`,
      title: 'Pinterest Pin',
      url: u,
      thumbUrl: u,
      source: 'Pinterest',
    });
  }

  return items;
}

async function searchPinterest(query: string, page: number): Promise<WebImageItem[]> {
  const first = Math.max(1, (page - 1) * 32 + 1);
  const hasArabic = /[\u0600-\u06FF]/.test(query);
  const expr1 = hasArabic ? `${query} بنترست` : `pinterest ${query}`;
  const expr2 = hasArabic ? `${query} pinterest` : `site:pinterest.com ${query}`;

  const [r1, r2] = await Promise.allSettled([
    fetchBingPinterestBatch(expr1, first),
    fetchBingPinterestBatch(expr2, first),
  ]);

  const list1 = r1.status === 'fulfilled' ? r1.value : [];
  const list2 = r2.status === 'fulfilled' ? r2.value : [];

  const merged: WebImageItem[] = [];
  const seen = new Set<string>();
  const add = (item: WebImageItem) => {
    if (seen.has(item.url)) return;
    seen.add(item.url);
    merged.push(item);
  };

  const maxLen = Math.max(list1.length, list2.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (list1[i]) add(list1[i]);
    if (list2[i]) add(list2[i]);
  }
  return merged;
}

async function fetchPinterestBoardRss(
  rssUrl: string
): Promise<{ title: string; items: WebImageItem[] }> {
  const { response, finalUrl } = await safeFetchPublic(
    rssUrl,
    'application/rss+xml,application/xml,text/xml,*/*;q=0.8'
  );
  if (!response.ok) return { title: 'Pinterest', items: [] };
  const buf = await readResponseWithLimit(response, MAX_HTML_BYTES);
  const xml = buf.toString('utf8');

  const channelTitleMatch = xml.match(/<title>([^<]+)<\/title>/i);
  const pageTitle = channelTitleMatch
    ? decodeHtmlEntities(channelTitleMatch[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim()).slice(0, 80)
    : 'Pinterest Board';

  const items: WebImageItem[] = [];
  const seen = new Set<string>();
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRegex.exec(xml)) !== null && items.length < 48) {
    const block = m[1];
    const imgMatch = block.match(/https:\/\/i\.pinimg\.com\/[0-9a-zA-Z/_.-]+\.(?:jpg|jpeg|png|webp)/i);
    if (!imgMatch) continue;
    const upgraded = upgradePinimgResolution(imgMatch[0]);
    if (seen.has(upgraded) || !isSafeDisplayImageUrl(upgraded)) continue;
    seen.add(upgraded);

    const tMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
    const title = tMatch
      ? decodeHtmlEntities(tMatch[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim()).slice(0, 80) ||
        'Pinterest Pin'
      : 'Pinterest Pin';

    items.push({
      id: `pin_rss_${items.length}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      url: upgraded,
      thumbUrl: upgraded,
      source: 'Pinterest',
      sourceUrl: linkMatch?.[1]?.trim() || finalUrl,
    });
  }

  return { title: pageTitle, items };
}

function extractImagesFromHtml(html: string, baseUrl: string): { title: string; items: WebImageItem[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch
    ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 80)
    : new URL(baseUrl).hostname;

  const found = new Map<string, WebImageItem>();
  const addCandidate = (rawSrc: string, altText?: string) => {
    const cleaned = rawSrc.trim().replace(/&amp;/g, '&');
    if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('javascript:')) return;
    let abs: string;
    try {
      abs = new URL(cleaned, baseUrl).toString();
    } catch {
      return;
    }
    if (!isSafeDisplayImageUrl(abs)) return;
    if (found.has(abs)) return;
    const host = new URL(abs).hostname.replace(/^www\./, '');
    found.set(abs, {
      id: `ext_${found.size}_${Math.random().toString(36).slice(2, 7)}`,
      title: (altText || pageTitle || host).trim().slice(0, 80),
      url: abs,
      thumbUrl: abs,
      source: host,
      sourceUrl: baseUrl,
    });
  };

  // Meta og:image & twitter:image
  const metaRegex = /<meta\b[^>]+>/gi;
  let m: RegExpExecArray | null;
  while ((m = metaRegex.exec(html)) !== null) {
    const tag = m[0];
    if (/(?:og:image|twitter:image)/i.test(tag)) {
      const contentMatch = tag.match(/content\s*=\s*["']([^"']+)["']/i);
      if (contentMatch?.[1]) addCandidate(contentMatch[1], pageTitle);
    }
  }

  // Standard <img ...> tags
  const imgRegex = /<img\b[^>]+>/gi;
  while ((m = imgRegex.exec(html)) !== null && found.size < 64) {
    const tag = m[0];
    const altMatch = tag.match(/alt\s*=\s*["']([^"']*)["']/i);
    const alt = altMatch?.[1] || '';

    const srcAttrs = [
      tag.match(/\bdata-src\s*=\s*["']([^"']+)["']/i)?.[1],
      tag.match(/\bdata-original\s*=\s*["']([^"']+)["']/i)?.[1],
      tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1],
    ];
    for (const candidate of srcAttrs) {
      if (candidate) addCandidate(candidate, alt);
    }

    const srcsetMatch = tag.match(/\bsrcset\s*=\s*["']([^"']+)["']/i)?.[1];
    if (srcsetMatch) {
      const entries = srcsetMatch.split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean);
      const best = entries[entries.length - 1];
      if (best) addCandidate(best, alt);
    }
  }

  return { title: pageTitle, items: Array.from(found.values()).slice(0, 60) };
}

const FORGE_VALID_CATEGORIES = new Set([
  'cowhide',
  'tiger',
  'zebra',
  'fur_pelt',
  'paper_card',
  'spiral_wire',
  'dotted_grid',
  'graph_paper',
]);

function getForgeGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));
  const PORT = Number(process.env.PORT) || 3000;

  // 0) Material Forge AI PBR Variation Generator (server-side Gemini API)
  app.post('/api/generate-variations', async (req: Request, res: Response) => {
    try {
      const {
        materialCategory,
        prompt = '',
        motifEnabled = false,
        motifPreset = 'horse',
        motifCustomPrompt = '',
        referenceImageBase64,
        referenceImageMimeType,
      } = req.body ?? {};

      const category =
        typeof materialCategory === 'string' && FORGE_VALID_CATEGORIES.has(materialCategory)
          ? materialCategory
          : 'cowhide';
      const safePrompt = typeof prompt === 'string' ? prompt.slice(0, 500) : '';
      const safeMotifPrompt =
        typeof motifCustomPrompt === 'string' ? motifCustomPrompt.slice(0, 200) : '';

      const ai = getForgeGeminiClient();

      const instructionText = [
        `You are a senior PBR material director and procedural shader artist.`,
        `Generate exactly 10 distinct, production-grade randomized PBR material variations for the primary category "${category}".`,
        safePrompt
          ? `User material direction / reference notes: "${safePrompt}".`
          : `Explore rich, tactile, real-world colorways, grain scales, fiber orientations, and micro-surface finishes authentic to "${category}".`,
        referenceImageBase64
          ? `A reference material image is attached. Extract its color harmony, surface sheen, pattern scale, organic or geometric structure, and tactile relief, then produce 10 cohesive yet clearly distinct randomized variations inspired by it.`
          : ``,
        motifEnabled && motifPreset === 'custom' && safeMotifPrompt
          ? `Also synthesize a clean, single closed SVG path string ("motifSvgPath") in a 0 0 100 100 coordinate box representing the silhouette of "${safeMotifPrompt}" (using standard SVG M, L, C, Q, Z commands, centered around x=50 y=50, span roughly 15..85) so it can be seamlessly embedded into fur, hair, or texture displacement.`
          : `Set motifSvgPath to an empty string "".`,
        `Rules for the 10 variations:`,
        `- Write every variation "name", "variationNote", and "aiNotes" in crisp, natural Arabic (2-3 words for name, concise phrase for variationNote, one clear sentence for aiNotes; no version numbers or code syntax).`,
        `- Colors must be valid 6-digit hex strings (#RRGGBB) with realistic natural pigment depth.`,
        `- Each variation must have a unique integer seed between 1000 and 999999.`,
        `- Keep numerical parameters strictly inside their requested ranges.`,
        `- For metal spiral_wire, use higher metalnessBase (0.55 to 0.95) and lower roughnessBase (0.18 to 0.45).`,
        `- For animal hides/fur (cowhide, tiger, zebra, fur_pelt), use metalnessBase 0.0 to 0.08 and realistic roughnessBase 0.52 to 0.88.`,
        `- For paper_card, dotted_grid, graph_paper, use metalnessBase 0.0 to 0.05 and tactile cotton/paper roughnessBase 0.65 to 0.94.`,
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (
        typeof referenceImageBase64 === 'string' &&
        referenceImageBase64.length > 0 &&
        typeof referenceImageMimeType === 'string' &&
        referenceImageMimeType.startsWith('image/')
      ) {
        parts.push({
          inlineData: {
            mimeType: referenceImageMimeType,
            data: referenceImageBase64,
          },
        });
      }
      parts.push({ text: instructionText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              aiNotes: { type: Type.STRING },
              motifSvgPath: { type: Type.STRING },
              variations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    seed: { type: Type.INTEGER },
                    baseColor: { type: Type.STRING },
                    secondaryColor: { type: Type.STRING },
                    accentColor: { type: Type.STRING },
                    patternScale: { type: Type.NUMBER },
                    patternDensity: { type: Type.NUMBER },
                    fiberAngle: { type: Type.NUMBER },
                    fiberLength: { type: Type.NUMBER },
                    displacementDepth: { type: Type.NUMBER },
                    roughnessBase: { type: Type.NUMBER },
                    metalnessBase: { type: Type.NUMBER },
                    microNoise: { type: Type.NUMBER },
                    variationNote: { type: Type.STRING },
                  },
                  required: [
                    'name',
                    'seed',
                    'baseColor',
                    'secondaryColor',
                    'accentColor',
                    'patternScale',
                    'patternDensity',
                    'fiberAngle',
                    'fiberLength',
                    'displacementDepth',
                    'roughnessBase',
                    'metalnessBase',
                    'microNoise',
                    'variationNote',
                  ],
                },
              },
            },
            required: ['aiNotes', 'motifSvgPath', 'variations'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'استجابة فارغة من الخدمة، يرجى المحاولة مجدداً.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const rawList = Array.isArray(parsed.variations) ? parsed.variations : [];
      const clamp = (v: unknown, min: number, max: number, fallback: number) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, n));
      };
      const validHex = (v: unknown, fallback: string) =>
        typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim() : fallback;

      const sanitized = rawList.slice(0, 10).map((item: Record<string, unknown>, idx: number) => ({
        id: `ai-${Date.now()}-${idx}`,
        index: idx + 1,
        name:
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim().slice(0, 36)
            : `خامة ${idx + 1}`,
        category,
        seed: Math.floor(clamp(item.seed, 1, 999999, 10000 + idx * 7919)),
        baseColor: validHex(item.baseColor, '#D4D4D8'),
        secondaryColor: validHex(item.secondaryColor, '#27272A'),
        accentColor: validHex(item.accentColor, '#71717A'),
        patternScale: clamp(item.patternScale, 0.5, 3.0, 1.2),
        patternDensity: clamp(item.patternDensity, 0.2, 1.0, 0.6),
        fiberAngle: clamp(item.fiberAngle, 0, 180, 25),
        fiberLength: clamp(item.fiberLength, 0.2, 1.0, 0.65),
        displacementDepth: clamp(item.displacementDepth, 0.15, 1.0, 0.65),
        roughnessBase: clamp(item.roughnessBase, 0.12, 0.96, 0.68),
        metalnessBase: clamp(
          item.metalnessBase,
          0.0,
          1.0,
          category === 'spiral_wire' ? 0.78 : 0.04,
        ),
        microNoise: clamp(item.microNoise, 0.1, 1.0, 0.55),
        variationNote:
          typeof item.variationNote === 'string'
            ? item.variationNote.trim().slice(0, 90)
            : 'خامة PBR مولّدة',
        aiGenerated: true,
      }));

      res.json({
        aiNotes:
          typeof parsed.aiNotes === 'string'
            ? parsed.aiNotes.trim()
            : `تم توليد ${sanitized.length} تنويعات خامات.`,
        motifSvgPath:
          typeof parsed.motifSvgPath === 'string' && parsed.motifSvgPath.trim().startsWith('M')
            ? parsed.motifSvgPath.trim()
            : null,
        variations: sanitized,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'تعذّر توليد تنويعات الخامات حالياً.';
      const status =
        message.includes('API_KEY_INVALID') ||
        message.includes('403') ||
        message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 500;
      res.status(status).json({ error: message });
    }
  });

  // 1) Search real live Pinterest pins (default) or all web image sources
  app.get('/api/web-images/search', async (req: Request, res: Response) => {
    try {
      const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const query = (rawQ || 'aesthetic poster graphic design').slice(0, 120);
      const pageRaw = Number(req.query.page || '1');
      const page = Number.isFinite(pageRaw) ? Math.max(1, Math.min(10, Math.floor(pageRaw))) : 1;
      const source = typeof req.query.source === 'string' ? req.query.source.toLowerCase() : 'pinterest';

      const combined: WebImageItem[] = [];
      const seen = new Set<string>();
      const pushUnique = (list: WebImageItem[]) => {
        for (const item of list) {
          if (seen.has(item.url)) continue;
          seen.add(item.url);
          combined.push(item);
        }
      };

      const hasArabic = /[\u0600-\u06FF]/.test(query);
      const latinPart = query
        .replace(/[\u0600-\u06FF\u064B-\u065F]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const arabicPart = query
        .replace(/[A-Za-z0-9]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const openQuery = hasArabic && latinPart.length >= 3 ? latinPart : query;
      const pinPrimaryQuery = hasArabic && latinPart.length >= 3 ? latinPart : query;

      if (source === 'pinterest') {
        const pinList = await searchPinterest(query, page);
        pushUnique(pinList);

        // If a very rare query returns fewer than 8 pins, supplement cleanly with Openverse
        if (combined.length < 8) {
          const ovFallback = await searchOpenverse(openQuery, page).catch(() => []);
          pushUnique(ovFallback);
        }
      } else {
        const tasks: Promise<WebImageItem[]>[] = [
          searchPinterest(pinPrimaryQuery, page),
          searchOpenverse(openQuery, page),
          searchWikimedia(openQuery, page),
        ];
        if (hasArabic && arabicPart.length >= 2 && latinPart.length >= 3) {
          tasks.push(searchPinterest(arabicPart, page));
        }

        const settled = await Promise.allSettled(tasks);
        const lists = settled.map((r) => (r.status === 'fulfilled' ? r.value : []));
        const maxLen = Math.max(0, ...lists.map((l) => l.length));
        for (let i = 0; i < maxLen; i += 1) {
          for (const list of lists) {
            if (list[i]) pushUnique([list[i]]);
          }
        }

        // Progressive query relaxation: if a multi-word bilingual query returned too few hits, retry with core 2-3 words
        if (combined.length < 8) {
          const coreLatin = openQuery.split(/\s+/).slice(0, 3).join(' ').trim();
          const coreShort = openQuery.split(/\s+/).slice(0, 2).join(' ').trim();
          const relaxTasks: Promise<WebImageItem[]>[] = [];
          if (coreLatin && coreLatin !== openQuery) {
            relaxTasks.push(searchPinterest(coreLatin, page));
            relaxTasks.push(searchOpenverse(coreLatin, page));
          }
          if (coreShort && coreShort !== coreLatin) {
            relaxTasks.push(searchPinterest(coreShort, page));
            relaxTasks.push(searchWikimedia(coreShort, page));
          }
          if (relaxTasks.length > 0) {
            const relaxed = await Promise.allSettled(relaxTasks);
            for (const r of relaxed) {
              if (r.status === 'fulfilled') pushUnique(r.value);
            }
          }
        }
      }

      res.json({
        query,
        page,
        source,
        items: combined.slice(0, 42),
      });
    } catch {
      res.status(502).json({ error: 'تعذر جلب الصور من الإنترنت حالياً', items: [] });
    }
  });

  // 2) Extract images from Pinterest boards/profiles/search URLs OR any validated public HTTPS webpage
  app.get('/api/web-images/extract', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1200) {
      res.status(400).json({ error: 'رابط غير صالح', items: [] });
      return;
    }

    try {
      const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const parsedInput = await assertPublicHttpUrl(normalized);
      const hostLower = parsedInput.hostname.toLowerCase();

      // Smart Pinterest URL handler (search URL, user profile feed, or board RSS!)
      if (hostLower === 'pinterest.com' || hostLower.endsWith('.pinterest.com')) {
        const qParam = parsedInput.searchParams.get('q');
        if (qParam) {
          const items = await searchPinterest(qParam, 1);
          res.json({
            pageUrl: parsedInput.toString(),
            pageTitle: `Pinterest · ${qParam}`,
            items,
          });
          return;
        }

        const segments = parsedInput.pathname.split('/').filter(Boolean);
        if (
          segments.length >= 1 &&
          segments.length <= 2 &&
          !['pin', 'ideas', 'search', 'today', 'explore'].includes(segments[0].toLowerCase())
        ) {
          const rssUrl =
            segments.length === 2
              ? `https://www.pinterest.com/${encodeURIComponent(segments[0])}/${encodeURIComponent(
                  segments[1]
                )}.rss`
              : `https://www.pinterest.com/${encodeURIComponent(segments[0])}/feed.rss`;
          const board = await fetchPinterestBoardRss(rssUrl).catch(() => ({
            title: 'Pinterest',
            items: [] as WebImageItem[],
          }));
          if (board.items.length > 0) {
            res.json({
              pageUrl: parsedInput.toString(),
              pageTitle: board.title,
              items: board.items,
            });
            return;
          }
        }
      }

      const { response, finalUrl } = await safeFetchPublic(
        normalized,
        'text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.5'
      );

      if (!response.ok) {
        res.status(502).json({ error: `تعذر فتح الصفحة (${response.status})`, items: [] });
        return;
      }

      const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (ALLOWED_IMAGE_MIMES.has(contentType)) {
        const host = new URL(finalUrl).hostname.replace(/^www\./, '');
        res.json({
          pageUrl: finalUrl,
          pageTitle: host,
          items: [
            {
              id: `direct_${Date.now().toString(36)}`,
              title: host,
              url: finalUrl,
              thumbUrl: finalUrl,
              source: host,
              sourceUrl: finalUrl,
            },
          ],
        });
        return;
      }

      const buf = await readResponseWithLimit(response, MAX_HTML_BYTES);
      const html = buf.toString('utf8');
      const extracted = extractImagesFromHtml(html, finalUrl);

      res.json({
        pageUrl: finalUrl,
        pageTitle: extracted.title,
        items: extracted.items,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load URL';
      res.status(400).json({ error: msg, items: [] });
    }
  });

  // 3) SSRF-hardened Raster Image Proxy for CORS-free Canvas insertion & offline caching
  app.get('/api/web-images/proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1500) {
      res.status(400).send('Invalid image URL');
      return;
    }

    try {
      const { response } = await safeFetchPublic(
        rawUrl,
        'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5'
      );

      if (!response.ok) {
        res.status(502).send('Upstream image fetch failed');
        return;
      }

      const mime = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_MIMES.has(mime)) {
        res.status(415).send('Only safe raster images are supported');
        return;
      }

      const buffer = await readResponseWithLimit(response, MAX_IMAGE_BYTES);
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buffer);
    } catch {
      res.status(400).send('Blocked or unreachable image URL');
    }
  });

  // 3b) Web HTML Page Editor + Live Launch + GitHub Repository Read/Commit APIs
  const GITHUB_OWNER_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
  const GITHUB_REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;
  const GITHUB_BRANCH_RE = /^[a-zA-Z0-9._/-]{1,100}$/;
  const LIVE_PAGE_ID_RE = /^[a-zA-Z0-9_-]{8,32}$/;
  const MAX_LIVE_PAGES = 40;
  const MAX_EDITABLE_HTML_BYTES = 2 * 1024 * 1024; // 2 MB

  const liveLaunchedPages = new Map<
    string,
    { html: string; title: string; updatedAt: number }
  >();

  const sanitizeGitHubRepoParams = (
    ownerRaw: unknown,
    repoRaw: unknown,
    branchRaw: unknown
  ): { owner: string; repo: string; branch: string } | null => {
    const owner = typeof ownerRaw === 'string' ? ownerRaw.trim().replace(/^@+/, '') : '';
    const repo = typeof repoRaw === 'string' ? repoRaw.trim().replace(/\.git$/i, '') : '';
    const branch =
      typeof branchRaw === 'string' && branchRaw.trim() ? branchRaw.trim() : 'main';
    if (!GITHUB_OWNER_RE.test(owner) || !GITHUB_REPO_RE.test(repo)) return null;
    if (
      !GITHUB_BRANCH_RE.test(branch) ||
      branch.includes('..') ||
      branch.startsWith('/') ||
      branch.endsWith('/')
    ) {
      return null;
    }
    return { owner, repo, branch };
  };

  const sanitizeGitHubFilePath = (rawPath: unknown): string | null => {
    if (typeof rawPath !== 'string') return null;
    const cleaned = rawPath.trim().replace(/^\/+/, '');
    if (!cleaned || cleaned.length > 300) return null;
    if (cleaned.includes('\\') || /[\0-\x1f\x7f]/.test(cleaned)) return null;
    const segments = cleaned.split('/');
    for (const seg of segments) {
      if (!seg || seg === '.' || seg === '..') return null;
    }
    return segments.join('/');
  };

  const buildGitHubHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'User-Agent': USER_AGENT,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const token = (process.env.GITHUB_TOKEN || '').trim();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const encodeGitHubPath = (cleanPath: string): string =>
    cleanPath
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

  const computeGitHubPagesUrl = (owner: string, repo: string, filePath: string): string => {
    const isUserSite = repo.toLowerCase() === `${owner.toLowerCase()}.github.io`;
    const base = isUserSite ? `https://${owner}.github.io/` : `https://${owner}.github.io/${repo}/`;
    const normalized = filePath.replace(/^docs\//i, '');
    if (normalized.toLowerCase() === 'index.html') return base;
    return `${base}${encodeGitHubPath(normalized)}`;
  };

  // Report server-side GitHub publish readiness (never exposes token)
  app.get('/api/github/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean((process.env.GITHUB_TOKEN || '').trim()),
    });
  });

  // List HTML/CSS/JS/SVG files in a GitHub repository
  app.get('/api/github/tree', async (req: Request, res: Response) => {
    const params = sanitizeGitHubRepoParams(req.query.owner, req.query.repo, req.query.branch);
    if (!params) {
      res.status(400).json({ error: 'بيانات المستودع أو الفرع غير صالحة' });
      return;
    }

    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(
        params.owner
      )}/${encodeURIComponent(params.repo)}/git/trees/${encodeURIComponent(
        params.branch
      )}?recursive=1`;
      const ghRes = await fetch(url, {
        headers: buildGitHubHeaders(),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!ghRes.ok) {
        const msg =
          ghRes.status === 404
            ? 'المستودع أو الفرع غير موجود (أو خاص ويحتاج GITHUB_TOKEN)'
            : ghRes.status === 403
              ? 'تم بلوغ حد طلبات GitHub — أضف GITHUB_TOKEN في الإعدادات'
              : `تعذر قراءة ملفات المستودع (${ghRes.status})`;
        res.status(ghRes.status === 404 ? 404 : 502).json({ error: msg });
        return;
      }

      const data = (await ghRes.json()) as {
        tree?: Array<{ path?: string; type?: string; size?: number; sha?: string }>;
      };
      const webFileRe = /\.(?:html?|htm|css|js|svg|md)$/i;
      const files = (Array.isArray(data.tree) ? data.tree : [])
        .filter(
          (item) =>
            item.type === 'blob' &&
            typeof item.path === 'string' &&
            webFileRe.test(item.path) &&
            !item.path.includes('node_modules/')
        )
        .map((item) => ({
          path: item.path as string,
          size: typeof item.size === 'number' ? item.size : 0,
          sha: typeof item.sha === 'string' ? item.sha : '',
        }))
        .sort((a, b) => {
          const aHtml = /\.html?$/i.test(a.path) ? 0 : 1;
          const bHtml = /\.html?$/i.test(b.path) ? 0 : 1;
          if (aHtml !== bHtml) return aHtml - bHtml;
          return a.path.localeCompare(b.path);
        })
        .slice(0, 120);

      res.json({
        owner: params.owner,
        repo: params.repo,
        branch: params.branch,
        files,
      });
    } catch {
      res.status(502).json({ error: 'تعذر الاتصال بـ GitHub حالياً' });
    }
  });

  // Read a specific file from GitHub repository
  app.get('/api/github/file', async (req: Request, res: Response) => {
    const params = sanitizeGitHubRepoParams(req.query.owner, req.query.repo, req.query.branch);
    const filePath = sanitizeGitHubFilePath(req.query.path);
    if (!params || !filePath) {
      res.status(400).json({ error: 'مسار الملف أو بيانات المستودع غير صالحة' });
      return;
    }

    try {
      const url = `https://api.github.com/repos/${encodeURIComponent(
        params.owner
      )}/${encodeURIComponent(params.repo)}/contents/${encodeGitHubPath(
        filePath
      )}?ref=${encodeURIComponent(params.branch)}`;
      const ghRes = await fetch(url, {
        headers: buildGitHubHeaders(),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!ghRes.ok) {
        res
          .status(ghRes.status === 404 ? 404 : 502)
          .json({ error: ghRes.status === 404 ? 'الملف غير موجود في هذا الفرع' : `فشل جلب الملف (${ghRes.status})` });
        return;
      }

      const data = (await ghRes.json()) as {
        content?: string;
        encoding?: string;
        sha?: string;
        name?: string;
        size?: number;
        html_url?: string;
      };

      if (typeof data.size === 'number' && data.size > MAX_EDITABLE_HTML_BYTES) {
        res.status(413).json({ error: 'حجم الملف أكبر من الحد المسموح للتحرير (2MB)' });
        return;
      }

      const decoded =
        data.encoding === 'base64' && typeof data.content === 'string'
          ? Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8')
          : typeof data.content === 'string'
            ? data.content
            : '';

      res.json({
        owner: params.owner,
        repo: params.repo,
        branch: params.branch,
        path: filePath,
        sha: typeof data.sha === 'string' ? data.sha : '',
        htmlUrl: typeof data.html_url === 'string' ? data.html_url : '',
        pagesUrl: computeGitHubPagesUrl(params.owner, params.repo, filePath),
        content: decoded,
      });
    } catch {
      res.status(502).json({ error: 'تعذر قراءة الملف من GitHub' });
    }
  });

  // Commit & push edited HTML directly to GitHub ("حفظ وإطلاق")
  app.put('/api/github/publish', async (req: Request, res: Response) => {
    const token = (process.env.GITHUB_TOKEN || '').trim();
    if (!token) {
      res.status(503).json({
        error:
          'للرفع المباشر على GitHub، أضف GITHUB_TOKEN في إعدادات الأسرار (Settings > Secrets). يمكنك الحفظ والإطلاق الفوري محلياً بدون توكن.',
        needsToken: true,
      });
      return;
    }

    const body = req.body ?? {};
    const params = sanitizeGitHubRepoParams(body.owner, body.repo, body.branch);
    const filePath = sanitizeGitHubFilePath(body.path);
    const content = typeof body.content === 'string' ? body.content : null;
    const rawMsg =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 140)
        : `Update ${filePath || 'page'} via Lama Quick Design Studio`;

    if (!params || !filePath || content === null) {
      res.status(400).json({ error: 'بيانات المستودع أو المسار أو المحتوى غير مكتملة' });
      return;
    }
    if (Buffer.byteLength(content, 'utf8') > MAX_EDITABLE_HTML_BYTES) {
      res.status(413).json({ error: 'حجم المحتوى يتجاوز 2MB' });
      return;
    }

    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
        params.owner
      )}/${encodeURIComponent(params.repo)}/contents/${encodeGitHubPath(filePath)}`;
      const headers = buildGitHubHeaders();

      // Resolve latest SHA on the target branch if file already exists (prevents 409 conflicts)
      let currentSha =
        typeof body.sha === 'string' && /^[a-f0-9]{40}$/i.test(body.sha.trim())
          ? body.sha.trim()
          : undefined;
      if (!currentSha) {
        const checkRes = await fetch(
          `${apiUrl}?ref=${encodeURIComponent(params.branch)}`,
          {
            headers,
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          }
        );
        if (checkRes.ok) {
          const existing = (await checkRes.json()) as { sha?: string };
          if (typeof existing.sha === 'string') currentSha = existing.sha;
        }
      }

      const payload: Record<string, unknown> = {
        message: rawMsg,
        content: Buffer.from(content, 'utf8').toString('base64'),
        branch: params.branch,
      };
      if (currentSha) payload.sha = currentSha;

      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      const putData = (await putRes.json().catch(() => ({}))) as {
        message?: string;
        content?: { sha?: string; html_url?: string };
        commit?: { sha?: string; html_url?: string };
      };

      if (!putRes.ok) {
        res.status(putRes.status === 401 || putRes.status === 403 ? putRes.status : 502).json({
          error:
            putRes.status === 401 || putRes.status === 403
              ? 'صلاحيات GITHUB_TOKEN غير كافية للكتابة على هذا المستودع (يلزم Contents: Read and write)'
              : putData.message || `تعذر رفع التعديل إلى GitHub (${putRes.status})`,
        });
        return;
      }

      res.json({
        ok: true,
        sha: putData.content?.sha || '',
        fileUrl: putData.content?.html_url || '',
        commitUrl: putData.commit?.html_url || '',
        pagesUrl: computeGitHubPagesUrl(params.owner, params.repo, filePath),
      });
    } catch {
      res.status(502).json({ error: 'تعذر إرسال التعديل إلى GitHub حالياً' });
    }
  });

  // Fetch public HTML webpage source safely (SSRF-hardened) for editing inside the studio
  app.get('/api/web-html/fetch', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1200) {
      res.status(400).json({ error: 'رابط غير صالح' });
      return;
    }

    try {
      const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
      const { response, finalUrl } = await safeFetchPublic(
        normalized,
        'text/html,application/xhtml+xml,text/plain;q=0.8,*/*;q=0.5'
      );
      if (!response.ok) {
        res.status(502).json({ error: `تعذر جلب الصفحة (${response.status})` });
        return;
      }

      const buf = await readResponseWithLimit(response, MAX_HTML_BYTES);
      const html = buf.toString('utf8');
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch
        ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 80)
        : new URL(finalUrl).hostname;

      res.json({
        url: finalUrl,
        title,
        content: html,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحميل كود الصفحة';
      res.status(400).json({ error: msg });
    }
  });

  // Save & Launch edited HTML to an isolated live preview URL on this server
  app.post('/api/web-html/launch', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const html = typeof body.html === 'string' ? body.html : '';
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 80)
        : 'صفحة ويب معدّلة';
    const requestedId =
      typeof body.pageId === 'string' && LIVE_PAGE_ID_RE.test(body.pageId.trim())
        ? body.pageId.trim()
        : '';

    if (!html.trim()) {
      res.status(400).json({ error: 'كود HTML فارغ' });
      return;
    }
    if (Buffer.byteLength(html, 'utf8') > MAX_EDITABLE_HTML_BYTES) {
      res.status(413).json({ error: 'حجم صفحة HTML أكبر من الحد المسموح (2MB)' });
      return;
    }

    const id = requestedId || crypto.randomBytes(6).toString('hex');
    if (!liveLaunchedPages.has(id) && liveLaunchedPages.size >= MAX_LIVE_PAGES) {
      const oldestKey = liveLaunchedPages.keys().next().value;
      if (oldestKey) liveLaunchedPages.delete(oldestKey);
    }
    liveLaunchedPages.set(id, { html, title, updatedAt: Date.now() });

    const relativeUrl = `/live-pages/${id}`;
    res.json({
      id,
      title,
      url: relativeUrl,
      updatedAt: Date.now(),
    });
  });

  // Serve launched HTML inside a sandboxed origin CSP so user HTML cannot access host studio cookies/storage
  app.get('/live-pages/:id', (req: Request, res: Response) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!LIVE_PAGE_ID_RE.test(id)) {
      res.status(400).send('Invalid page ID');
      return;
    }
    const entry = liveLaunchedPages.get(id);
    if (!entry) {
      res.status(404).send('Launched page not found or expired.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Security-Policy',
      'sandbox allow-scripts allow-forms allow-popups'
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.send(entry.html);
  });

  // 4) Explicit direct file & attachment download routes (bypasses Vite SPA HTML interception!)
  const resolveStaticAsset = (filename: string): string | null => {
    const candidates = [
      path.resolve(__dirname, 'public', filename),
      path.resolve(__dirname, 'dist', filename),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    return null;
  };

  const sendStandaloneAttachment = (downloadName: string) => (_req: Request, res: Response) => {
    const filePath = resolveStaticAsset('lama-quick-design-studio.html');
    if (!filePath) {
      res.status(404).send('Standalone HTML bundle not found.');
      return;
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${downloadName}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  };

  app.get('/download', sendStandaloneAttachment('lama-quick-design-studio.html'));
  app.get('/download/lama-quick-design-studio.html', sendStandaloneAttachment('lama-quick-design-studio.html'));
  app.get('/download/lama-ipad.html', sendStandaloneAttachment('lama-ipad.html'));
  app.get('/download/index.html', sendStandaloneAttachment('index.html'));
  app.get('/download/github-pages-site.zip', (_req: Request, res: Response) => {
    const filePath = resolveStaticAsset('github-pages-site.zip');
    if (!filePath) {
      res.status(404).send('GitHub Pages ZIP package not found.');
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="github-pages-site.zip"');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(filePath);
  });

  app.get('/save-to-device.html', (_req: Request, res: Response) => {
    const filePath = resolveStaticAsset('save-to-device.html');
    if (!filePath) {
      res.status(404).send('Save page not found.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(filePath);
  });

  // Fast, zero-HMR direct route optimized for opening straight inside Chrome on iPad!
  app.get('/ipad', (_req: Request, res: Response) => {
    const filePath = resolveStaticAsset('lama-quick-design-studio.html');
    if (!filePath) {
      res.status(404).send('iPad standalone HTML bundle not found.');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(filePath);
  });

  app.get('/lama-quick-design-studio.html', (req: Request, res: Response) => {
    const filePath = resolveStaticAsset('lama-quick-design-studio.html');
    if (!filePath) {
      res.status(404).send('Standalone HTML bundle not found.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.query.download === '1') {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="lama-quick-design-studio.html"'
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
    } else {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }
    res.sendFile(filePath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lama | Quick Design Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
