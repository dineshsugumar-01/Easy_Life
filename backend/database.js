import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'easy_life.db');

const db = new DatabaseSync(DB_PATH);

// ═══════════════════════════════════════════════════════════════════════
// IN-MEMORY DEMO STORE
// Demo patient data is stored here — never touches SQLite.
// Restarting the server resets demo data to defaults.
// ═══════════════════════════════════════════════════════════════════════

const DEMO_PATIENT_ID = '91-5827-3819-2045';
const DEMO_ABHA = 'aarav.mehta9012@abdm';
const DEMO_MOBILE = '9876543210';

const DEMO_STORE = {
  patient: {
    id: DEMO_PATIENT_ID,
    abha_address: DEMO_ABHA,
    name: 'Aarav Mehta',
    dob: '12/10/1988',
    gender: 'Male',
    blood_type: 'O+',
    mobile: '+91 98765 43210',
    allergies: 'Penicillin, Peanuts',
    conditions: 'Type 2 Diabetes, Hypertension',
    insurance: JSON.stringify(['BlueCross PPO', 'Aetna']),
  },
  medications: [
    { id: 1, patient_id: DEMO_PATIENT_ID, medicine: 'Lisinopril 10mg', dosage: '1 tablet once daily', frequency: 'Morning after breakfast', doctor: 'Dr. Sarah Chen', start_date: '2026-01-15', notes: 'Blood pressure control', status: 'active' },
    { id: 2, patient_id: DEMO_PATIENT_ID, medicine: 'Metformin 500mg', dosage: '1 tablet twice daily', frequency: 'Morning & Night after food', doctor: 'Dr. Sarah Chen', start_date: '2026-02-01', notes: 'Diabetes management', status: 'active' },
    { id: 3, patient_id: DEMO_PATIENT_ID, medicine: 'Atorvastatin 20mg', dosage: '1 tablet at bedtime', frequency: 'Nightly', doctor: 'Dr. Sarah Chen', start_date: '2026-03-10', notes: 'Cholesterol management', status: 'active' },
    { id: 4, patient_id: DEMO_PATIENT_ID, medicine: 'Amoxicillin 500mg', dosage: '1 capsule thrice daily', frequency: 'Every 8 hours with food', doctor: 'Dr. Sarah Chen', start_date: '2026-05-01', notes: 'Respiratory infection course', status: 'completed' },
  ],
  healthReports: [
    { id: 1, patient_id: DEMO_PATIENT_ID, type: 'Lab', title: 'Complete Blood Count (CBC)', from_org: 'Quest Diagnostics', date: '2026-06-18', content: 'All values within normal reference range.', details: 'Hemoglobin: 14.2 g/dL | WBC: 7.8 x10⁹/L | Platelets: 220 x10⁹/L', status: 'Normal' },
    { id: 2, patient_id: DEMO_PATIENT_ID, type: 'Lab', title: 'Lipid Profile', from_org: 'Quest Diagnostics', date: '2026-06-12', content: 'LDL slightly elevated but improving on statin therapy.', details: 'LDL: 98 mg/dL | HDL: 52 mg/dL | Total Cholesterol: 185 mg/dL | Triglycerides: 140 mg/dL', status: 'Improved' },
    { id: 3, patient_id: DEMO_PATIENT_ID, type: 'Doctor', title: 'Cardiology Follow-up Notes', from_org: 'Dr. Sarah Chen', date: '2026-06-10', content: 'Blood pressure now controlled at 125/82 mmHg. Continue Lisinopril 10mg. Follow up in 3 months. Advised low-sodium diet and 30 min daily walk.', details: '', status: null },
  ],
  appointments: [],
  certRequests: [],
  securityAlerts: [
    { id: 1, patient_id: DEMO_PATIENT_ID, message: 'Welcome to Easy Life Security Alerts. You will receive notifications here whenever your health record is accessed.', timestamp: new Date().toLocaleString(), channel: 'System' }
  ],
  _nextMedId: 5,
  _nextReportId: 4,
  _nextApptId: 1,
  _nextCertId: 1,
  _nextAlertId: 2,
};

