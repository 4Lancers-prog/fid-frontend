import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../../i18n';
import { RefreshCw, Upload, ShieldAlert, Download } from 'lucide-react';
import fidCardFront from '../../assets/fid-card-front.png';
import fidCardBack from '../../assets/fid-card-back.png';
import { chargePrint, getFidFee } from '../../services/fid.service';
import { listFarmers } from '../../services/farmer.service';
import type { Farmer } from '../../types';
import { normaliseError } from '../../lib/api';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { TextArea } from '../../components/common/TextArea';
import { FormField } from '../../components/common/FormField';
import { Alert } from '../../components/common/Alert';

interface CardState {
  name: string;
  fatherName: string;
  gender: string;
  dob: string;
  fid: string;
  mobile: string;
  village: string;
  taluk: string;
  district: string;
  address: string;
  photo?: string;
}

const blankCard: CardState = { name: '', fatherName: '', gender: '', dob: '', fid: '', mobile: '', village: '', taluk: '', district: '', address: '', photo: undefined };

export function FidCardMakerPage() {
  const t = useT();
  const [card, setCard] = useState<CardState>(blankCard);
  const [fee, setFee] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const printingRef = useRef(false);
  const [masked, setMasked] = useState(false);
  const [capturing, setCapturing] = useState(false); // forces cards to full size during download capture

  // Fetch a saved farmer (from the Farmers module, kept 24h) to auto-fill the card.
  const [farmerQuery, setFarmerQuery] = useState('');
  const [farmerResults, setFarmerResults] = useState<Farmer[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const searchFarmers = async (q: string) => {
    setFarmerQuery(q);
    if (q.trim().length < 2) { setFarmerResults([]); setShowResults(false); return; }
    setSearching(true);
    try {
      const res = await listFarmers({ search: q.trim(), limit: 8 });
      setFarmerResults(res.items);
      setShowResults(true);
    } catch { /* ignore search errors */ } finally { setSearching(false); }
  };

  const pickFarmer = async (f: Farmer) => {
    setShowResults(false);
    setFarmerQuery(f.name);
    setCard((prev) => ({
      ...prev,
      name: f.name,
      gender: f.gender === 'male' ? 'ಪುರುಷ / Male' : f.gender === 'female' ? 'ಮಹಿಳೆ / Female' : prev.gender,
      mobile: f.mobile ?? '',
      fid: f.fid,
      village: f.village ?? '',
      taluk: f.taluk ?? '',
      district: f.district ?? '',
      address: f.address ?? '',
      photo: f.photo || prev.photo,
    }));
    setNotice({ tone: 'info', msg: `Loaded ${f.name}. Add father/husband name and date of birth if needed, then generate.` });
  };

  // Screenshot / save deterrents: blur the preview when the tab is hidden, the
  // window loses focus, or PrintScreen is pressed. (The browser cannot truly
  // block OS screenshots — these only deter casual capture.)
  useEffect(() => {
    const hide = () => { if (!printingRef.current) setMasked(true); };
    const showAgain = () => { if (!printingRef.current) setMasked(false); };
    const onVis = () => (document.visibilityState === 'hidden' ? hide() : showAgain());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || (e.key === 'p' && (e.ctrlKey || e.metaKey) && e.shiftKey)) {
        setMasked(true);
        setTimeout(() => { if (!printingRef.current) setMasked(false); }, 1500);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', hide);
    window.addEventListener('focus', showAgain);
    window.addEventListener('keyup', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', hide);
      window.removeEventListener('focus', showAgain);
      window.removeEventListener('keyup', onKey);
    };
  }, []);

  useEffect(() => {
    getFidFee().then((f) => setFee(f.feeRupees)).catch(() => setFee(5));
  }, []);


  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpe?g)$/.test(file.type)) {
      setNotice({ tone: 'error', msg: 'This file format is not supported. Upload a JPG, JPEG or PNG image.' });
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setNotice({ tone: 'error', msg: 'The selected image exceeds 3 MB. Choose a smaller file and upload again.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => setCard((c) => ({ ...c, photo: ev.target?.result as string }));
    reader.readAsDataURL(file);
  };

  // Generate a print-ready 4x6 image (front + back at true CR80 size) to print at a
  // photo shop and cut/laminate like a PAN card. Charges the wallet like printing.
  const handleDownload = async (format: 'png' | 'jpeg') => {
    if (!card.name.trim() || !card.fid.trim()) {
      setNotice({ tone: 'error', msg: 'Please enter at least the farmer name and FID number before downloading.' });
      return;
    }
    setGenerating(true);
    setNotice(null);
    try {
      await chargePrint(card.fid.trim());
      printingRef.current = true;
      setMasked(false);

      // Draw the cards straight onto a canvas (same template, photo and text positions as the
      // preview). This replaces html2canvas, which shifted text out of the green bars and could
      // break Kannada letters in the downloaded image.
      // 4x6 inch sheet at 300 DPI, each card at exact PAN / CR80 size (85.6 x 53.98 mm).
      const DPI = 300;
      const W = 4 * DPI, H = 6 * DPI;              // 1200 x 1800
      const cw = Math.round((85.6 / 25.4) * DPI);   // 1011
      const ch = Math.round((53.98 / 25.4) * DPI);  // 638
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      const x = Math.round((W - cw) / 2);
      const gap = 110;
      const topY = Math.round((H - (ch * 2 + gap)) / 2);
      await drawCard(ctx, 'front', card, x, topY, cw, ch);
      await drawCard(ctx, 'back', card, x, topY + ch + gap, cw, ch);

      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const url = canvas.toDataURL(mime, 0.95);
      const a = document.createElement('a');
      a.href = url;
      a.download = `FID-${card.fid.trim() || 'card'}.${format === 'jpeg' ? 'jpg' : 'png'}`;
      a.click();

      setNotice({ tone: 'success', msg: `₹${(fee ?? 5).toFixed(2)} deducted. 4×6 image downloaded — print it, then cut & laminate like a PAN card.` });
      setTimeout(() => { printingRef.current = false; setCard({ ...blankCard }); }, 600);
    } catch (e) {
      setNotice({ tone: 'error', msg: normaliseError(e).message });
    } finally {
      setGenerating(false);
      setCapturing(false);
    }
  };

  const set = (k: keyof CardState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setCard((c) => ({ ...c, [k]: e.target.value }));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{t('page.fid.t')}</h1>
        <p className="text-sm text-slate-500">
          Fill in the card details, then download the 4×6 card. Nothing is saved — the data is cleared after download. Each download charges your wallet.
        </p>
      </div>


      {notice && <div className="mb-4"><Alert tone={notice.tone}>{notice.msg}</Alert></div>}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: controls */}
        <Card>
          {/* Fetch a saved farmer (Farmers module, kept 24h) to auto-fill the card */}
          <div className="relative mb-4">
            <label className="mb-1 block text-sm font-medium text-slate-700">Fetch saved farmer</label>
            <Input
              placeholder="Search by name, FID or mobile…"
              value={farmerQuery}
              onChange={(e) => searchFarmers(e.target.value)}
              onFocus={() => farmerResults.length && setShowResults(true)}
            />
            {searching && <p className="mt-1 text-xs text-slate-400">Searching…</p>}
            {showResults && farmerResults.length > 0 && (
              <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                {farmerResults.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => pickFarmer(f)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-700">{f.name}</span>
                    <span className="text-xs text-slate-400">{f.fid}{f.mobile ? ` · ${f.mobile}` : ''}</span>
                  </button>
                ))}
              </div>
            )}
            {showResults && !searching && farmerResults.length === 0 && farmerQuery.trim().length >= 2 && (
              <p className="mt-1 text-xs text-slate-400">No saved farmer found. Enter details manually below.</p>
            )}
            <p className="mt-1 text-xs text-slate-400">Pick a farmer you saved in the Farmers module (kept for 24 hours), or type the details manually.</p>
          </div>

          <div className="grid gap-x-4 sm:grid-cols-2">
            <FormField label="ರೈತರ ಹೆಸರು / Farmer Name" htmlFor="c-name"><Input id="c-name" value={card.name} onChange={set('name')} /></FormField>
            <FormField label="FID ಸಂಖ್ಯೆ / FID Number" htmlFor="c-fid"><Input id="c-fid" value={card.fid} onChange={set('fid')} /></FormField>
            <FormField label="ಲಿಂಗ / Gender" htmlFor="c-gender"><Input id="c-gender" value={card.gender} onChange={set('gender')} /></FormField>
            <FormField label="ಜನ್ಮ ದಿನಾಂಕ / Date of Birth" htmlFor="c-dob"><Input id="c-dob" value={card.dob} onChange={set('dob')} /></FormField>
            <FormField label="ತಂದೆ/ಗಂಡನ ಹೆಸರು / Father / Husband" htmlFor="c-father"><Input id="c-father" value={card.fatherName} onChange={set('fatherName')} /></FormField>
            <FormField label="ಮೊಬೈಲ್ / Mobile" htmlFor="c-mob"><Input id="c-mob" value={card.mobile} onChange={set('mobile')} /></FormField>
            <FormField label="ಗ್ರಾಮ / Village" htmlFor="c-vil"><Input id="c-vil" value={card.village} onChange={set('village')} /></FormField>
            <FormField label="ತಾಲೂಕು / Taluk" htmlFor="c-tal"><Input id="c-tal" value={card.taluk} onChange={set('taluk')} /></FormField>
            <FormField label="ಜಿಲ್ಲೆ / District" htmlFor="c-dist"><Input id="c-dist" value={card.district} onChange={set('district')} /></FormField>
          </div>
          <FormField label="ವಿಳಾಸ / Address" htmlFor="c-addr"><TextArea id="c-addr" rows={2} value={card.address} onChange={set('address')} /></FormField>

          <FormField label="ಭಾವಚಿತ್ರ / Farmer Photo" htmlFor="c-photo" hint="JPG, JPEG or PNG · up to 3 MB">
            <input ref={fileRef} id="c-photo" type="file" accept="image/png,image/jpeg" onChange={onPhoto} className="hidden" />
            <Button type="button" variant="ghost" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> {card.photo ? 'Replace photo' : 'Upload photo'}
            </Button>
          </FormField>

          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setCard({ ...blankCard })}><RefreshCw className="h-4 w-4" /> Reset preview</Button>
            <Button onClick={() => handleDownload('jpeg')} loading={generating}>
              <Download className="h-4 w-4" /> Download 4×6 JPG {fee !== null ? `(₹${fee.toFixed(2)})` : ''}
            </Button>
          </div>
          <p className="mt-2 text-xs text-slate-500"><b>Download 4×6 JPG</b> to print at a photo shop and laminate like a PAN card (front &amp; back at exact card size with cut guides). Each download charges your wallet.</p>
        </Card>

        {/* Right: live preview (front + back) — screenshot/save deterrents applied */}
        <div
          className="relative flex flex-col items-center gap-4 rounded-2xl border border-dashed border-brand-300 bg-gradient-to-br from-brand-50 to-gold-100 p-5"
          onContextMenu={(e) => e.preventDefault()}
          style={{ userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
        >
          {masked && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-2xl bg-slate-900/80 text-center text-white">
              <ShieldAlert className="h-8 w-8" />
              <p className="px-6 text-sm font-semibold">Preview hidden — saving and screenshots are not allowed.</p>
            </div>
          )}
          <div id="fid-print-container" className="flex flex-wrap items-start justify-center gap-5" style={{ filter: masked ? 'blur(14px)' : 'none' }}>
            <div className="flex w-full max-w-[323px] flex-col items-center gap-1">
              <CardScaler capturing={capturing}><FidFront card={card} /></CardScaler>
            </div>
            <div className="flex w-full max-w-[323px] flex-col items-center gap-1">
              <CardScaler capturing={capturing}><FidBack card={card} /></CardScaler>
            </div>
          </div>
          <p className="text-center text-xs text-slate-500">Live preview · card build v10-pan</p>
        </div>
      </div>
    </div>
  );
}

