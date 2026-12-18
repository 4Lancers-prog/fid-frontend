import { ApplicationModule, FieldConfig, ColumnConfig } from '../../components/applications/ApplicationModule';
import { makeModuleApi } from '../../services/applications.service';
import { useT } from '../../i18n';
import { vehicleSchema } from '../../schemas';

export const vehicleApi = makeModuleApi('/vehicle-applications');

export const vehicleFields: FieldConfig[] = [
  { name: 'ownerName', label: 'Owner Name', type: 'text', required: true },
  { name: 'mobile', label: 'Mobile Number', type: 'tel', required: true },
  { name: 'vehicleType', label: 'Vehicle Type', type: 'text', required: true, placeholder: 'Car, Tractor…' },
  { name: 'registrationNumber', label: 'Registration Number', type: 'text', required: true },
  { name: 'insuranceType', label: 'Insurance Type', type: 'select', required: true, options: [
    { value: 'third_party', label: 'Third Party' }, { value: 'comprehensive', label: 'Comprehensive' },
    { value: 'own_damage', label: 'Own Damage' }, { value: 'renewal', label: 'Renewal' },
  ] },
  { name: 'policyExpiryDate', label: 'Policy Expiry Date', type: 'date' },
  { name: 'vehicleMakeModel', label: 'Make & Model', type: 'text' },
  { name: 'manufacturingYear', label: 'Manufacturing Year', type: 'number', placeholder: 'e.g. 2020' },
];

export const vehicleColumns: ColumnConfig[] = [
  { key: 'ownerName', label: 'Owner' },
  { key: 'registrationNumber', label: 'Reg. No.' },
  { key: 'vehicleType', label: 'Type' },
  { key: 'insuranceType', label: 'Insurance', render: (r) => <span className="capitalize">{String(r.insuranceType).replace('_', ' ')}</span> },
  { key: 'mobile', label: 'Mobile' },
];

export function VehiclePage() {
  const t = useT();
  return (
    <ApplicationModule
      serviceType="vehicle"
      title={t('page.vehicle.t')}
      description="Create and track vehicle insurance leads and renewals."
      api={vehicleApi}
      schema={vehicleSchema}
      fields={vehicleFields}
      columns={vehicleColumns}
      createRoles={['admin', 'operator']}
      createLabel="New Lead"
      requiredUploads={[
        { category: 'RC', label: 'RC (vehicle)' },
        { category: 'Aadhaar', label: 'Aadhaar card' },
      ]}
      combinedUpload={{ category: 'RC + Aadhaar', label: 'RC + Aadhaar (one file)' }}
    />
  );
}
