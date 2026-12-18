import { ApplicationModule, FieldConfig, ColumnConfig } from '../../components/applications/ApplicationModule';
import { makeModuleApi } from '../../services/applications.service';
import { trailerSchema } from '../../schemas';
import { useT } from '../../i18n';

export const trailerApi = makeModuleApi('/trailer-applications');

// Usha Tailoring Certificate. Field keys are kept (trailer*) so no backend change
// is needed; only the labels shown to the user are tailoring-appropriate.
// Labels are bilingual (ಕನ್ನಡ / English).
export const trailerFields: FieldConfig[] = [
  { name: 'applicantName', label: 'ಅರ್ಜಿದಾರರ ಹೆಸರು / Applicant Name', type: 'text', required: true },
  { name: 'mobile', label: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ / Mobile Number', type: 'tel', required: true },
  { name: 'email', label: 'ಇಮೇಲ್ / Email', type: 'email', placeholder: 'name@example.com' },
  { name: 'certificateType', label: 'ಪ್ರಮಾಣಪತ್ರ ಪ್ರಕಾರ / Certificate Type', type: 'select', required: true, options: [
    { value: 'new_registration', label: 'ಹೊಸ ನೋಂದಣಿ / New Enrollment' },
    { value: 'rc', label: 'ಕೋರ್ಸ್ ಪೂರ್ಣಗೊಳಿಕೆ / Course Completion' },
    { value: 'renewal', label: 'ನವೀಕರಣ / Renewal' },
    { value: 'duplicate', label: 'ನಕಲು / Duplicate' },
    { value: 'other', label: 'ಇತರೆ / Other' },
  ] },
  { name: 'trailerType', label: 'ಕೋರ್ಸ್ / ವೃತ್ತಿ / Course / Trade', type: 'text', placeholder: 'ಉದಾ: ಟೈಲರಿಂಗ್, ಕಸೂತಿ / e.g. Tailoring, Embroidery' },
  { name: 'trailerRegistrationNumber', label: 'ನೋಂದಣಿ ಸಂಖ್ಯೆ / Enrollment / Registration No.', type: 'text' },
  { name: 'chassisNumber', label: 'ತರಬೇತಿ ಕೇಂದ್ರ / Training Centre', type: 'text' },
  { name: 'address', label: 'ವಿಳಾಸ / Address', type: 'textarea' },
  { name: 'additionalDetails', label: 'ಹೆಚ್ಚುವರಿ ವಿವರಗಳು / Additional Details', type: 'textarea' },
];

export const trailerColumns: ColumnConfig[] = [
  { key: 'applicantName', label: 'ಅರ್ಜಿದಾರ / Applicant' },
  { key: 'certificateType', label: 'ಪ್ರಮಾಣಪತ್ರ / Certificate', render: (r) => <span className="capitalize">{String(r.certificateType).replace('_', ' ')}</span> },
  { key: 'trailerType', label: 'ಕೋರ್ಸ್ / Course' },
  { key: 'trailerRegistrationNumber', label: 'ನೋಂದಣಿ ಸಂ. / Enrollment No.' },
  { key: 'mobile', label: 'ಮೊಬೈಲ್ / Mobile' },
];

export function TrailerPage() {
  const t = useT();
  return (
    <ApplicationModule
      serviceType="trailer"
      title={t('page.trailer.t')}
      description="ಉಷಾ ಟೈಲರಿಂಗ್ ಪ್ರಮಾಣಪತ್ರ ಅರ್ಜಿಗಳನ್ನು ರಚಿಸಿ ಮತ್ತು ನಿರ್ವಹಿಸಿ. / Create and manage Usha tailoring certificate applications."
      api={trailerApi}
      schema={trailerSchema}
      fields={trailerFields}
      columns={trailerColumns}
      createRoles={['admin', 'operator']}
      createLabel="ಹೊಸ ಅರ್ಜಿ / New Application"
      requiredUploads={[
        { category: 'Aadhaar', label: 'ಆಧಾರ್ / Aadhaar card' },
        { category: 'Photo', label: 'ಭಾವಚಿತ್ರ / Passport photo' },
      ]}
      combinedUpload={{ category: 'Aadhaar + Photo', label: 'ಆಧಾರ್ + ಭಾವಚಿತ್ರ / Aadhaar + Photo (one file)' }}
    />
  );
}
