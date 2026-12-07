import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { useT } from '../../i18n';
import { RefreshCw, Upload, ShieldAlert, Download, Wheat, Users, Home, Landmark, MapPin, Smartphone, Map as MapIcon } from 'lucide-react';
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

const defaultCard: CardState = {
  name: 'ಸಿದ್ದಮಪ್ಪ ಹಾಲಿಕಟ್ಟಿ',
  fatherName: 'ಕಲ್ಲಪ್ಪ',
  gender: 'ಪುರುಷ / Male',
  dob: '1963-01-01',
  fid: 'FID0903000034025',
  mobile: '9731539471',
  village: 'ಸುಳ್ಳ',
  taluk: 'ಹುಬ್ಬಳ್ಳಿ',
  district: 'ಧಾರವಾಡ',
  address: 'ಸುಳ್ಳ',
};

const blankCard: CardState = { name: '', fatherName: '', gender: '', dob: '', fid: '', mobile: '', village: '', taluk: '', district: '', address: '', photo: undefined };

export function FidCardMakerPage() {
  const t = useT();
  const [card, setCard] = useState<CardState>(defaultCard);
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
      await new Promise((r) => setTimeout(r, 350)); // let the un-blur render

      const container = document.getElementById('fid-print-container');
      const cards = container ? Array.from(container.querySelectorAll<HTMLElement>('.fid-card-print')) : [];
      if (cards.length < 2) throw new Error('Card preview not ready. Please try again.');

      const scale = 3;
      const [frontCanvas, backCanvas] = await Promise.all([
        html2canvas(cards[0], { scale, backgroundColor: '#ffffff', useCORS: true }),
        html2canvas(cards[1], { scale, backgroundColor: '#ffffff', useCORS: true }),
      ]);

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
          Fill in the card details, then download the 4×6 card. Nothing is saved — the data is cleared after download. Each download charges your wallet.
        </p>
      </div>

      <div className="mb-4">
        <Alert tone="warning">
          <strong>Please note:</strong> this is a private information card, not an official government-issued identity card.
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
            <FormField label="ರೈತರ ಹೆಸರು / Farmer Name" htmlFor="c-name"><Input id="c-name" value={card.name} onChange={set('name')} /></FormField>
            <FormField label="FID ಸಂಖ್ಯೆ / FID Number" htmlFor="c-fid"><Input id="c-fid" value={card.fid} onChange={set('fid')} /></FormField>
            <FormField label="ಲಿಂಗ / Gender" htmlFor="c-gender"><Input id="c-gender" value={card.gender} onChange={set('gender')} placeholder="ಪುರುಷ / Male" /></FormField>
            <FormField label="ಜನ್ಮ ದಿನಾಂಕ / Date of Birth" htmlFor="c-dob"><Input id="c-dob" value={card.dob} onChange={set('dob')} placeholder="YYYY-MM-DD" /></FormField>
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
            <Button variant="ghost" onClick={() => setCard({ ...defaultCard })}><RefreshCw className="h-4 w-4" /> Reset preview</Button>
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
            <div className="flex flex-col items-center gap-1">
              <span className="side-label text-xs font-bold text-slate-500">ಮುಂಭಾಗ / FRONT</span>
              <FidFront card={card} />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="side-label text-xs font-bold text-slate-500">ಹಿಂಭಾಗ / BACK</span>
              <FidBack card={card} />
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
  width: '85.6mm', height: '53.98mm', borderRadius: '3mm', overflow: 'hidden', position: 'relative',
  flexShrink: 0, border: '0.5mm solid #3a9b4a', boxShadow: '0 5px 18px #0f513222',
  background: '#ffffff', color: '#12321a', display: 'flex', flexDirection: 'column',
};