/**
 * Check if a login ID, patient ID, ABHA address, or mobile corresponds to the demo patient.
 */
export function isDemoPatient(identifier) {
  if (!identifier) return false;
  const clean = identifier.trim().replace(/\s+/g, '').replace(/^\+91/, '');
  return (
    clean === DEMO_PATIENT_ID ||
    clean === DEMO_ABHA ||
    clean === DEMO_MOBILE ||
    clean === '+919876543210' ||
    identifier.trim() === DEMO_PATIENT_ID ||
    identifier.trim() === DEMO_ABHA
  );
}

// ═══════════════════════════════════════════════════════════════════════
// DATABASE INITIALIZATION
// Only seeds the doctor and credentials — NO demo patient in SQLite.
// ═══════════════════════════════════════════════════════════════════════

export function initDB() {
  console.log('Initializing SQLite Database...');

  // 1. Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS patients (
      id TEXT PRIMARY KEY,
      abha_address TEXT UNIQUE,
      name TEXT,
      dob TEXT,
      gender TEXT,
      blood_type TEXT,
      mobile TEXT,
      allergies TEXT,
      conditions TEXT,
      insurance TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS doctors (
      id TEXT PRIMARY KEY,
      name TEXT,
      specialty TEXT,
      facility_id TEXT,
      hpr_id TEXT UNIQUE,
      mobile TEXT,
      council_reg TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS credentials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      login_id TEXT UNIQUE,
      password TEXT,
      role TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS medications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT,
      medicine TEXT,
      dosage TEXT,
      frequency TEXT,
      doctor TEXT,
      start_date TEXT,
      notes TEXT,
      status TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS health_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT,
      type TEXT,
      title TEXT,
      from_org TEXT,
      date TEXT,
      content TEXT,
      details TEXT,
      status TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT,
      patient_name TEXT,
      facility_id TEXT,
      facility_name TEXT,
      doctor_id TEXT,
      doctor_name TEXT,
      specialty TEXT,
      date TEXT,
      time TEXT,
      reason TEXT,
      status TEXT,
      booked_at TEXT,
      certificate_request_id INTEGER
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS cert_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_id INTEGER,
      patient_id TEXT,
      patient_name TEXT,
      facility_id TEXT,
      facility_name TEXT,
      doctor_id TEXT,
      doctor_name TEXT,
      purpose TEXT,
      data_requested TEXT,
      requested_at TEXT,
      expires_at TEXT,
      status TEXT,
      approved_at TEXT,
      signature_hash TEXT
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS security_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT,
      message TEXT,
      timestamp TEXT,
      channel TEXT
    )
  `);

  // 2. Seed doctor (only if not already present)
  const docCount = db.prepare('SELECT COUNT(*) as count FROM doctors').get();
  if (docCount.count === 0) {
    console.log('Seeding doctor: Dr. Sarah Chen...');

    const insertDoc = db.prepare(`
      INSERT OR IGNORE INTO doctors (id, name, specialty, facility_id, hpr_id, mobile, council_reg)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertDoc.run(
      'd1',
      'Dr. Sarah Chen',
      'Cardiology',
      'h1',
      'HPR-10-0001-4827',
      '+91 99887 11001',
      'NMC-2018-04521'
    );

    // Seed Doctor credentials
    const insertCred = db.prepare(`
      INSERT OR IGNORE INTO credentials (login_id, password, role)
      VALUES (?, ?, ?)
    `);
    insertCred.run('HPR-10-0001-4827', '123456', 'doctor');

    console.log('Doctor seeding completed!');
  }

  // Note: Demo patient (Aarav Mehta) is NOT seeded in SQLite.
  // All demo data is served from the in-memory DEMO_STORE above.
  console.log('Database initialized. Demo patient data served from in-memory store.');
}

// ═══════════════════════════════════════════════════════════════════════
// HELPER METHODS
// All methods intercept demo patient requests and route to DEMO_STORE.
// ═══════════════════════════════════════════════════════════════════════

// ── Patients ──

