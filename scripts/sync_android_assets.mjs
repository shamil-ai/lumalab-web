#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import JSZip from 'jszip';

const HOME = process.env.HOME || '/data/data/com.termux/files/home';
const ANDROID_ASSETS = path.resolve(HOME, 'LumaLab/app/src/main/assets');
const WEB_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PACKS_DIR = path.join(WEB_ROOT, 'public/packs');
const THUMBS_DIR = path.join(PACKS_DIR, 'thumbs');
const MAX_PACK_BYTES = 14 * 1024 * 1024; // Strictly < 15 MB per .llpack file

if (!fs.existsSync(ANDROID_ASSETS)) {
  console.error(`Missing Android assets directory at ${ANDROID_ASSETS}`);
  process.exit(1);
}

fs.rmSync(PACKS_DIR, { recursive: true, force: true });
fs.mkdirSync(THUMBS_DIR, { recursive: true });

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function cleanTitle(raw) {
  return raw
    .replace(/\.(png|webp|jpg|jpeg|svg|ttf|otf)$/i, '')
    .replace(/^(3D|PRO|LIGHT|ELEMENTS)_/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function categoryFromRel(relPath) {
  const parts = relPath.split('/');
  if (parts.length >= 3) {
    return parts[1]
      .replace(/^(3D|PRO|LIGHT|ELEMENTS)_/i, '')
      .replace(/_/g, ' ')
      .trim() || 'General';
  }
  return 'General';
}

function copyThumb(srcAbsPath, relThumbPath) {
  const dest = path.join(THUMBS_DIR, relThumbPath);
  ensureDir(path.dirname(dest));
  fs.copyFileSync(srcAbsPath, dest);
  return `./packs/thumbs/${relThumbPath.replace(/\\/g, '/')}`;
}

function readTtfName(buf) {
  try {
    if (buf.length < 16) return { family: null, subfamily: null };
    const numTables = buf.readUInt16BE(4);
    let nameOffset = 0;
    let nameLen = 0;
    for (let i = 0; i < numTables; i++) {
      const off = 12 + i * 16;
      if (off + 16 > buf.length) break;
      const tag = buf.toString('ascii', off, off + 4);
      if (tag === 'name') {
        nameOffset = buf.readUInt32BE(off + 8);
        nameLen = buf.readUInt32BE(off + 12);
        break;
      }
    }
    if (!nameOffset || nameOffset + nameLen > buf.length) return { family: null, subfamily: null };
    const tbl = buf.subarray(nameOffset, nameOffset + nameLen);
    const count = tbl.readUInt16BE(2);
    const strOff = tbl.readUInt16BE(4);
    let family = null;
    let subfamily = null;
    for (let i = 0; i < count; i++) {
      const recOff = 6 + i * 12;
      if (recOff + 12 > tbl.length) break;
      const pid = tbl.readUInt16BE(recOff);
      const nid = tbl.readUInt16BE(recOff + 6);
      const length = tbl.readUInt16BE(recOff + 8);
      const offset = tbl.readUInt16BE(recOff + 10);
      const start = strOff + offset;
      if (start + length > tbl.length) continue;
      const raw = tbl.subarray(start, start + length);
      let decoded = '';
      if (pid === 0 || pid === 3) {
        const swapped = Buffer.allocUnsafe(raw.length - (raw.length % 2));
        for (let b = 0; b + 1 < raw.length; b += 2) {
          swapped[b] = raw[b + 1];
          swapped[b + 1] = raw[b];
        }
        decoded = swapped.toString('utf16le');
      } else {
        decoded = raw.toString('latin1');
      }
      decoded = decoded.replace(/\u0000/g, '').trim();
      if (!decoded) continue;
      if ((nid === 1 || nid === 16) && (pid === 3 || !family)) family = decoded;
      if ((nid === 2 || nid === 17) && (pid === 3 || !subfamily)) subfamily = decoded;
    }
    return { family, subfamily };
  } catch {
    return { family: null, subfamily: null };
  }
}

function argbIntToHex(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '#ffffff';
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function parsePlabGradientV2(str) {
  if (!str || typeof str !== 'string') return null;
  const parts = str.split(';');
  if (parts.length < 4) return null;
  const colors = parts[3].split('/').map((x) => parseInt(x, 10)).filter(Number.isFinite);
  if (colors.length < 2) return null;
  const typeNum = parseInt(parts[1], 10);
  return {
    startColor: argbIntToHex(colors[0]),
    endColor: argbIntToHex(colors[colors.length - 1]),
    type: typeNum === 4 ? 'RADIAL' : 'LINEAR',
    angleDegrees: 135
  };
}

function parsePlabPreset(dirName, jsonObj) {
  const cw = 1080;
  const ch = 1080;
  let background = { type: 'solid', color: '#262626' };
  const bgType = Number(jsonObj.bgType ?? 1);
  if (bgType === 3) {
    background = { type: 'transparent' };
  } else if (bgType === 4 || (jsonObj.bgGradientV2 && bgType !== 1)) {
    background = {
      type: 'gradient',
      gradient: parsePlabGradientV2(jsonObj.bgGradientV2) || {
        startColor: '#2c2c2c',
        endColor: '#141414',
        type: 'LINEAR',
        angleDegrees: 135
      }
    };
  } else if (jsonObj.bgColor !== undefined) {
    const col = argbIntToHex(jsonObj.bgColor);
    background = { type: 'solid', color: col === '#ffffff' && bgType === 2 ? '#1f1f1f' : col };
  }

  const layers = [];
  const bundle = jsonObj.objectsBundle || {};
  const ids = Array.isArray(jsonObj.objectsIds) ? jsonObj.objectsIds : Object.keys(bundle);

  for (const objId of ids) {
    const obj = bundle[objId];
    if (!obj || typeof obj !== 'object') continue;
    if (obj.objectHidden === true) continue;
    const textStr = typeof obj.textTextString === 'string' ? obj.textTextString : null;
    if (!textStr) continue;

    const oldW = Number(obj.shapeOldContainerWidth || 800) || 800;
    const oldH = Number(obj.shapeOldContainerHeight || 800) || 800;
    const rawX = Number(obj.shapeX ?? oldW / 2);
    const rawY = Number(obj.shapeY ?? oldH / 2);
    const scaleRatio = cw / Math.max(360, oldW);
    const fontSize = Math.max(24, Math.min(180, (Number(obj.textTextSize) || 54) * scaleRatio * 1.15));
    const maxW = Math.max(240, Math.min(960, (Number(obj.textMaxWidth) || oldW * 0.8) * scaleRatio));

    let color = '#ffffff';
    const intervalObj = obj.textTextColor?.interval1;
    if (intervalObj && intervalObj.textsIntervalsColor !== undefined) {
      color = argbIntToHex(intervalObj.textsIntervalsColor);
    }
    const fillType = Number(obj.textTextFillType ?? 1);
    const gradient = fillType === 2 ? parsePlabGradientV2(obj.textTextGradientV2) : null;
    const alignCode = Number(obj.textAlignment ?? 17);
    const align = alignCode === 3 ? 'left' : alignCode === 5 ? 'right' : 'center';

    layers.push({
      id: `preset_${dirName}_${objId}`,
      type: 'text',
      name: `Text ${layers.length + 1}`,
      x: Math.max(120, Math.min(cw - 120, rawX * scaleRatio + maxW * 0.15)),
      y: Math.max(120, Math.min(ch - 120, (rawY / Math.max(360, oldH)) * ch + fontSize * 0.6)),
      width: maxW,
      height: Math.max(100, fontSize * 1.6),
      scaleX: 1,
      scaleY: 1,
      rotation: Number(obj.textRotation || 0) || 0,
      opacity: Math.max(0.1, Math.min(1, Number(obj.textOpacity ?? 100) / 100)),
      isVisible: true,
      isLocked: false,
      text: textStr,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Malayalam", sans-serif',
      fontSize,
      color,
      gradient,
      align,
      direction: 'auto',
      isBold: obj.textBold !== undefined && Object.keys(obj.textBold).length > 0 ? true : fontSize > 48,
      isItalic: obj.textItalic !== undefined && Object.keys(obj.textItalic).length > 0,
      strokeColor: obj.textStrokeColor !== undefined ? argbIntToHex(obj.textStrokeColor) : '#000000',
      strokeWidth: obj.textStrokeEnabled ? Number(obj.textStrokeWidth || 3) : 0,
      shadowColor: obj.textOuterColor !== undefined ? argbIntToHex(obj.textOuterColor) : 'rgba(0,0,0,0.5)',
      shadowBlur: obj.textOuterEnabled ? Number(obj.textOuterRadius || 8) : 0,
      shadowOffsetX: Number(obj.textOuterDx || 0),
      shadowOffsetY: Number(obj.textOuterDy || 3),
      letterSpacing: Number(obj.textLetterSpacing || 0),
      lineHeight: Math.max(1.0, Math.min(1.8, 1.2 + Number(obj.textLineSpacing || 0) * 0.02))
    });
  }

  return {
    id: `plab_${dirName}`,
    name: dirName === '1.default' ? 'Clean Studio Default' : `Preset ${dirName}`,
    category: 'Android Presets',
    canvasWidth: cw,
    canvasHeight: ch,
    background,
    layers
  };
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

async function writeZipPack(packId, entries) {
  const zip = new JSZip();
  for (const entry of entries) {
    zip.file(entry.zipPath, entry.buffer);
  }
  const blobBuf = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });
  const fileName = `${packId}.llpack`;
  const outPath = path.join(PACKS_DIR, fileName);
  fs.writeFileSync(outPath, blobBuf);
  return { fileName, sizeBytes: blobBuf.length, packUrl: `./packs/${fileName}` };
}

async function splitAndWritePacks(baseId, type, title, categoryLabel, records) {
  const createdPacks = [];
  let batch = [];
  let batchSize = 0;
  let partIdx = 1;

  const flush = async () => {
    if (batch.length === 0) return;
    const packId = partIdx === 1 && batch.length === records.length ? baseId : `${baseId}_p${partIdx}`;
    const packName = partIdx === 1 && batch.length === records.length ? title : `${title} (${partIdx})`;
    const zipEntries = batch.map((r) => ({ zipPath: r.zipPath, buffer: r.buffer }));
    const meta = await writeZipPack(packId, zipEntries);
    createdPacks.push({
      id: packId,
      type,
      name: packName,
      category: categoryLabel,
      itemCount: batch.length,
      sizeBytes: meta.sizeBytes,
      packUrl: meta.packUrl,
      items: batch.map((r) => r.manifestItem)
    });
    batch = [];
    batchSize = 0;
    partIdx++;
  };

  for (const rec of records) {
    if (batch.length > 0 && batchSize + rec.buffer.length > MAX_PACK_BYTES) {
      await flush();
    }
    batch.push(rec);
    batchSize += rec.buffer.length;
  }
  await flush();
  return createdPacks;
}

async function main() {
  const indexRaw = JSON.parse(fs.readFileSync(path.join(ANDROID_ASSETS, 'asset_index.json'), 'utf-8'));
  const indexMap = new Map();
  for (const item of indexRaw.items || []) {
    const cleanRel = String(item.fullPath || '').replace(/^asset:/, '');
    indexMap.set(cleanRel, item);
  }

  // 1. 3D Graphics & Stickers
  const threeDFiles = walkFiles(path.join(ANDROID_ASSETS, '3d')).filter((p) => /\.(png|webp|jpg|jpeg)$/i.test(p));
  const threeDRecs = threeDFiles.map((abs) => {
    const rel = path.relative(ANDROID_ASSETS, abs).replace(/\\/g, '/');
    const idxEntry = indexMap.get(rel);
    const thumbSrc = idxEntry?.thumbPath
      ? path.join(ANDROID_ASSETS, idxEntry.thumbPath.replace(/^asset:/, ''))
      : abs;
    const thumbOutRel = `${rel.replace(/\.[^.]+$/, '')}_thumb${path.extname(thumbSrc) || '.webp'}`;
    const thumbUrl = copyThumb(fs.existsSync(thumbSrc) ? thumbSrc : abs, thumbOutRel);
    const buf = fs.readFileSync(abs);
    const cat = idxEntry?.category || categoryFromRel(rel);
    const title = idxEntry?.title || cleanTitle(path.basename(rel));
    return {
      zipPath: rel,
      buffer: buf,
      manifestItem: {
        id: rel,
        title,
        category: cat,
        tags: [cat.toLowerCase(), '3d', 'sticker', title.toLowerCase()],
        zipPath: rel,
        thumbUrl,
        mime: rel.endsWith('.webp') ? 'image/webp' : 'image/png',
        sizeBytes: buf.length
      }
    };
  });

  // 2. Pro Stickers (split cleanly into Light/Glow vs FX/Frames/Y2K)
  const proFiles = walkFiles(path.join(ANDROID_ASSETS, 'pro_stickers')).filter((p) => /\.(png|webp|jpg|jpeg)$/i.test(p));
  const proRecs = proFiles.map((abs) => {
    const rel = path.relative(ANDROID_ASSETS, abs).replace(/\\/g, '/');
    const idxEntry = indexMap.get(rel);
    const thumbSrc = idxEntry?.thumbPath
      ? path.join(ANDROID_ASSETS, idxEntry.thumbPath.replace(/^asset:/, ''))
      : abs;
    const thumbOutRel = `${rel.replace(/\.[^.]+$/, '')}_thumb${path.extname(thumbSrc) || '.webp'}`;
    const thumbUrl = copyThumb(fs.existsSync(thumbSrc) ? thumbSrc : abs, thumbOutRel);
    const buf = fs.readFileSync(abs);
    const cat = idxEntry?.category || categoryFromRel(rel);
    const title = idxEntry?.title || cleanTitle(path.basename(rel));
    return {
      zipPath: rel,
      buffer: buf,
      manifestItem: {
        id: rel,
        title,
        category: cat,
        tags: [cat.toLowerCase(), 'pro', 'sticker', title.toLowerCase()],
        zipPath: rel,
        thumbUrl,
        mime: rel.endsWith('.webp') ? 'image/webp' : rel.endsWith('.jpg') ? 'image/jpeg' : 'image/png',
        sizeBytes: buf.length
      }
    };
  });

  // 3. Backgrounds & Textures
  const bgFiles = walkFiles(path.join(ANDROID_ASSETS, 'backgrounds')).filter((p) => /\.(png|webp|jpg|jpeg)$/i.test(p));
  const bgRecs = bgFiles.map((abs) => {
    const rel = path.relative(ANDROID_ASSETS, abs).replace(/\\/g, '/');
    const idxEntry = indexMap.get(rel);
    const thumbSrc = idxEntry?.thumbPath
      ? path.join(ANDROID_ASSETS, idxEntry.thumbPath.replace(/^asset:/, ''))
      : abs;
    const thumbOutRel = `${rel.replace(/\.[^.]+$/, '')}_thumb${path.extname(thumbSrc) || '.webp'}`;
    const thumbUrl = copyThumb(fs.existsSync(thumbSrc) ? thumbSrc : abs, thumbOutRel);
    const buf = fs.readFileSync(abs);
    const cat = idxEntry?.category || categoryFromRel(rel);
    const title = idxEntry?.title || cleanTitle(path.basename(rel));
    return {
      zipPath: rel,
      buffer: buf,
      manifestItem: {
        id: rel,
        title,
        category: cat,
        tags: [cat.toLowerCase(), 'background', cat.includes('Paper') ? 'texture' : 'backdrop', title.toLowerCase()],
        zipPath: rel,
        thumbUrl,
        mime: rel.endsWith('.webp') ? 'image/webp' : 'image/png',
        sizeBytes: buf.length
      }
    };
  });

  // Texture-only pack (Paper Textures + Deewana 54 JPEG texture + Grunge texture overlays)
  const texRecs = [];
  for (const r of bgRecs) {
    if (r.manifestItem.category.toLowerCase().includes('paper') || r.manifestItem.category.toLowerCase().includes('abstract')) {
      texRecs.push({
        zipPath: `textures/${path.basename(r.zipPath)}`,
        buffer: r.buffer,
        manifestItem: {
          ...r.manifestItem,
          id: `tex/${r.manifestItem.id}`,
          zipPath: `textures/${path.basename(r.zipPath)}`
        }
      });
    }
  }
  const deewanaTexAbs = path.join(ANDROID_ASSETS, 'textstyles/Deewana 54/res/jkkD');
  if (fs.existsSync(deewanaTexAbs)) {
    const buf = fs.readFileSync(deewanaTexAbs);
    const thumbUrl = copyThumb(deewanaTexAbs, 'textures/gold_foil_jkkD.jpg');
    texRecs.push({
      zipPath: 'textures/gold_foil_jkkD.jpg',
      buffer: buf,
      manifestItem: {
        id: 'textures/gold_foil_jkkD.jpg',
        title: 'Metallic Gold Foil',
        category: 'Metallic & Foil',
        tags: ['texture', 'gold', 'foil', 'metallic'],
        zipPath: 'textures/gold_foil_jkkD.jpg',
        thumbUrl,
        mime: 'image/jpeg',
        sizeBytes: buf.length
      }
    });
  }

  // 4. Deduplicated Fonts (canonical Family + Weight/Style)
  const fontCandidates = [];
  const allAssetFiles = walkFiles(ANDROID_ASSETS);
  for (const abs of allAssetFiles) {
    const base = path.basename(abs);
    if (base === 'deleted' || base === 'thumb' || base === 'data.plab' || base === 'asset_index.json') continue;
    if (abs.includes('/res/') || abs.includes('/fonts/')) {
      const buf = fs.readFileSync(abs);
      const magic = buf.subarray(0, 4).toString('binary');
      if (magic === '\x00\x01\x00\x00' || magic === 'OTTO' || magic === 'ttcf' || magic === 'true') {
        const { family, subfamily } = readTtfName(buf);
        const fam = (family || cleanTitle(path.basename(path.dirname(path.dirname(abs))))).trim();
        const sub = (subfamily || 'Regular').trim();
        const ext = magic === 'OTTO' ? 'otf' : 'ttf';
        const canonKey = `${fam.toLowerCase()}::${sub.toLowerCase()}`;
        const sha = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10);
        fontCandidates.push({ canonKey, sha, fam, sub, ext, buf, relSrc: path.relative(ANDROID_ASSETS, abs) });
      }
    }
  }
  const seenCanon = new Set();
  const dedupFontRecs = [];
  const fontIdBySourceDir = new Map();
  for (const fc of fontCandidates) {
    const tsDir = path.basename(path.dirname(path.dirname(path.join(ANDROID_ASSETS, fc.relSrc))));
    const slug = `${fc.fam}_${fc.sub}`.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
    const fontId = `font_${slug}_${fc.sha.slice(0, 4)}`;
    if (!seenCanon.has(fc.canonKey)) {
      seenCanon.add(fc.canonKey);
      const zipPath = `fonts/${slug}.${fc.ext}`;
      dedupFontRecs.push({
        canonKey: fc.canonKey,
        zipPath,
        buffer: fc.buf,
        manifestItem: {
          id: fontId,
          title: fc.sub && fc.sub.toLowerCase() !== 'regular' ? `${fc.fam} ${fc.sub}` : fc.fam,
          family: `LumaBundled_${slug}`,
          displayFamily: fc.fam,
          style: fc.sub,
          category: 'Display & Poster',
          tags: ['font', fc.fam.toLowerCase(), fc.sub.toLowerCase()],
          zipPath,
          mime: fc.ext === 'otf' ? 'font/otf' : 'font/ttf',
          sizeBytes: fc.buf.length
        }
      });
      fontIdBySourceDir.set(tsDir, { id: fontId, family: `LumaBundled_${slug}` });
    } else {
      const existing = dedupFontRecs.find((x) => x.canonKey === fc.canonKey);
      if (existing) fontIdBySourceDir.set(tsDir, { id: existing.manifestItem.id, family: existing.manifestItem.family });
    }
  }

  // 5. Presets & Built-in Templates
  const presetsDir = path.join(ANDROID_ASSETS, 'presets');
  const presetDirs = fs.existsSync(presetsDir) ? fs.readdirSync(presetsDir).sort() : [];
  const presetDocs = [];
  const presetRecs = [];

  // 4 BuiltInPresets templates from BuiltInPresets.kt
  const builtInTemplates = [
    {
      id: 'tpl_obsidian_glass',
      name: 'Obsidian Glass (1:1)',
      category: 'Featured Templates',
      canvasWidth: 1080,
      canvasHeight: 1080,
      background: { type: 'gradient', gradient: { startColor: '#0e1320', endColor: '#07090e', type: 'RADIAL', angleDegrees: 135 } },
      layers: [
        { id: 'obs_card', type: 'shape', name: 'Glass Card', x: 540, y: 540, width: 820, height: 460, scaleX: 1, scaleY: 1, rotation: 0, opacity: 0.88, isVisible: true, isLocked: false, shapeKind: 'rounded', fillColor: '#16181f', fillGradient: null, strokeColor: '#445577', strokeWidth: 3, cornerRadius: 44 },
        { id: 'obs_h1', type: 'text', name: 'Headline', x: 540, y: 495, width: 760, height: 160, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, text: 'LUMALAB STUDIO', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: 82, color: '#ffffff', gradient: { startColor: '#ffffff', endColor: '#38bdf8', type: 'LINEAR', angleDegrees: 0 }, align: 'center', direction: 'auto', isBold: true, isItalic: false, strokeColor: '#000000', strokeWidth: 0, shadowColor: 'rgba(38,128,235,0.65)', shadowBlur: 20, shadowOffsetX: 0, shadowOffsetY: 4, letterSpacing: 0, lineHeight: 1.2 },
        { id: 'obs_sub', type: 'text', name: 'Subtitle', x: 540, y: 605, width: 680, height: 90, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, text: 'DARK GLASS EDITION', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: 36, color: '#b8bcc8', gradient: null, align: 'center', direction: 'auto', isBold: false, isItalic: false, strokeColor: '#000000', strokeWidth: 0, shadowColor: '#000000', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, letterSpacing: 6, lineHeight: 1.2 }
      ]
    },
    {
      id: 'tpl_yt_impact',
      name: 'YouTube Impact (16:9)',
      category: 'Featured Templates',
      canvasWidth: 1920,
      canvasHeight: 1080,
      background: { type: 'gradient', gradient: { startColor: '#161c2e', endColor: '#0a0b10', type: 'LINEAR', angleDegrees: 135 } },
      layers: [
        { id: 'yt_rib', type: 'shape', name: 'Accent Ribbon', x: 760, y: 540, width: 980, height: 240, scaleX: 1, scaleY: 1, rotation: -3, opacity: 1, isVisible: true, isLocked: false, shapeKind: 'rounded', fillColor: '#2680eb', fillGradient: { startColor: '#2680eb', endColor: '#38bdf8', type: 'LINEAR', angleDegrees: 0 }, strokeColor: '#ffffff', strokeWidth: 0, cornerRadius: 32 },
        { id: 'yt_title', type: 'text', name: 'Main Title', x: 760, y: 535, width: 920, height: 200, scaleX: 1, scaleY: 1, rotation: -3, opacity: 1, isVisible: true, isLocked: false, text: 'PRO WORKFLOW', fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: 112, color: '#ffffff', gradient: null, align: 'center', direction: 'auto', isBold: true, isItalic: false, strokeColor: '#0a0c12', strokeWidth: 8, shadowColor: 'rgba(0,0,0,0.8)', shadowBlur: 18, shadowOffsetX: 0, shadowOffsetY: 10, letterSpacing: 2, lineHeight: 1.15 },
        { id: 'yt_badge', type: 'shape', name: 'Star Badge', x: 1520, y: 520, width: 340, height: 340, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, shapeKind: 'badge', fillColor: '#f59e0b', fillGradient: { startColor: '#fde047', endColor: '#f59e0b', type: 'LINEAR', angleDegrees: 90 }, strokeColor: '#ffffff', strokeWidth: 0, cornerRadius: 0 }
      ]
    },
    {
      id: 'tpl_ig_quote',
      name: 'Editorial Quote (4:5)',
      category: 'Featured Templates',
      canvasWidth: 1080,
      canvasHeight: 1350,
      background: { type: 'gradient', gradient: { startColor: '#1f1032', endColor: '#0c0e16', type: 'LINEAR', angleDegrees: 160 } },
      layers: [
        { id: 'q_ring', type: 'shape', name: 'Center Ring', x: 540, y: 660, width: 720, height: 720, scaleX: 1, scaleY: 1, rotation: 0, opacity: 0.25, isVisible: true, isLocked: false, shapeKind: 'circle', fillColor: '#000000', fillGradient: null, strokeColor: '#38bdf8', strokeWidth: 6, cornerRadius: 0 },
        { id: 'q_hdr', type: 'text', name: 'Header', x: 540, y: 450, width: 780, height: 180, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, text: 'CREATE BEYOND LIMITS', fontFamily: 'Georgia, "Times New Roman", serif', fontSize: 64, color: '#ffffff', gradient: { startColor: '#f472b6', endColor: '#38bdf8', type: 'LINEAR', angleDegrees: 0 }, align: 'center', direction: 'auto', isBold: true, isItalic: false, strokeColor: '#000000', strokeWidth: 0, shadowColor: '#000000', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, letterSpacing: 2, lineHeight: 1.2 },
        { id: 'q_body', type: 'text', name: 'Quote Body', x: 540, y: 740, width: 760, height: 220, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, text: 'Design at 60 FPS\nZero Clutter • Pure Craft', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontSize: 48, color: '#e2e8f0', gradient: null, align: 'center', direction: 'auto', isBold: false, isItalic: false, strokeColor: '#000000', strokeWidth: 0, shadowColor: '#000000', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, letterSpacing: 0, lineHeight: 1.35 }
      ]
    },
    {
      id: 'tpl_sunset_poster',
      name: 'Horizon Poster (3:4)',
      category: 'Featured Templates',
      canvasWidth: 1200,
      canvasHeight: 1600,
      background: { type: 'gradient', gradient: { startColor: '#2b102f', endColor: '#0e121e', type: 'LINEAR', angleDegrees: 135 } },
      layers: [
        { id: 'sun_disc', type: 'shape', name: 'Sun Disc', x: 600, y: 580, width: 560, height: 560, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, shapeKind: 'circle', fillColor: '#ec4899', fillGradient: { startColor: '#fbbf24', endColor: '#ec4899', type: 'LINEAR', angleDegrees: 90 }, strokeColor: '#ffffff', strokeWidth: 0, cornerRadius: 0 },
        { id: 'sun_title', type: 'text', name: 'Poster Title', x: 600, y: 1120, width: 960, height: 200, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, isVisible: true, isLocked: false, text: 'HORIZON', fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: 140, color: '#ffffff', gradient: null, align: 'center', direction: 'auto', isBold: true, isItalic: false, strokeColor: '#000000', strokeWidth: 0, shadowColor: 'rgba(0,0,0,0.7)', shadowBlur: 24, shadowOffsetX: 0, shadowOffsetY: 12, letterSpacing: 8, lineHeight: 1.1 }
      ]
    }
  ];

  for (const tpl of builtInTemplates) {
    const buf = Buffer.from(JSON.stringify(tpl, null, 2), 'utf-8');
    presetRecs.push({
      zipPath: `presets/${tpl.id}.json`,
      buffer: buf,
      manifestItem: {
        id: tpl.id,
        title: tpl.name,
        category: tpl.category,
        tags: ['template', 'preset', tpl.name.toLowerCase()],
        zipPath: `presets/${tpl.id}.json`,
        thumbUrl: './icons/icon-192.png',
        mime: 'application/json',
        sizeBytes: buf.length
      }
    });
  }

  for (const d of presetDirs) {
    const fullDir = path.join(presetsDir, d);
    if (!fs.statSync(fullDir).isDirectory()) continue;
    if (fs.existsSync(path.join(fullDir, 'deleted'))) continue;
    const plabPath = path.join(fullDir, 'data.plab');
    if (!fs.existsSync(plabPath)) continue;
    try {
      const jsonObj = JSON.parse(fs.readFileSync(plabPath, 'utf-8'));
      const parsed = parsePlabPreset(d, jsonObj);
      const thumbPath = path.join(fullDir, 'thumb');
      const thumbUrl = fs.existsSync(thumbPath)
        ? copyThumb(thumbPath, `presets/${d}_thumb.png`)
        : './icons/icon-192.png';
      const buf = Buffer.from(JSON.stringify(parsed), 'utf-8');
      presetRecs.push({
        zipPath: `presets/${parsed.id}.json`,
        buffer: buf,
        manifestItem: {
          id: parsed.id,
          title: parsed.name,
          category: 'Android Presets',
          tags: ['preset', d.toLowerCase()],
          zipPath: `presets/${parsed.id}.json`,
          thumbUrl,
          mime: 'application/json',
          sizeBytes: buf.length
        }
      });
    } catch {
      // Skip malformed preset
    }
  }

  // 6. Active Text Styles (Deewana)
  const tsDir = path.join(ANDROID_ASSETS, 'textstyles');
  const tsDirs = fs.existsSync(tsDir) ? fs.readdirSync(tsDir).sort() : [];
  const textStyleRecs = [];
  for (const d of tsDirs) {
    const fullDir = path.join(tsDir, d);
    if (!fs.statSync(fullDir).isDirectory()) continue;
    if (fs.existsSync(path.join(fullDir, 'deleted'))) continue;
    const plabPath = path.join(fullDir, 'data.plab');
    if (!fs.existsSync(plabPath)) continue;
    try {
      const obj = JSON.parse(fs.readFileSync(plabPath, 'utf-8'));
      const fillType = Number(obj.textTextFillType ?? 1);
      const col = obj.textTextColor?.interval1?.textsIntervalsColor !== undefined
        ? argbIntToHex(obj.textTextColor.interval1.textsIntervalsColor)
        : '#ffffff';
      const grad = fillType === 2 ? parsePlabGradientV2(obj.textTextGradientV2) : null;
      const fontRef = fontIdBySourceDir.get(d);
      const styleDef = {
        id: `ts_${d.replace(/\s+/g, '_').toLowerCase()}`,
        name: d,
        color: col,
        gradient: grad,
        fontId: fontRef?.id || null,
        fontFamily: fontRef?.family || null,
        isBold: true,
        isItalic: obj.textItalic !== undefined && Object.keys(obj.textItalic).length > 0,
        strokeColor: obj.textStrokeColor !== undefined ? argbIntToHex(obj.textStrokeColor) : '#000000',
        strokeWidth: obj.textStrokeEnabled ? Number(obj.textStrokeWidth || 4) : 0,
        shadowColor: obj.textOuterColor !== undefined ? argbIntToHex(obj.textOuterColor) : 'rgba(0,0,0,0.6)',
        shadowBlur: obj.textOuterEnabled ? Number(obj.textOuterRadius || 8) : 0,
        shadowOffsetX: Number(obj.textOuterDx || 2),
        shadowOffsetY: Number(obj.textOuterDy || 3),
        letterSpacing: Number(obj.textLetterSpacing || 0)
      };
      const thumbPath = path.join(fullDir, 'thumb');
      const thumbUrl = fs.existsSync(thumbPath)
        ? copyThumb(thumbPath, `textstyles/${d.replace(/\s+/g, '_')}_thumb.png`)
        : './icons/icon-192.png';
      const buf = Buffer.from(JSON.stringify(styleDef), 'utf-8');
      textStyleRecs.push({
        zipPath: `textstyles/${styleDef.id}.json`,
        buffer: buf,
        manifestItem: {
          id: styleDef.id,
          title: d,
          category: 'Text Styles',
          tags: ['textstyle', d.toLowerCase()],
          zipPath: `textstyles/${styleDef.id}.json`,
          thumbUrl,
          mime: 'application/json',
          sizeBytes: buf.length
        }
      });
    } catch {
      // Ignore malformed style
    }
  }

  const packs = [
    ...(await splitAndWritePacks('stickers_3d', 'sticker', '3D Graphics & Icons', '3D Elements', threeDRecs)),
    ...(await splitAndWritePacks('stickers_pro', 'sticker', 'Pro Stickers & Overlays', 'Pro Overlays', proRecs)),
    ...(await splitAndWritePacks('backgrounds_studio', 'background', 'Studio & Paper Backgrounds', 'Backgrounds', bgRecs)),
    ...(await splitAndWritePacks('textures_pack', 'texture', 'Paper & Foil Textures', 'Textures', texRecs)),
    ...(await splitAndWritePacks('fonts_bundled', 'font', 'Bundled Studio Display Fonts', 'Bundled Fonts', dedupFontRecs)),
    ...(await splitAndWritePacks('presets_studio', 'preset', 'Poster Presets & Templates', 'Presets & Templates', presetRecs)),
    ...(await splitAndWritePacks('textstyles_studio', 'template', 'Studio Text Styles (78)', 'Text Styles', textStyleRecs))
  ];

  const totalItems = packs.reduce((acc, p) => acc + p.itemCount, 0);
  const totalPackBytes = packs.reduce((acc, p) => acc + p.sizeBytes, 0);
  const manifest = {
    version: '1.1.0',
    generatedAt: new Date().toISOString(),
    totalPacks: packs.length,
    totalItems,
    totalPackBytes,
    counts: {
      stickers: threeDRecs.length + proRecs.length,
      backgrounds: bgRecs.length,
      textures: texRecs.length,
      fonts: dedupFontRecs.length,
      presets: presetRecs.length,
      textstyles: textStyleRecs.length
    },
    packs
  };

  fs.writeFileSync(path.join(PACKS_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log('=== Synced Android Assets into .llpack Bundles ===');
  for (const p of packs) {
    console.log(`  - ${p.id} [${p.type}]: ${p.itemCount} items (${(p.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`);
  }
  console.log(`Total packs: ${packs.length}, items: ${totalItems}, total .llpack size: ${(totalPackBytes / (1024 * 1024)).toFixed(2)} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
