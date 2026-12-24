export type DepartmentDivision =
  | 'Emergency & Critical Care'
  | 'Inpatient Medical'
  | 'Surgical & Perioperative'
  | 'Maternal & Pediatric'
  | 'Diagnostics & Support'
  | 'Outpatient & Allied Health';

export interface HospitalDepartment {
  id: string;
  name: string;
  shortName: string;
  division: DepartmentDivision;
  floor: string;
  extension: string;
  defaultZone: 'ward_a' | 'ward_b' | 'nurse_hub' | 'lab' | 'pharmacy' | 'imaging' | 'outpatient' | 'porter_bay';
  electronicOnlyDefault: boolean;
}

export const HOSPITAL_DEPARTMENTS: HospitalDepartment[] = [
  // Emergency & Critical Care (5)
  { id: 'emergency_trauma', name: 'Emergency & Trauma', shortName: 'Emergency', division: 'Emergency & Critical Care', floor: 'L1', extension: '1001', defaultZone: 'nurse_hub', electronicOnlyDefault: false },
  { id: 'adult_icu', name: 'Adult Intensive Care Unit (ICU)', shortName: 'Adult ICU', division: 'Emergency & Critical Care', floor: 'L3', extension: '3100', defaultZone: 'ward_a', electronicOnlyDefault: true },
  { id: 'pediatric_icu', name: 'Pediatric ICU (PICU)', shortName: 'PICU', division: 'Emergency & Critical Care', floor: 'L3', extension: '3120', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'neonatal_icu', name: 'Neonatal ICU (NICU)', shortName: 'NICU', division: 'Emergency & Critical Care', floor: 'L3', extension: '3140', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'hdu', name: 'High Dependency Unit (HDU)', shortName: 'HDU', division: 'Emergency & Critical Care', floor: 'L2', extension: '2150', defaultZone: 'ward_a', electronicOnlyDefault: true },

  // Inpatient Medical (7)
  { id: 'internal_medicine', name: 'Internal Medicine', shortName: 'Internal Med', division: 'Inpatient Medical', floor: 'L2', extension: '2200', defaultZone: 'ward_a', electronicOnlyDefault: true },
  { id: 'cardiology', name: 'Cardiology & Heart Center', shortName: 'Cardiology', division: 'Inpatient Medical', floor: 'L2', extension: '2210', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'pulmonology', name: 'Pulmonology & Respiratory', shortName: 'Pulmonology', division: 'Inpatient Medical', floor: 'L2', extension: '2220', defaultZone: 'ward_a', electronicOnlyDefault: true },
  { id: 'neurology', name: 'Neurology & Stroke Unit', shortName: 'Neurology', division: 'Inpatient Medical', floor: 'L4', extension: '4230', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'nephrology_dialysis', name: 'Nephrology & Dialysis', shortName: 'Nephrology', division: 'Inpatient Medical', floor: 'L2', extension: '2240', defaultZone: 'ward_a', electronicOnlyDefault: false },
  { id: 'gastroenterology', name: 'Gastroenterology', shortName: 'Gastro', division: 'Inpatient Medical', floor: 'L4', extension: '4250', defaultZone: 'ward_a', electronicOnlyDefault: true },
  { id: 'oncology_hematology', name: 'Oncology & Hematology', shortName: 'Oncology', division: 'Inpatient Medical', floor: 'L5', extension: '5260', defaultZone: 'ward_b', electronicOnlyDefault: true },

  // Surgical & Perioperative (6)
  { id: 'general_surgery', name: 'General Surgery', shortName: 'Gen Surgery', division: 'Surgical & Perioperative', floor: 'L3', extension: '3300', defaultZone: 'ward_a', electronicOnlyDefault: false },
  { id: 'orthopedics', name: 'Orthopedics & Joint Care', shortName: 'Orthopedics', division: 'Surgical & Perioperative', floor: 'L3', extension: '3310', defaultZone: 'ward_b', electronicOnlyDefault: false },
  { id: 'neurosurgery', name: 'Neurosurgery', shortName: 'Neurosurgery', division: 'Surgical & Perioperative', floor: 'L4', extension: '4320', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'cardiothoracic_surgery', name: 'Cardiothoracic Surgery', shortName: 'Cardiothoracic', division: 'Surgical & Perioperative', floor: 'L4', extension: '4330', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'operating_theatres', name: 'Operating Theatres', shortName: 'Theatres', division: 'Surgical & Perioperative', floor: 'L3', extension: '3340', defaultZone: 'nurse_hub', electronicOnlyDefault: false },
  { id: 'anesthesiology', name: 'Anesthesiology & Pain Care', shortName: 'Anesthesia', division: 'Surgical & Perioperative', floor: 'L3', extension: '3350', defaultZone: 'nurse_hub', electronicOnlyDefault: true },

  // Maternal & Pediatric (4)
  { id: 'obstetrics_gynecology', name: 'Obstetrics & Gynecology', shortName: 'OB/GYN', division: 'Maternal & Pediatric', floor: 'L2', extension: '2400', defaultZone: 'ward_b', electronicOnlyDefault: true },
  { id: 'maternity_labor', name: 'Maternity & Labor Ward', shortName: 'Maternity', division: 'Maternal & Pediatric', floor: 'L2', extension: '2410', defaultZone: 'ward_b', electronicOnlyDefault: false },
  { id: 'pediatrics', name: 'Pediatrics Ward', shortName: 'Pediatrics', division: 'Maternal & Pediatric', floor: 'L2', extension: '2420', defaultZone: 'ward_a', electronicOnlyDefault: true },
  { id: 'fertility_reproductive', name: 'Fertility & Reproductive Health', shortName: 'Fertility', division: 'Maternal & Pediatric', floor: 'L4', extension: '4430', defaultZone: 'outpatient', electronicOnlyDefault: true },

  // Diagnostics & Support (7)
  { id: 'pathology_lab', name: 'Pathology & Clinical Laboratory', shortName: 'Lab', division: 'Diagnostics & Support', floor: 'L2', extension: '2500', defaultZone: 'lab', electronicOnlyDefault: true },
  { id: 'diagnostic_radiology', name: 'Diagnostic Radiology (X-Ray)', shortName: 'Radiology', division: 'Diagnostics & Support', floor: 'L2', extension: '2510', defaultZone: 'imaging', electronicOnlyDefault: true },
  { id: 'mri_ct_imaging', name: 'MRI & CT Imaging Suite', shortName: 'MRI / CT', division: 'Diagnostics & Support', floor: 'L1', extension: '1520', defaultZone: 'imaging', electronicOnlyDefault: true },
  { id: 'ultrasound_echo', name: 'Ultrasound & Echocardiography', shortName: 'Ultrasound', division: 'Diagnostics & Support', floor: 'L2', extension: '2530', defaultZone: 'imaging', electronicOnlyDefault: true },
  { id: 'central_pharmacy', name: 'Central Pharmacy & Dispensary', shortName: 'Pharmacy', division: 'Diagnostics & Support', floor: 'L2', extension: '2540', defaultZone: 'pharmacy', electronicOnlyDefault: true },
  { id: 'blood_bank', name: 'Blood Bank & Transfusion', shortName: 'Blood Bank', division: 'Diagnostics & Support', floor: 'L1', extension: '1550', defaultZone: 'lab', electronicOnlyDefault: true },
  { id: 'nuclear_medicine', name: 'Nuclear Medicine', shortName: 'Nuclear Med', division: 'Diagnostics & Support', floor: 'L1', extension: '1560', defaultZone: 'imaging', electronicOnlyDefault: true },

  // Outpatient & Allied Health (7)
  { id: 'general_outpatient', name: 'General Outpatient (OPD)', shortName: 'Outpatient', division: 'Outpatient & Allied Health', floor: 'L1', extension: '1600', defaultZone: 'outpatient', electronicOnlyDefault: true },
  { id: 'ent', name: 'ENT (Otolaryngology)', shortName: 'ENT', division: 'Outpatient & Allied Health', floor: 'L1', extension: '1610', defaultZone: 'outpatient', electronicOnlyDefault: true },
  { id: 'ophthalmology', name: 'Ophthalmology & Eye Clinic', shortName: 'Eye Clinic', division: 'Outpatient & Allied Health', floor: 'L1', extension: '1620', defaultZone: 'outpatient', electronicOnlyDefault: true },
  { id: 'dental_oral', name: 'Dental & Oral Surgery', shortName: 'Dental', division: 'Outpatient & Allied Health', floor: 'L1', extension: '1630', defaultZone: 'outpatient', electronicOnlyDefault: true },
  { id: 'dermatology', name: 'Dermatology Clinic', shortName: 'Dermatology', division: 'Outpatient & Allied Health', floor: 'L1', extension: '1640', defaultZone: 'outpatient', electronicOnlyDefault: true },
  { id: 'physiotherapy', name: 'Physiotherapy & Rehabilitation', shortName: 'Physiotherapy', division: 'Outpatient & Allied Health', floor: 'L1', extension: '1650', defaultZone: 'outpatient', electronicOnlyDefault: false },
  { id: 'mental_health', name: 'Mental Health & Psychiatry', shortName: 'Psychiatry', division: 'Outpatient & Allied Health', floor: 'L5', extension: '5660', defaultZone: 'outpatient', electronicOnlyDefault: true },
];

