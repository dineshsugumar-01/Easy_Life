// ─── API CLIENT SERVICE LAYER FOR ABHA MOCK BACKEND ─────────────────────────

// Types matching definitions in App.tsx
export interface Patient {
  id: string;
  abhaAddress: string;
  name: string;
  dob: string;
  gender: string;
  bloodType: string;
  mobile: string;
  allergies: string;
  conditions: string;
  insurance: string[];
}
export interface Medication {
  id: number;
  medicine: string;
  dosage: string;
  frequency: string;
  doctor: string;
  startDate: string;
  notes: string;
  status: 'active' | 'completed';
  patientId?: string;
}

export interface HealthReport {
  id: number;
  type: 'Lab' | 'Doctor' | 'Prescription';
  title: string;
  from: string;
  date: string;
  content: string;
  details?: string;
  patientId: string;
  status?: string;
}

export interface Appointment {
  id: number;
  patientId: string;
  patientName: string;
  facilityId: string;
  facilityName: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  date: string;
  time: string;
  reason: string;
  status: 'confirmed' | 'completed' | 'cancelled';
  bookedAt: string;
  certificateRequestId: number;
}

export interface CertificateRequest {
  id: number;
  appointmentId: number;
  patientId: string;
  patientName: string;
  facilityId: string;
  facilityName: string;
  doctorId: string;
  doctorName: string;
  purpose: string;
  dataRequested: string[];
  requestedAt: string;
  expiresAt: string;
  status: 'pending' | 'approved' | 'denied';
  approvedAt?: string;
  signatureHash?: string;
}

// ─── ENDPOINTS ──────────────────────────────────────────────────────────────

// Mobile / ABHA ID Enrollment OTP: POST /v3/enrollment/request/otp
// Accepts a 10-digit mobile number OR an ABHA ID (e.g. name@abdm)
export async function generateEnrollmentOtp(loginId: string): Promise<string> {
  const res = await fetch('/api/v3/enrollment/request/otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginId, scope: ['abha-enrol'] })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Failed to generate OTP.');
  return data.txnId;
}

// Helper to map ABDM backend profile to frontend Patient interface
function mapProfile(raw: any): Patient {
  return {
    id: raw.healthIdNumber || '',
    abhaAddress: raw.abhaAddress || '',
    name: raw.name || '',
    dob: raw.dateOfBirth || '01/01/1990',
    gender: raw.gender || '',
    bloodType: raw.bloodGroup || '',
    mobile: raw.mobile || '',
    allergies: raw.allergies || 'None',
    conditions: raw.conditions || 'None',
    insurance: raw.insurance || []
  };
}

// Enrol ABHA: POST /v3/enrollment/enrol/byAadhaar
export async function enrolByAadhaar(txnId: string, otpValue: string): Promise<{ token: string; profile: Patient }> {
  const res = await fetch('/api/v3/enrollment/enrol/byAadhaar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      authData: { txnId, otpValue },
      consent: { code: 'abha-enrollment', version: '1.4' }
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Failed to complete ABHA enrollment.');
  data.profile = mapProfile(data.profile);
  return data;
}

// Profile Login OTP: POST /v3/profile/login/request/otp
export async function generateLoginOtp(loginId: string): Promise<string> {
  const res = await fetch('/api/v3/profile/login/request/otp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginId, loginMethod: 'AADHAAR_OTP' })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Failed to request login OTP.');
  return data.txnId;
}

// Verify Login OTP: POST /v3/profile/login/verify
export async function verifyLoginOtp(txnId: string, otpValue: string): Promise<{ token: string; profile: Patient }> {
  const res = await fetch('/api/v3/profile/login/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ txnId, otpValue })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Failed to verify login OTP.');
  data.profile = mapProfile(data.profile);
  return data;
}

// ─── CONSENT GATEWAY ────────────────────────────────────────────────────────

// Retrieve all consent / certificate requests: GET /v0.5/consent-requests/status
export async function getConsentRequests(params?: { patientId?: string; doctorId?: string }): Promise<CertificateRequest[]> {
  const url = new URL('/api/v0.5/consent-requests/status', window.location.origin);
  if (params?.patientId) url.searchParams.append('patientId', params.patientId);
  if (params?.doctorId) url.searchParams.append('doctorId', params.doctorId);

  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok) throw new Error('Failed to retrieve consent requests.');
  return data;
}