export function getPatient(loginId) {
  if (isDemoPatient(loginId)) {
    return { ...DEMO_STORE.patient };
  }

  const cleanId = loginId.trim();
  const cleanMobile = cleanId.replace(/\s+/g, '').replace(/^\+91/, '');

  return db.prepare(`
    SELECT * FROM patients
    WHERE id = ? 
       OR abha_address = ? 
       OR REPLACE(REPLACE(mobile, ' ', ''), '+91', '') = ?
  `).get(cleanId, cleanId, cleanMobile);
}

export function getPatients() {
  const dbPatients = db.prepare('SELECT * FROM patients').all();
  // Add demo patient to the list
  return [DEMO_STORE.patient, ...dbPatients];
}

export function createPatient(patient) {
  if (isDemoPatient(patient.id) || isDemoPatient(patient.abhaAddress)) {
    // Don't create demo patient in SQLite
    return patient;
  }

  const insert = db.prepare(`
    INSERT INTO patients (id, abha_address, name, dob, gender, blood_type, mobile, allergies, conditions, insurance)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run(
    patient.id,
    patient.abhaAddress,
    patient.name,
    patient.dob,
    patient.gender,
    patient.bloodType,
    patient.mobile,
    patient.allergies || 'None',
    patient.conditions || 'None',
    JSON.stringify(patient.insurance || [])
  );
  return patient;
}

// ── Doctors ──

export function getDoctors() {
  return db.prepare('SELECT * FROM doctors').all();
}

export function getDoctor(id) {
  return db.prepare('SELECT * FROM doctors WHERE id = ?').get(id);
}

export function getDoctorByHprId(hprId) {
  return db.prepare('SELECT * FROM doctors WHERE hpr_id = ?').get(hprId);
}

// ── Credentials ──

export function getCredentials(loginId) {
  if (isDemoPatient(loginId)) {
    return { login_id: loginId.trim(), password: '123456', role: 'patient' };
  }

  const cleanId = loginId.trim();
  const cleanMobile = cleanId.replace(/\s+/g, '').replace(/^\+91/, '');
  
  return db.prepare(`
    SELECT * FROM credentials
    WHERE login_id = ? 
       OR REPLACE(REPLACE(login_id, ' ', ''), '+91', '') = ?
  `).get(cleanId, cleanMobile);
}

export function createCredentials(loginId, password, role) {
  if (isDemoPatient(loginId)) {
    return; // Don't store demo credentials in SQLite
  }

  const insert = db.prepare(`
    INSERT OR IGNORE INTO credentials (login_id, password, role)
    VALUES (?, ?, ?)
  `);
  return insert.run(loginId, password, role);
}

// ── Medications ──

function mapMedRow(r) {
  return {
    id: r.id,
    medicine: r.medicine,
    dosage: r.dosage,
    frequency: r.frequency,
    doctor: r.doctor,
    startDate: r.start_date,
    notes: r.notes,
    status: r.status,
    patientId: r.patient_id,
  };
}

export function getMedications(patientId) {
  if (patientId && isDemoPatient(patientId)) {
    return DEMO_STORE.medications.map(mapMedRow);
  }

  if (patientId) {
    const rows = db.prepare('SELECT * FROM medications WHERE patient_id = ? ORDER BY id DESC').all(patientId);
    return rows.map(mapMedRow);
  }

  // No patient filter — return ALL (SQLite + demo)
  const dbRows = db.prepare('SELECT * FROM medications ORDER BY id DESC').all();
  return [...DEMO_STORE.medications.map(mapMedRow), ...dbRows.map(mapMedRow)];
}

export function createMedication(med) {
  const patientId = med.patientId || DEMO_PATIENT_ID;

  if (isDemoPatient(patientId)) {
    const newMed = {
      id: DEMO_STORE._nextMedId++,
      patient_id: DEMO_PATIENT_ID,
      medicine: med.medicine,
      dosage: med.dosage,
      frequency: med.frequency,
      doctor: med.doctor,
      start_date: med.startDate || new Date().toISOString().split('T')[0],
      notes: med.notes,
      status: med.status || 'active',
    };
    DEMO_STORE.medications.unshift(newMed);
    return mapMedRow(newMed);
  }

  const insert = db.prepare(`
    INSERT INTO medications (patient_id, medicine, dosage, frequency, doctor, start_date, notes, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    patientId,
    med.medicine,
    med.dosage,
    med.frequency,
    med.doctor,
    med.startDate || new Date().toISOString().split('T')[0],
    med.notes,
    med.status || 'active'
  );
  return {
    id: result.lastInsertRowid,
    ...med
  };
}

// ── Health Reports ──

function mapReportRow(r) {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    from: r.from_org,
    date: r.date,
    content: r.content,
    details: r.details,
    patientId: r.patient_id,
    status: r.status,
  };
}