export const DEPARTMENT_DIVISIONS: DepartmentDivision[] = [
  'Emergency & Critical Care',
  'Inpatient Medical',
  'Surgical & Perioperative',
  'Maternal & Pediatric',
  'Diagnostics & Support',
  'Outpatient & Allied Health',
];

export function getDepartmentById(id?: string): HospitalDepartment {
  const found = HOSPITAL_DEPARTMENTS.find((d) => d.id === id);
  if (found) return found;
  // Backwards compatibility with short legacy keys
  if (id === 'ward_a') return HOSPITAL_DEPARTMENTS.find((d) => d.id === 'internal_medicine')!;
  if (id === 'ward_b') return HOSPITAL_DEPARTMENTS.find((d) => d.id === 'cardiology')!;
  if (id === 'lab') return HOSPITAL_DEPARTMENTS.find((d) => d.id === 'pathology_lab')!;
  if (id === 'pharmacy') return HOSPITAL_DEPARTMENTS.find((d) => d.id === 'central_pharmacy')!;
  if (id === 'imaging') return HOSPITAL_DEPARTMENTS.find((d) => d.id === 'diagnostic_radiology')!;
  if (id === 'outpatient') return HOSPITAL_DEPARTMENTS.find((d) => d.id === 'general_outpatient')!;
  return {
    id: id || 'internal_medicine',
    name: 'Internal Medicine',
    shortName: 'Internal Med',
    division: 'Inpatient Medical',
    floor: 'L2',
    extension: '2200',
    defaultZone: 'ward_a',
    electronicOnlyDefault: true,
  };
}
