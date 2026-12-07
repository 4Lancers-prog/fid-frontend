import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, FileText, ArrowLeft } from 'lucide-react';
import { applicationTypesApi, ApplicationType, FieldDef } from '../../services/applicationTypes.service';
import { fileToDataUrl } from '../../services/payments.service';
import { normaliseError } from '../../lib/api';
import { Card } from '../../components/common/Card';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { TextArea } from '../../components/common/TextArea';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { FullPageLoader } from '../../components/common/Spinner';

export function DynamicApplicationPage() {
  const { id = '' } = useParams();
  const [type, setType] = useState<ApplicationType | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [fieldFiles, setFieldFiles] = useState<Record<string, { fileName: string; data: string }>>({});
  const [reqDocs, setReqDocs] = useState<Record<string, { fileName: string; data: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    applicationTypesApi.get(id).then(setType).catch((e) => setLoadError(normaliseError(e).message));
  }, [id]);

  const chargeRupees = useMemo(() => (type ? type.chargePaise / 100 : 0), [type]);

  const setVal = (key: string, v: unknown) => setValues((p) => ({ ...p, [key]: v }));

  const onFieldFile = async (f: FieldDef, file?: File) => {
    if (!file) return;
    const data = await fileToDataUrl(file);
    setFieldFiles((p) => ({ ...p, [f.key]: { fileName: file.name, data } }));
    setVal(f.key, file.name);
  };

  const onReqDoc = async (label: string, file?: File) => {
    if (!file) return;
    const data = await fileToDataUrl(file);
    setReqDocs((p) => ({ ...p, [label]: { fileName: file.name, data } }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type) return;
    setError(null);
    setSaving(true);
    try {
      const documents = [
        ...Object.entries(fieldFiles).map(([fieldKey, d]) => ({ fieldKey, fileName: d.fileName, data: d.data })),
        ...Object.entries(reqDocs).map(([label, d]) => ({ label, fileName: d.fileName, data: d.data })),
      ];
      await applicationTypesApi.submit(type.id, { values, documents });
      setDone(true);
    } catch (err) {
      setError(normaliseError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (loadError) return <div className="p-6"><Alert tone="error">{loadError}</Alert></div>;
  if (!type) return <FullPageLoader label="Loading application…" />;

  if (done) {
    return (
      <div className="mx-auto max-w-lg p-6">
        <Card>
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <h2 className="text-lg font-bold text-slate-800">{type.name} submitted</h2>
            <p className="text-sm text-slate-600">
              Your application has been submitted and is awaiting review.
              {chargeRupees > 0 && ` ₹${chargeRupees} was deducted from your wallet.`}
            </p>
            <Link to="/dashboard"><Button>Back to dashboard</Button></Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-6">
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>
      <Card>
        <h1 className="text-lg font-bold text-slate-800">{type.name}</h1>
        {type.description && <p className="mt-1 text-sm text-slate-500">{type.description}</p>}
        {chargeRupees > 0 && (
          <p className="mt-2 text-sm font-medium text-amber-700">Fee: ₹{chargeRupees} (deducted from your wallet on submit)</p>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}

          {type.fields.map((f) => (
            <FormField key={f.key} label={f.label} htmlFor={`f-${f.key}`} required={f.required}>
              {f.type === 'textarea' ? (
                <TextArea id={`f-${f.key}`} placeholder={f.placeholder} onChange={(e) => setVal(f.key, e.target.value)} />
              ) : f.type === 'select' ? (
                <Select id={`f-${f.key}`} defaultValue="" onChange={(e) => setVal(f.key, e.target.value)}>
                  <option value="" disabled>Select…</option>
                  {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                </Select>
              ) : f.type === 'boolean' ? (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" className="h-4 w-4" onChange={(e) => setVal(f.key, e.target.checked)} /> Yes
                </label>
              ) : f.type === 'file' ? (
                <input id={`f-${f.key}`} type="file" onChange={(e) => onFieldFile(f, e.target.files?.[0])} className="block w-full text-sm" />
              ) : (
                <Input id={`f-${f.key}`} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} placeholder={f.placeholder} onChange={(e) => setVal(f.key, e.target.value)} />
              )}
            </FormField>
          ))}

          {type.requiredDocuments.length > 0 && (
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4" /> Required documents</p>
              <div className="space-y-3">
                {type.requiredDocuments.map((label) => (
                  <FormField key={label} label={label} htmlFor={`d-${label}`} required>
                    <input id={`d-${label}`} type="file" onChange={(e) => onReqDoc(label, e.target.files?.[0])} className="block w-full text-sm" />
                  </FormField>
                ))}
              </div>
            </div>
          )}

          <Button type="submit" className="w-full" loading={saving}>
            {chargeRupees > 0 ? `Submit & pay ₹${chargeRupees}` : 'Submit application'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
