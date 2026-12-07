import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import { useT } from '../../i18n';
import { Printer, RefreshCw, Upload, ShieldAlert, Download } from 'lucide-react';
import { chargePrint, getFidFee } from '../../services/fid.service';
import { listFarmers, getFarmerAadhaar } from '../../services/farmer.service';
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
  dob: string;
  mobile: string;
  aadhaar: string;
  fid: string;
  address: string;
  survey: string;
  photo?: string;
}

const defaultCard: CardState = {
  name: 'ರಮೇಶ್ ಕುಮಾರ್ ಪಾಟೀಲ',
  fatherName: '',
  dob: '',
  mobile: '9880065988',
  aadhaar: '1234 5678 9012',
  fid: 'DK-FID-995717',
  address: 'ಸುಳ್ಳ, ಹುಬ್ಬಳ್ಳಿ, ಧಾರವಾಡ',
  survey: '',
};

const blankCard: CardState = { name: '', fatherName: '', dob: '', mobile: '', aadhaar: '', fid: '', address: '', survey: '', photo: undefined };

export function FidCardMakerPage() {
  const t = useT();
  const [card, setCard] = useState<CardState>(defaultCard);
  const [qr, setQr] = useState<string | undefined>();
  const [fee, setFee] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; msg: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const printingRef = useRef(false);
  const [masked, setMasked] = useState(false);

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
    let aadhaar = f.aadhaarMasked;
    try { aadhaar = await getFarmerAadhaar(f.id); } catch { /* fall back to masked */ }
    const address = f.address || [f.village, f.taluk, f.district].filter(Boolean).join(', ');
    setCard((prev) => ({
      ...prev,
      name: f.name,
      mobile: f.mobile ?? '',
      aadhaar,
      fid: f.fid,
      address,
      photo: f.photo || prev.photo,
    }));
    setNotice({ tone: 'info', msg: `Loaded ${f.name}. Add father/husband name, DOB and survey number if needed, then generate.` });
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

  useEffect(() => {
    if (!card.fid) { setQr(undefined); return; }
    QRCode.toDataURL(card.fid, { margin: 0, width: 160 }).then(setQr).catch(() => setQr(undefined));
  }, [card.fid]);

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

  const handleGenerate = async () => {
    if (!card.name.trim() || !card.fid.trim()) {
      setNotice({ tone: 'error', msg: 'Please enter at least the farmer name and FID number before printing.' });
      return;
    }
    setGenerating(true);
    setNotice(null);
    try {
      await chargePrint(card.fid.trim());
      setNotice({ tone: 'success', msg: `₹${(fee ?? 5).toFixed(2)} was deducted. Opening the print dialog…` });
      printingRef.current = true;
      setMasked(false);
      setTimeout(() => {
        window.print();
        // Nothing is stored: clear the card data after the print dialog.
        setTimeout(() => { printingRef.current = false; setCard({ ...blankCard }); setNotice({ tone: 'info', msg: 'Card data cleared. Nothing was saved.' }); }, 600);
      }, 300);
    } catch (e) {
      setNotice({ tone: 'error', msg: normaliseError(e).message });
    } finally {
      setGenerating(false);
    }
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
      await new Promise((r) => setTimeout(r, 350)); // let the un-blur render

      const container = document.getElementById('fid-print-container');
      const cards = container ? Array.from(container.querySelectorAll<HTMLElement>('.fid-card-print')) : [];
      if (cards.length < 2) throw new Error('Card preview not ready. Please try again.');
      const watermarks = container ? Array.from(container.querySelectorAll<HTMLElement>('.fid-watermark')) : [];
      watermarks.forEach((w) => (w.style.visibility = 'hidden')); // no watermark on the real card

      const scale = 3;
      const [frontCanvas, backCanvas] = await Promise.all([
        html2canvas(cards[0], { scale, backgroundColor: '#ffffff', useCORS: true }),
        html2canvas(cards[1], { scale, backgroundColor: '#ffffff', useCORS: true }),
      ]);
      watermarks.forEach((w) => (w.style.visibility = ''));

      // 4x6 inch sheet at 300 DPI, each card at exact CR80 size (85.6 x 53.98 mm).
      const DPI = 300;
      const W = 4 * DPI, H = 6 * DPI;            // 1200 x 1800
      const cw = Math.round((85.6 / 25.4) * DPI); // ~1011
      const ch = Math.round((53.98 / 25.4) * DPI); // ~637
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      const x = Math.round((W - cw) / 2);
      const gap = 110;
      const topY = Math.round((H - (ch * 2 + gap)) / 2);
      ctx.drawImage(frontCanvas, x, topY, cw, ch);
      ctx.drawImage(backCanvas, x, topY + ch + gap, cw, ch);

      // Faint cut guides so the shop/operator knows where to trim.
      ctx.strokeStyle = '#cbd5e1';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 1, topY - 1, cw + 2, ch + 2);
      ctx.strokeRect(x - 1, topY + ch + gap - 1, cw + 2, ch + 2);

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
    }
  };

  const set = (k: keyof CardState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setCard((c) => ({ ...c, [k]: e.target.value }));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{t('page.fid.t')}</h1>
        <p className="text-sm text-slate-500">
          Fill in the card details, then generate &amp; print. Nothing is saved — the data is cleared after printing. Printing charges your wallet.
        </p>
      </div>

      <div className="mb-4">
        <Alert tone="warning">
          <strong>Sample card:</strong> this is a private information card, not an official government-issued identity card.
          No government emblem is used. CR80 / PAN card size — 85.6 × 53.98 mm.
        </Alert>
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
            <FormField label="ಹೆಸರು / Name" htmlFor="c-name"><Input id="c-name" value={card.name} onChange={set('name')} /></FormField>
            <FormField label="ತಂದೆ/ಗಂಡ / Father / Husband" htmlFor="c-father"><Input id="c-father" value={card.fatherName} onChange={set('fatherName')} /></FormField>
            <FormField label="ಜನ್ಮ ದಿನಾಂಕ / DOB" htmlFor="c-dob"><Input id="c-dob" value={card.dob} onChange={set('dob')} placeholder="DD-MM-YYYY" /></FormField>
            <FormField label="ಮೊಬೈಲ್ / Mobile" htmlFor="c-mob"><Input id="c-mob" value={card.mobile} onChange={set('mobile')} /></FormField>
            <FormField label="ಆಧಾರ್ / Aadhaar" htmlFor="c-aad"><Input id="c-aad" value={card.aadhaar} onChange={set('aadhaar')} /></FormField>
            <FormField label="FID ಸಂಖ್ಯೆ / FID No." htmlFor="c-fid"><Input id="c-fid" value={card.fid} onChange={set('fid')} /></FormField>
          </div>
          <FormField label="ವಿಳಾಸ / Address" htmlFor="c-addr"><TextArea id="c-addr" rows={2} value={card.address} onChange={set('address')} /></FormField>
          <FormField label="ಸರ್ವೆ ನಂ. / ವಿಸ್ತೀರ್ಣ / Survey No. / Area" htmlFor="c-sur"><Input id="c-sur" value={card.survey} onChange={set('survey')} /></FormField>

          <FormField label="ಭಾವಚಿತ್ರ / Farmer Photo" htmlFor="c-photo" hint="JPG, JPEG or PNG · up to 3 MB">
            <input ref={fileRef} id="c-photo" type="file" accept="image/png,image/jpeg" onChange={onPhoto} className="hidden" />
            <Button type="button" variant="ghost" onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4" /> {card.photo ? 'Replace photo' : 'Upload photo'}
            </Button>
          </FormField>

          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="ghost" onClick={() => setCard({ ...defaultCard })}><RefreshCw className="h-4 w-4" /> Reset preview</Button>
            <Button onClick={handleGenerate} loading={generating}>
              <Printer className="h-4 w-4" /> Generate &amp; Print {fee !== null ? `(₹${fee.toFixed(2)})` : ''}
            </Button>
            <Button variant="ghost" onClick={() => handleDownload('jpeg')} loading={generating}>
              <Download className="h-4 w-4" /> Download 4×6 JPG
            </Button>
          </div>
          <p className="mt-2 text-xs text-slate-500"><b>Print</b> for an in-house printer, or <b>Download 4×6 JPG</b> to print at a photo shop and laminate like a PAN card (front &amp; back at exact card size with cut guides). Each generation charges your wallet.</p>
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
            <div className="flex flex-col items-center gap-1">
              <span className="side-label text-xs font-bold text-slate-500">ಮುಂಭಾಗ / FRONT</span>
              <FidFront card={card} />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="side-label text-xs font-bold text-slate-500">ಹಿಂಭಾಗ / BACK</span>
              <FidBack card={card} qr={qr} />
            </div>
          </div>
          <p className="text-center text-xs text-slate-500">Live preview · CR80 85.6 × 53.98 mm</p>
        </div>
      </div>
    </div>
  );
}