export function getHealthReports(patientId) {
  if (patientId && isDemoPatient(patientId)) {
    return DEMO_STORE.healthReports.map(mapReportRow);
  }

  if (patientId) {
    const rows = db.prepare('SELECT * FROM health_reports WHERE patient_id = ? ORDER BY id DESC').all(patientId);
    return rows.map(mapReportRow);
  }

  // No filter — merge
  const dbRows = db.prepare('SELECT * FROM health_reports ORDER BY id DESC').all();
  return [...DEMO_STORE.healthReports.map(mapReportRow), ...dbRows.map(mapReportRow)];
}

export function createHealthReport(report) {
  const patientId = report.patientId || DEMO_PATIENT_ID;

  if (isDemoPatient(patientId)) {
    const newReport = {
      id: DEMO_STORE._nextReportId++,
      patient_id: DEMO_PATIENT_ID,
      type: report.type,
      title: report.title,
      from_org: report.from || 'Diagnostics',
      date: report.date || new Date().toISOString().split('T')[0],
      content: report.content,
      details: report.details,
      status: report.status,
    };
    DEMO_STORE.healthReports.unshift(newReport);
    return mapReportRow(newReport);
  }

  const insert = db.prepare(`
    INSERT INTO health_reports (patient_id, type, title, from_org, date, content, details, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    patientId,
    report.type,
    report.title,
    report.from || 'Diagnostics',
    report.date || new Date().toISOString().split('T')[0],
    report.content,
    report.details,
    report.status
  );
  return {
    id: result.lastInsertRowid,
    ...report
  };
}

// ── Appointments ──

function mapApptRow(r) {
  return {
    id: r.id,
    patientId: r.patient_id,
    patientName: r.patient_name,
    facilityId: r.facility_id,
    facilityName: r.facility_name,
    doctorId: r.doctor_id,
    doctorName: r.doctor_name,
    specialty: r.specialty,
    date: r.date,
    time: r.time,
    reason: r.reason,
    status: r.status,
    bookedAt: r.booked_at,
    certificateRequestId: r.certificate_request_id,
  };
}

export function getAppointments(patientId) {
  if (patientId && isDemoPatient(patientId)) {
    return DEMO_STORE.appointments.map(mapApptRow);
  }

  if (patientId) {
    const rows = db.prepare('SELECT * FROM appointments WHERE patient_id = ? ORDER BY id DESC').all(patientId);
    return rows.map(mapApptRow);
  }

  // No filter — merge
  const dbRows = db.prepare('SELECT * FROM appointments ORDER BY id DESC').all();
  return [...DEMO_STORE.appointments.map(mapApptRow), ...dbRows.map(mapApptRow)];
}

export function createAppointment(appt) {
  if (isDemoPatient(appt.patientId)) {
    const newAppt = {
      id: DEMO_STORE._nextApptId++,
      patient_id: appt.patientId,
      patient_name: appt.patientName,
      facility_id: appt.facilityId,
      facility_name: appt.facilityName,
      doctor_id: appt.doctorId,
      doctor_name: appt.doctorName,
      specialty: appt.specialty,
      date: appt.date,
      time: appt.time,
      reason: appt.reason,
      status: appt.status || 'confirmed',
      booked_at: appt.bookedAt || new Date().toLocaleString(),
      certificate_request_id: appt.certificateRequestId,
    };
    DEMO_STORE.appointments.unshift(newAppt);
    return mapApptRow(newAppt);
  }

  const insert = db.prepare(`
    INSERT INTO appointments (patient_id, patient_name, facility_id, facility_name, doctor_id, doctor_name, specialty, date, time, reason, status, booked_at, certificate_request_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    appt.patientId,
    appt.patientName,
    appt.facilityId,
    appt.facilityName,
    appt.doctorId,
    appt.doctorName,
    appt.specialty,
    appt.date,
    appt.time,
    appt.reason,
    appt.status || 'confirmed',
    appt.bookedAt || new Date().toLocaleString(),
    appt.certificateRequestId
  );
  return {
    id: result.lastInsertRowid,
    ...appt
  };
}

// ── Certificate / Consent Requests ──

function mapCertRow(r) {
  return {
    id: r.id,
    appointmentId: r.appointment_id,
    patientId: r.patient_id,
    patientName: r.patient_name,
    facilityId: r.facility_id,
    facilityName: r.facility_name,
    doctorId: r.doctor_id,
    doctorName: r.doctor_name,
    purpose: r.purpose,
    dataRequested: typeof r.data_requested === 'string' ? JSON.parse(r.data_requested || '[]') : (r.data_requested || []),
    requestedAt: r.requested_at,
    expiresAt: r.expires_at,
    status: r.status,
    approvedAt: r.approved_at,
    signatureHash: r.signature_hash,
  };
}

export function getCertRequests(patientId, doctorId) {
  // Gather demo cert requests
  let demoCerts = DEMO_STORE.certRequests.map(mapCertRow);
  if (patientId && isDemoPatient(patientId)) {
    demoCerts = demoCerts.filter(c => c.patientId === DEMO_PATIENT_ID);
  }
  if (doctorId) {
    demoCerts = demoCerts.filter(c => c.doctorId === doctorId);
  }
  if (patientId && isDemoPatient(patientId)) {
    // Only demo data requested
    return demoCerts;
  }

  // Gather SQLite cert requests
  let dbRows;
  if (patientId && doctorId) {
    dbRows = db.prepare('SELECT * FROM cert_requests WHERE patient_id = ? AND doctor_id = ? ORDER BY id DESC').all(patientId, doctorId);
  } else if (patientId) {
    dbRows = db.prepare('SELECT * FROM cert_requests WHERE patient_id = ? ORDER BY id DESC').all(patientId);
  } else if (doctorId) {
    dbRows = db.prepare('SELECT * FROM cert_requests WHERE doctor_id = ? ORDER BY id DESC').all(doctorId);
  } else {
    dbRows = db.prepare('SELECT * FROM cert_requests ORDER BY id DESC').all();
  }

  const sqlCerts = dbRows.map(mapCertRow);

  // If filtering by specific non-demo patient, return only SQL results
  if (patientId && !isDemoPatient(patientId)) {
    return sqlCerts;
  }

  // Merge
  return [...demoCerts, ...sqlCerts];
}

export function createCertRequest(req) {
  if (isDemoPatient(req.patientId)) {
    const newCert = {
      id: DEMO_STORE._nextCertId++,
      appointment_id: req.appointmentId,
      patient_id: req.patientId || DEMO_PATIENT_ID,
      patient_name: req.patientName,
      facility_id: req.facilityId,
      facility_name: req.facilityName,
      doctor_id: req.doctorId,
      doctor_name: req.doctorName,
      purpose: req.purpose,
      data_requested: JSON.stringify(req.dataRequested || []),
      requested_at: req.requestedAt || new Date().toLocaleString(),
      expires_at: req.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleString(),
      status: req.status || 'pending',
      approved_at: null,
      signature_hash: null,
    };
    DEMO_STORE.certRequests.unshift(newCert);
    return mapCertRow(newCert);
  }

  const insert = db.prepare(`
    INSERT INTO cert_requests (appointment_id, patient_id, patient_name, facility_id, facility_name, doctor_id, doctor_name, purpose, data_requested, requested_at, expires_at, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = insert.run(
    req.appointmentId,
    req.patientId,
    req.patientName,
    req.facilityId,
    req.facilityName,
    req.doctorId,
    req.doctorName,
    req.purpose,
    JSON.stringify(req.dataRequested || []),
    req.requestedAt || new Date().toLocaleString(),
    req.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toLocaleString(),
    req.status || 'pending'
  );
  return {
    id: result.lastInsertRowid,
    ...req
  };
}

export function updateCertRequestStatus(id, status, approvedAt, signatureHash) {
  // Check if this is a demo cert request
  const demoCert = DEMO_STORE.certRequests.find(c => c.id === parseInt(id));
  if (demoCert) {
    demoCert.status = status;
    demoCert.approved_at = approvedAt;
    demoCert.signature_hash = signatureHash;
    return;
  }

  const update = db.prepare(`
    UPDATE cert_requests
    SET status = ?, approved_at = ?, signature_hash = ?
    WHERE id = ?
  `);
  return update.run(status, approvedAt, signatureHash, id);
}

// ── Date-Range Queries (for AI Summary) ──

export function getMedicationsForDateRange(patientId, startDate, endDate) {
  if (isDemoPatient(patientId)) {
    return DEMO_STORE.medications
      .filter(m => m.patient_id === DEMO_PATIENT_ID && m.start_date >= startDate && m.start_date <= endDate)
      .map(mapMedRow);
  }
  const rows = db.prepare('SELECT * FROM medications WHERE patient_id = ? AND start_date >= ? AND start_date <= ? ORDER BY id DESC').all(patientId, startDate, endDate);
  return rows.map(mapMedRow);
}

export function getHealthReportsForDateRange(patientId, startDate, endDate) {
  if (isDemoPatient(patientId)) {
    return DEMO_STORE.healthReports
      .filter(r => r.patient_id === DEMO_PATIENT_ID && r.date >= startDate && r.date <= endDate)
      .map(mapReportRow);
  }
  const rows = db.prepare('SELECT * FROM health_reports WHERE patient_id = ? AND date >= ? AND date <= ? ORDER BY id DESC').all(patientId, startDate, endDate);
  return rows.map(mapReportRow);
}

// ── Security Alerts ──

export function createSecurityAlert(alert) {
  const patientId = alert.patientId || DEMO_PATIENT_ID;
  const message = alert.message || '';
  const timestamp = alert.timestamp || new Date().toLocaleString();
  const channel = alert.channel || 'System';

  if (isDemoPatient(patientId)) {
    const newAlert = {
      id: DEMO_STORE._nextAlertId++,
      patient_id: patientId,
      message,
      timestamp,
      channel
    };
    DEMO_STORE.securityAlerts.unshift(newAlert);
    return newAlert;
  }

  const insert = db.prepare(`
    INSERT INTO security_alerts (patient_id, message, timestamp, channel)
    VALUES (?, ?, ?, ?)
  `);
  const info = insert.run(patientId, message, timestamp, channel);
  return {
    id: info.lastInsertRowid,
    patientId,
    message,
    timestamp,
    channel
  };
}

export function getSecurityAlerts(patientId) {
  if (patientId && isDemoPatient(patientId)) {
    return DEMO_STORE.securityAlerts.map(r => ({
      id: r.id,
      patientId: r.patient_id,
      message: r.message,
      timestamp: r.timestamp,
      channel: r.channel
    }));
  }

  if (patientId) {
    const rows = db.prepare('SELECT * FROM security_alerts WHERE patient_id = ? ORDER BY id DESC').all(patientId);
    return rows.map(r => ({
      id: r.id,
      patientId: r.patient_id,
      message: r.message,
      timestamp: r.timestamp,
      channel: r.channel
    }));
  }

  // merge all
  const dbRows = db.prepare('SELECT * FROM security_alerts ORDER BY id DESC').all();
  return [
    ...DEMO_STORE.securityAlerts.map(r => ({
      id: r.id,
      patientId: r.patient_id,
      message: r.message,
      timestamp: r.timestamp,
      channel: r.channel
    })),
    ...dbRows.map(r => ({
      id: r.id,
      patientId: r.patient_id,
      message: r.message,
      timestamp: r.timestamp,
      channel: r.channel
    }))
  ];
}