const show = (v?: string) => (v && v.trim() ? v : '');


const CARD: React.CSSProperties = {
  width: '85.6mm', height: '44.7mm', borderRadius: '3mm', overflow: 'hidden',
  position: 'relative', flexShrink: 0, boxShadow: '0 5px 18px #0f513222', background: '#fff',
};

// CR80 card size in CSS px (96dpi: 1mm = 96/25.4 px). The card itself is always
// rendered at full size (so the 300-DPI download stays crisp); on narrow screens we
// only scale it down visually to fit. During capture `capturing` forces full scale.
const CARD_W_PX = (85.6 * 96) / 25.4; // ≈ 323.6
const CARD_H_PX = (44.7 * 96) / 25.4; // ≈ 168.9 (matches template aspect)

function CardScaler({ capturing, children }: { capturing: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setScale(Math.min(1, el.clientWidth / CARD_W_PX));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const s = capturing ? 1 : scale;
  return (
    <div
      ref={ref}
      style={{
        width: '100%',
        maxWidth: `${CARD_W_PX}px`,
        height: `${CARD_H_PX * s}px`,
        // The scaled card keeps its full 323px layout width (CSS transform only scales visually),
        // so clip the leftover to stop it forcing a horizontal page scroll. During capture we leave
        // it visible so html2canvas gets the full-size card.
        overflow: capturing ? 'visible' : 'hidden',
      }}
    >
      <div style={{ width: `${CARD_W_PX}px`, height: `${CARD_H_PX}px`, transform: `scale(${s})`, transformOrigin: 'top left' }}>
        {children}
      </div>
    </div>
  );
}

// ---- Card = the exact template image as background, with the farmer's data overlaid
// into each pre-printed green bar at its measured position (percent of the card). ----
const VAL_COLOR = '#176b17';

// A value placed inside one of the template's green bars. The box is EXACTLY the bar
// (never taller), so the text can never drift above the bar even if an html2canvas build
// top-aligns flex content on some devices. The font auto-shrinks to fit the bar's width
// AND height, so any-length value shows in full without clipping. `multiline` = address.
function Val({ box, value, size, multiline = false }: { box: { t: number; l: number; w: number; h: number }; value: string; size: number; multiline?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const spanRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const c = boxRef.current, s = spanRef.current;
    if (!c || !s) return;
    let fs = size;
    s.style.fontSize = fs + 'pt';
    // Shrink until the text fits both the width and the height of the bar.
    const fits = () => c.scrollWidth <= c.clientWidth + 0.5 && c.scrollHeight <= c.clientHeight + 0.5;
    let guard = 0;
    while (!fits() && fs > 3.5 && guard < 100) { fs -= 0.25; s.style.fontSize = fs + 'pt'; guard++; }
  }, [value, size, multiline]);
  return (
    <div
      ref={boxRef}
      style={{
        position: 'absolute', top: `${box.t}%`, left: `${box.l}%`, width: `${box.w}%`, height: `${box.h}%`,
        display: 'flex', alignItems: 'center', justifyContent: 'flex-start',
        paddingLeft: '1.4mm', paddingRight: '1mm', overflow: 'hidden', zIndex: 2,
      }}
    >
      <span ref={spanRef} style={{ fontSize: `${size}pt`, fontWeight: 800, color: VAL_COLOR, lineHeight: 1.08, whiteSpace: multiline ? 'normal' : 'nowrap', width: '100%' }}>{show(value)}</span>
    </div>
  );
}