const show = (v?: string) => (v && v.trim() ? v : '—');
const cardBase: React.CSSProperties = {
  width: '85.6mm', height: '53.98mm', borderRadius: '3.18mm', overflow: 'hidden', position: 'relative',
  flexShrink: 0, border: '1px solid #087443', boxShadow: '0 5px 18px #0f513222',
  background: 'linear-gradient(135deg,#ecfdf5,#fff,#dcfce7)', color: '#112',
};
const headStyle: React.CSSProperties = { background: '#08633d', color: '#fff', padding: '2.5mm 3mm', display: 'flex', justifyContent: 'space-between', alignItems: 'center' };
const footStyle: React.CSSProperties = { position: 'absolute', bottom: 0, left: 0, right: 0, background: '#075333', color: '#fff', padding: '1.7mm 3mm', display: 'flex', justifyContent: 'space-between', fontSize: '6.5pt' };
const Watermark = () => (
  <div className="fid-watermark" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.14, display: 'grid', placeItems: 'center', transform: 'rotate(-25deg)', fontSize: '13px', fontWeight: 900, color: '#c00', textAlign: 'center' }}>
    PREVIEW ONLY • DIGITAL KARNATAKA
  </div>
);

function FidFront({ card }: { card: CardState }) {
  return (
    <div className="fid-card-print" style={cardBase}>
      <Watermark />
      <div style={headStyle}>
        <div><strong style={{ fontSize: '9pt' }}>ರೈತರ ಗುರುತಿನ ಚೀಟಿ</strong><small style={{ display: 'block', fontSize: '5.5pt' }}>FARMER IDENTITY CARD</small></div>
        <b style={{ fontSize: '9pt' }}>DK</b>
      </div>
      <div style={{ display: 'flex', gap: '3mm', padding: '2.5mm 3mm', alignItems: 'center', height: '34mm' }}>
        {card.photo ? (
          <img src={card.photo} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} style={{ pointerEvents: 'none', width: '18mm', height: '22mm', objectFit: 'cover', border: '1px solid #087443', borderRadius: '2px', background: '#fff' }} />
        ) : (
          <div style={{ width: '18mm', height: '22mm', border: '1px solid #087443', borderRadius: '2px', background: '#eef2f6', display: 'grid', placeItems: 'center', fontSize: '6pt', color: '#64748b' }}>PHOTO</div>
        )}
        <div style={{ fontSize: '6.6pt', lineHeight: 1.6, minWidth: 0 }}>
          <b style={{ fontSize: '8pt' }}>{show(card.name)}</b>
          <div>ತಂದೆ/ಗಂಡ: {show(card.fatherName)}</div>
          <div>DOB: {show(card.dob)}</div>
          <div>ಮೊಬೈಲ್: {show(card.mobile)}</div>
          <div>ಆಧಾರ್: {show(card.aadhaar)}</div>
        </div>
      </div>
      <div style={footStyle}><b>FID NO:</b><b>{show(card.fid)}</b></div>
    </div>
  );
}