function CardHeader({ title }: { title: string }) {
  return (
    <div style={{ position: 'relative', height: '10.5mm', overflow: 'hidden', flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg,#14532d 0%,#1a6b33 48%,#2bb24a 100%)' }} />
      <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: '55%', background: 'radial-gradient(120% 160% at 100% 0%, rgba(90,210,110,.55), rgba(90,210,110,0) 60%)' }} />
      <div style={{ position: 'absolute', inset: 0, padding: '1mm 3mm', display: 'flex', flexDirection: 'column', justifyContent: 'center', zIndex: 2 }}>
        <div style={{ color: '#fff', fontWeight: 800, fontSize: '9.5pt', lineHeight: 1 }}>{title}</div>
        <div style={{ color: '#eafff0', fontSize: '4.6pt', letterSpacing: '0.3px', marginTop: '0.6mm', fontWeight: 600 }}>FARMER ID CARD</div>
      </div>
      <Wheat style={{ position: 'absolute', top: '1.5mm', right: '2.5mm', width: '6.5mm', height: '6.5mm', color: '#f2c200', zIndex: 2 }} strokeWidth={1.8} />
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '0.9mm', background: 'linear-gradient(90deg,#f2c200,#f8d53b)' }} />
    </div>
  );
}

function SideLabel({ text }: { text: string }) {
  return <span style={{ display: 'inline-block', border: '0.4mm solid #3a9b4a', color: '#15692f', fontWeight: 700, fontSize: '5pt', borderRadius: '999px', padding: '0.5mm 2.2mm', background: '#fff' }}>{text}</span>;
}