type Field = { box: { t: number; l: number; w: number; h: number }; value: string; size: number; multiline?: boolean };
const FRONT_FIELDS = (card: CardState): Field[] => [
  { box: { t: 35.8, l: 29.7, w: 65.6, h: 6.8 }, value: card.name, size: 8 },
  { box: { t: 51.8, l: 29.7, w: 65.6, h: 7.1 }, value: card.fid, size: 8 },
  { box: { t: 68.5, l: 29.7, w: 23.5, h: 6.8 }, value: card.gender, size: 7 },
  { box: { t: 68.5, l: 61.2, w: 34.1, h: 6.8 }, value: card.dob, size: 7.5 },
];
const BACK_FIELDS = (card: CardState): Field[] => [
  { box: { t: 31.6, l: 12.6, w: 82.8, h: 5.8 }, value: card.fatherName, size: 8 },
  { box: { t: 45.0, l: 12.6, w: 34.2, h: 5.8 }, value: card.village, size: 7 },
  { box: { t: 45.0, l: 60.1, w: 35.4, h: 5.8 }, value: card.taluk, size: 7 },
  { box: { t: 58.2, l: 12.6, w: 34.2, h: 5.5 }, value: card.district, size: 7 },
  { box: { t: 58.2, l: 60.1, w: 35.4, h: 5.8 }, value: card.mobile, size: 7 },
  { box: { t: 72.5, l: 12.6, w: 50.5, h: 13.5 }, value: card.address, size: 6.5, multiline: true },
];