function FidBack({ card, qr }: { card: CardState; qr?: string }) {
  return (
    <div className="fid-card-print" style={cardBase}>
      <Watermark />
      <div style={headStyle}>
        <strong style={{ fontSize: '9pt' }}>ಜಮೀನು ಮತ್ತು ವಿಳಾಸ ವಿವರಗಳು</strong>
        <small style={{ fontSize: '5.5pt' }}>LAND &amp; ADDRESS</small>
      </div>
      <div style={{ height: '37mm', display: 'flex', padding: '3mm', gap: '3mm', alignItems: 'center' }}>
        <div style={{ flex: 1, fontSize: '6.6pt', lineHeight: 1.6, minWidth: 0 }}>
          <b style={{ fontSize: '8pt' }}>ವಿಳಾಸ:</b>
          <div>{show(card.address)}</div>
          <br />
          <b style={{ fontSize: '8pt' }}>ಸರ್ವೆ ನಂ. / ವಿಸ್ತೀರ್ಣ:</b>
          <div>{show(card.survey)}</div>
          <small style={{ color: '#5f6b5f' }}>ಈ ಕಾರ್ಡ್ ಡಿಜಿಟಲ್ ಕರ್ನಾಟಕ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಸಿದ್ಧಪಡಿಸಿದ ಮಾದರಿ ವಿನ್ಯಾಸವಾಗಿದೆ.</small>
        </div>
        <div style={{ width: '20mm', height: '20mm', background: '#fff', padding: '1mm', flexShrink: 0 }}>
          {qr && <img src={qr} alt="QR" draggable={false} onContextMenu={(e) => e.preventDefault()} style={{ pointerEvents: 'none', width: '100%', height: '100%' }} />}
        </div>
      </div>
      <div style={footStyle}><b>Digital Karnataka</b><b>AGRI UTILITY CARD</b></div>
    </div>
  );
}