function Field({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div style={{ marginBottom: '0.9mm', minWidth: 0 }}>
      <div style={{ fontSize: '4.3pt', color: '#1a7a33', fontWeight: 700, marginBottom: '0.2mm' }}>{label}</div>
      <div style={{ background: '#e9f7ea', borderRadius: '1mm', padding: '0.6mm 1.4mm', fontSize: small ? '6pt' : '7.2pt', fontWeight: 800, color: '#12321a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{show(value)}</div>
    </div>
  );
}

function Chip({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div style={{ display: 'flex', gap: '1.5mm', alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
      <div style={{ width: '5mm', height: '5mm', borderRadius: '1.2mm', background: '#e9f7ea', display: 'grid', placeItems: 'center', flexShrink: 0, color: '#1a7a33' }}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '4.2pt', color: '#1a7a33', fontWeight: 700, lineHeight: 1.1 }}>{label}</div>
        <div style={{ fontSize: '6.4pt', fontWeight: 800, color: '#12321a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{show(value)}</div>
      </div>
    </div>
  );
}

// A fixed-height bottom band: the farm scene fills it, with the footer caption over it.
function SceneBand({ label, tractor }: { label: string; tractor?: boolean }) {
  return (
    <div style={{ position: 'relative', height: '8.5mm', flexShrink: 0, overflow: 'hidden' }}>
      <FarmScene tractor={tractor} />
      <div style={{ position: 'absolute', bottom: '0.8mm', left: '3mm', fontSize: '4.3pt', color: '#15692f', fontWeight: 700, zIndex: 2 }}>{label}</div>
    </div>
  );
}

function FarmScene({ tractor }: { tractor?: boolean }) {
  return (
    <svg viewBox="0 0 540 62" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0 }}>
      <rect width="540" height="62" fill="#eefbf1" />
      <path d="M0,20 Q270,4 540,20 L540,62 L0,62Z" fill="#cdeccf" />
      <path d="M0,34 Q270,20 540,34 L540,62 L0,62Z" fill="#a6dcad" />
      <g stroke="#7ec98a" strokeWidth="1.2">
        <path d="M270,30 L120,62" /><path d="M270,30 L200,62" /><path d="M270,30 L340,62" /><path d="M270,30 L420,62" /><path d="M270,30 L60,62" /><path d="M270,30 L480,62" />
      </g>
      <g transform="translate(455,26)"><rect x="0" y="8" width="22" height="16" fill="#f4f1e8" /><path d="M-3,8 11,-2 25,8Z" fill="#cf6a3a" /><rect x="7" y="14" width="7" height="10" fill="#9c6b3a" /></g>
      <g transform="translate(500,18)"><rect x="4" y="12" width="3" height="10" fill="#8a5a33" /><circle cx="5.5" cy="9" r="8" fill="#4fae5c" /></g>
      {tractor && <g transform="translate(300,30)"><rect x="6" y="2" width="16" height="8" rx="1.5" fill="#2e8b40" /><rect x="2" y="6" width="8" height="6" fill="#2e8b40" /><circle cx="7" cy="16" r="6" fill="#333" /><circle cx="7" cy="16" r="2.5" fill="#888" /><circle cx="21" cy="17" r="4" fill="#333" /><circle cx="21" cy="17" r="1.6" fill="#888" /></g>}
    </svg>
  );
}

function FidFront({ card }: { card: CardState }) {
  return (
    <div className="fid-card-print" style={cardBase}>
      <CardHeader title="ರೈತರ ಗುರುತಿನ ಚೀಟಿ" />
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', padding: '1mm 3mm 0.5mm', position: 'relative', zIndex: 2 }}>
        <SideLabel text="FRONT SIDE / ಮುಂಭಾಗ" />
        <div style={{ display: 'flex', gap: '2.5mm', marginTop: '1mm' }}>
          {card.photo ? (
            <img src={card.photo} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} style={{ pointerEvents: 'none', width: '19mm', height: '23mm', objectFit: 'cover', border: '0.4mm solid #3a9b4a', borderRadius: '1.5mm', flexShrink: 0 }} />
          ) : (
            <div style={{ width: '19mm', height: '23mm', border: '0.4mm solid #3a9b4a', borderRadius: '1.5mm', background: 'linear-gradient(#f0a848,#e08a2a)', display: 'grid', placeItems: 'center', fontSize: '5pt', color: '#fff', flexShrink: 0 }}>PHOTO</div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <Field label="ರೈತರ ಹೆಸರು / FARMER NAME" value={card.name} />
            <Field label="FID ಸಂಖ್ಯೆ / FID NUMBER" value={card.fid} small />
            <div style={{ display: 'flex', gap: '2mm' }}>
              <div style={{ flex: 1, minWidth: 0 }}><Field label="ಲಿಂಗ / GENDER" value={card.gender} small /></div>
              <div style={{ flex: 1, minWidth: 0 }}><Field label="ಜನ್ಮ ದಿನಾಂಕ / DATE OF BIRTH" value={card.dob} small /></div>
            </div>
          </div>
        </div>
      </div>
      <SceneBand label="ಡಿಜಿಟಲ್ ಕರ್ನಾಟಕ · DIGITAL KARNATAKA" tractor />
    </div>
  );
}

function FidBack({ card }: { card: CardState }) {
  const ic: React.CSSProperties = { width: '3mm', height: '3mm' };
  return (
    <div className="fid-card-print" style={cardBase}>
      <CardHeader title="ರೈತರ ವಿವರಗಳು" />
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', padding: '1mm 3mm 0.5mm', position: 'relative', zIndex: 2 }}>
        <SideLabel text="BACK SIDE / ಹಿಂಭಾಗ" />
        <div style={{ marginTop: '1mm', display: 'flex', flexDirection: 'column', gap: '1.1mm' }}>
          <Chip icon={<Users style={ic} strokeWidth={2} />} label="ತಂದೆ / ಗಂಡನ ಹೆಸರು / FATHER" value={card.fatherName} />
          <div style={{ display: 'flex', gap: '2mm' }}>
            <Chip icon={<Home style={ic} strokeWidth={2} />} label="ಗ್ರಾಮ / VILLAGE" value={card.village} />
            <Chip icon={<Landmark style={ic} strokeWidth={2} />} label="ತಾಲೂಕು / TALUK" value={card.taluk} />
          </div>
          <div style={{ display: 'flex', gap: '2mm' }}>
            <Chip icon={<MapPin style={ic} strokeWidth={2} />} label="ಜಿಲ್ಲೆ / DISTRICT" value={card.district} />
            <Chip icon={<Smartphone style={ic} strokeWidth={2} />} label="ಮೊಬೈಲ್ / MOBILE" value={card.mobile} />
          </div>
          <Chip icon={<MapIcon style={ic} strokeWidth={2} />} label="ವಿಳಾಸ / ADDRESS" value={card.address} />
        </div>
      </div>
      <SceneBand label="" />
    </div>
  );
}