// Approve Consent Request: POST /v0.5/consent-requests/:id/approve
export async function approveConsentRequest(id: number, pin: string): Promise<{ status: string; signatureHash: string }> {
  const res = await fetch(`/api/v0.5/consent-requests/${id}/approve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Failed to authorize consent.');
  return data;
}

// Deny Consent Request: POST /v0.5/consent-requests/:id/deny
export async function denyConsentRequest(id: number): Promise<{ status: string }> {
  const res = await fetch(`/api/v0.5/consent-requests/${id}/deny`, {
    method: 'POST'
  });
  const data = await res.json();
  if (!res.ok) throw new Error('Failed to deny consent.');
  return data;
}

// ─── PATIENT VAULT DATA STORE ────────────────────────────────────────────────

export async function fetchMedications(patientId?: string): Promise<Medication[]> {
  const url = patientId ? `/api/patient/medications?patientId=${encodeURIComponent(patientId)}` : '/api/patient/medications';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load medications.');
  return res.json();
}

export async function createMedication(medication: Omit<Medication, 'id' | 'startDate' | 'status'>): Promise<Medication> {
  const res = await fetch('/api/patient/medications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(medication)
  });
  if (!res.ok) throw new Error('Failed to save medication.');
  return res.json();
}

export async function fetchHealthReports(patientId?: string): Promise<HealthReport[]> {
  const url = patientId ? `/api/patient/reports?patientId=${encodeURIComponent(patientId)}` : '/api/patient/reports';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load health reports.');
  return res.json();
}

export async function createHealthReport(report: Omit<HealthReport, 'id' | 'date'>): Promise<HealthReport> {
  const res = await fetch('/api/patient/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report)
  });
  if (!res.ok) throw new Error('Failed to create health report.');
  return res.json();
}

export async function fetchAppointments(patientId?: string): Promise<Appointment[]> {
  const url = patientId ? `/api/patient/appointments?patientId=${encodeURIComponent(patientId)}` : '/api/patient/appointments';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load appointments.');
  return res.json();
}

export async function makeAppointment(appointment: Omit<Appointment, 'id' | 'status' | 'bookedAt' | 'certificateRequestId'>): Promise<{ appt: Appointment; cert: CertificateRequest }> {
  const res = await fetch('/api/patient/appointments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(appointment)
  });
  if (!res.ok) throw new Error('Failed to confirm appointment.');
  return res.json();
}

// ─── PRESCRIPTION SCANNER / DRUG INTERACTION CHECKER ────────────────────────

export interface DrugInteraction {
  drug_a: string;
  drug_b: string;
  severity: 'Major' | 'Moderate' | 'Minor' | 'Unknown';
  description: string;
  management: string;
  source: 'DDInter' | 'OpenFDA';
}

export interface PrescriptionAnalysisResult {
  rawText: string;
  drugs: string[];
  genericNames: Record<string, string>;
  interactions: DrugInteraction[];
  explanation: string;
}

/**
 * Analyze a prescription image (or run demo mode).
 * @param image     base64 data URI (optional in demo mode)
 * @param demoMode  if true, backend uses a built-in demo prescription
 */
export async function analyzePrescription(
  image?: string,
  demoMode = false
): Promise<PrescriptionAnalysisResult> {
  const res = await fetch('/api/prescription/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image, demoMode })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to analyze prescription.');
  return data as PrescriptionAnalysisResult;
}

// ─── PATIENTS LIST ──────────────────────────────────────────────────────

export async function fetchPatients(): Promise<Patient[]> {
  const res = await fetch('/api/patients');
  if (!res.ok) throw new Error('Failed to load patients.');
  return res.json();
}

// ─── AI PATIENT SUMMARY ─────────────────────────────────────────────────

export interface PatientSummaryResult {
  summary: string;
  month: string;
  year: number;
  patientName: string;
}

export async function fetchPatientSummary(
  patientId: string,
  month: number,
  year: number,
  doctorName?: string
): Promise<PatientSummaryResult> {
  const res = await fetch('/api/doctor/patient-summary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patientId, month, year, doctorName })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to generate patient summary.');
  return data as PatientSummaryResult;
}

// ─── SECURITY ALERTS ───────────────────────────────────────────────────

export interface SecurityAlert {
  id: number;
  patientId: string;
  message: string;
  timestamp: string;
  channel: string;
}

export async function fetchSecurityAlerts(patientId?: string): Promise<SecurityAlert[]> {
  const url = patientId ? `/api/patient/security-alerts?patientId=${encodeURIComponent(patientId)}` : '/api/patient/security-alerts';
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load security alerts.');
  return res.json();
}

export async function logCertificateViewAlert(patientId: string, doctorName: string): Promise<void> {
  await fetch('/api/patient/log-view-alert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patientId, doctorName })
  });
}