// ---- Download renderer: draws a card side onto the canvas at (x, y, w, h). Uses the same
// field boxes / font sizes as the preview (FRONT_FIELDS / BACK_FIELDS), so the download
// matches what is shown on screen. ----
const loadImg = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image();
  if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('Could not load card image. Please try again.'));
  img.src = src;
});

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const CANVAS_FONT = 'Inter, "Noto Sans Kannada", Roboto, Arial, Helvetica, sans-serif';
async function ensureCanvasFonts() {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts) return;
  const load = Promise.all([
    fonts.load('800 24px Inter', 'AaZz09'),
    fonts.load('800 24px "Noto Sans Kannada"', 'ಕನ್ನಡ'),
  ]).then(() => fonts.ready).catch(() => undefined);
  // Never block the download for long if a font can't be fetched.
  await Promise.race([load, new Promise((r) => setTimeout(r, 3000))]);
}

async function drawCard(ctx: CanvasRenderingContext2D, side: 'front' | 'back', card: CardState, x: number, y: number, w: number, h: number) {
  const pxPerMm = w / 85.6;
  const k = w / CARD_W_PX; // preview CSS px -> output px (text keeps the preview's proportions)
  // Fixed, explicit font list (not read from the page) so every phone/browser uses the same
  // sans-serif fonts as the preview, and make sure the web fonts are loaded before drawing.
  const fontFamily = CANVAS_FONT;
  await ensureCanvasFonts();

  ctx.save();
  roundRect(ctx, x, y, w, h, 3 * pxPerMm);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(await loadImg(side === 'front' ? fidCardFront : fidCardBack), x, y, w, h);

  if (side === 'front' && card.photo) {
    const img = await loadImg(card.photo);
    const bx = x + w * 0.036, by = y + h * 0.32, bw = w * 0.231, bh = h * 0.49;
    // object-fit: cover (never stretch the face)
    const s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    const sw = bw / s, sh = bh / s;
    const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
    ctx.save();
    roundRect(ctx, bx, by, bw, bh, 1.5 * pxPerMm);
    ctx.clip();
    ctx.drawImage(img, sx, sy, sw, sh, bx, by, bw, bh);
    ctx.restore();
  }

  const fields = side === 'front' ? FRONT_FIELDS(card) : BACK_FIELDS(card);
  ctx.fillStyle = VAL_COLOR;
  for (const f of fields) {
    const text = show(f.value).trim();
    if (!text) continue;
    const bx = x + (w * f.box.l) / 100, by = y + (h * f.box.t) / 100;
    const bw = (w * f.box.w) / 100, bh = (h * f.box.h) / 100;
    const padL = 1.4 * pxPerMm, padR = 1 * pxPerMm;
    const maxW = bw - padL - padR;
    let fsPt = f.size;
    const setFont = () => { ctx.font = `800 ${fsPt * (96 / 72) * k}px ${fontFamily}`; };
    const lineH = () => fsPt * (96 / 72) * k * 1.08;

    const wrap = (): string[] => {
      if (!f.multiline) return [text];
      const lines: string[] = [];
      let cur = '';
      for (const word of text.split(/\s+/)) {
        const tryLine = cur ? cur + ' ' + word : word;
        if (ctx.measureText(tryLine).width <= maxW || !cur) cur = tryLine;
        else { lines.push(cur); cur = word; }
      }
      if (cur) lines.push(cur);
      return lines;
    };

    setFont();
    let lines = wrap();
    const fits = () => lines.every((l) => ctx.measureText(l).width <= maxW + 0.5) && lines.length * lineH() <= bh + 0.5;
    let guard = 0;
    while (!fits() && fsPt > 3.5 && guard < 100) { fsPt -= 0.25; setFont(); lines = wrap(); guard++; }

    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    ctx.textAlign = 'left';
    // 'middle' puts the text's vertical centre exactly on y on every browser, so no
    // per-device font measurements are needed (those were unreliable on some phones).
    ctx.textBaseline = 'middle';
    const lh = lineH();
    const blockTop = by + (bh - lines.length * lh) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, bx + padL, blockTop + i * lh + lh / 2);
    });
    ctx.restore();
  }
  ctx.restore();
}

function FidFront({ card }: { card: CardState }) {
  return (
    <div className="fid-card-print" style={CARD} onContextMenu={(e) => e.preventDefault()}>
      <img src={fidCardFront} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', pointerEvents: 'none' }} />
      {card.photo && (
        <img src={card.photo} alt="" draggable={false} style={{ position: 'absolute', top: '32%', left: '3.6%', width: '23.1%', height: '49%', objectFit: 'cover', borderRadius: '1.5mm', zIndex: 2, pointerEvents: 'none' }} />
      )}
      {FRONT_FIELDS(card).map((f, i) => <Val key={i} box={f.box} value={f.value} size={f.size} multiline={f.multiline} />)}
    </div>
  );
}

function FidBack({ card }: { card: CardState }) {
  return (
    <div className="fid-card-print" style={CARD} onContextMenu={(e) => e.preventDefault()}>
      <img src={fidCardBack} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill', pointerEvents: 'none' }} />
      {BACK_FIELDS(card).map((f, i) => <Val key={i} box={f.box} value={f.value} size={f.size} multiline={f.multiline} />)}
    </div>
  );
}
