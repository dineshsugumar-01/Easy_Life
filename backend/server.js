import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'node:crypto';
import {
  initDB,
  getPatient,
  getPatients,
  createPatient,
  getDoctors,
  getDoctor,
  getDoctorByHprId,
  getCredentials,
  createCredentials,
  getMedications,
  createMedication,
  getHealthReports,
  createHealthReport,
  getAppointments,
  createAppointment,
  getCertRequests,
  createCertRequest,
  updateCertRequestStatus,
  isDemoPatient,
  getMedicationsForDateRange,
  getHealthReportsForDateRange,
  createSecurityAlert,
  getSecurityAlerts
} from './database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch (error) {
  console.log('No .env file found or failed to load. Using existing environment variables.');
}
const DDINTER_PATH = path.join(__dirname, 'ddinter.json');

// Initialize database
initDB();

// Load DDInter dataset into memory at startup for fast lookups
let DDINTER = [];
fs.readFile(DDINTER_PATH, 'utf-8').then(data => {
  DDINTER = JSON.parse(data);
  console.log(`DDInter loaded: ${DDINTER.length} interaction pairs`);
}).catch(err => console.error('Failed to load DDInter:', err));

const app = express();
app.use(cors());
// Increase limit for base64-encoded prescription images
app.use(express.json({ limit: '10mb' }));

// Simple helper to generate a random UUID-like transaction ID
function generateTxnId() {
  return 'txn_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

// Store temporary enrollment and login transactions in memory (like a real OTP broker)
const activeTransactions = new Map();

// ─── 1. ABDM/ABHA SESSION AUTHENTICATION ─────────────────────────────────────
// Simulated endpoint for getting API access token (equivalent to /gateway/v3/sessions)
app.post('/api/gateway/v3/sessions', (req, res) => {
  const { clientId, clientSecret } = req.body;
  if (!clientId || !clientSecret) {
    return res.status(400).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Missing credentials.' } });
  }
  res.json({
    accessToken: "mock_jwt_access_token_" + Date.now(),
    expiresIn: 3600,
    tokenType: "Bearer"
  });
});

// ─── 2. MOBILE / ABHA ID ENROLLMENT (V3 APIs) ───────────────────────────────
// Generate OTP for Registration: POST /v3/enrollment/request/otp
// Accepts a 10-digit mobile number OR an ABHA address (e.g. name@abdm)
app.post('/api/v3/enrollment/request/otp', async (req, res) => {
  const { mobile, loginId, scope } = req.body;
  const credential = (loginId || mobile || '').trim();

  if (!credential) {
    return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Please provide a mobile number or ABHA ID.' } });
  }

  // Detect type: mobile (10 digits) or ABHA ID (contains @)
  const isMobile = /^\d{10}$/.test(credential);
  const isAbhaId = credential.includes('@');

  if (!isMobile && !isAbhaId) {
    return res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Enter a valid 10-digit mobile number or ABHA ID (e.g. name@abdm).' } });
  }

  const txnId = generateTxnId();
  activeTransactions.set(txnId, {
    mobile: credential,
    purpose: 'registration',
    otp: '123456'
  });

  res.json({
    txnId: txnId,
    message: isMobile
      ? 'OTP successfully sent to mobile number.'
      : 'OTP successfully sent to ABHA-linked mobile number.'
  });
});

// Enrol / Create ABHA by Mobile verification: POST /v3/enrollment/enrol/byAadhaar
app.post('/api/v3/enrollment/enrol/byAadhaar', async (req, res) => {
  const { authData, consent } = req.body;
  if (!authData || !authData.txnId || !authData.otpValue) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Missing txnId or otpValue.' } });
  }

  const session = activeTransactions.get(authData.txnId);
  if (!session || session.purpose !== 'registration') {
    return res.status(404).json({ error: { code: 'TXN_NOT_FOUND', message: 'Invalid or expired transaction ID.' } });
  }

  // Allow any 6-digit OTP for demo convenience, but validate it
  if (authData.otpValue.length !== 6) {
    return res.status(400).json({ error: { code: 'INVALID_OTP', message: 'OTP must be 6 digits.' } });
  }

  // Create a new mock patient profile in SQLite
  const abhaNumber = `91-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const suffix = session.mobile.slice(-4);
  const fullName = `Aarav Mehta ${suffix}`;
  const abhaAddress = `aarav.mehta${suffix}@abdm`;

  const newPatient = {
    id: abhaNumber,
    abhaAddress: abhaAddress,
    name: fullName,
    dob: "12/10/1988",
    gender: "Male",
    bloodType: "O+",
    mobile: "+91 " + session.mobile,
    allergies: "None",
    conditions: "None",
    insurance: ["MockHealth PPO"]
  };

  createPatient(newPatient);
  createCredentials(abhaAddress, '123456', 'patient');
  createCredentials(abhaNumber, '123456', 'patient');
  createCredentials(session.mobile, '123456', 'patient');

  // Clear session
  activeTransactions.delete(authData.txnId);

  res.json({
    token: "mock_patient_session_token_" + generateTxnId(),
    profile: {
      healthIdNumber: newPatient.id,
      abhaAddress: newPatient.abhaAddress,
      name: newPatient.name,
      gender: newPatient.gender,
      dateOfBirth: newPatient.dob,
      mobile: newPatient.mobile,
      bloodGroup: newPatient.bloodType,
      allergies: newPatient.allergies,
      conditions: newPatient.conditions,
      insurance: newPatient.insurance,
      profilePhoto: null,
      address: "123 Main St",
      stateName: "Delhi",
      districtName: "New Delhi",
      pincode: "110001"
    }
  });
});

// ─── 3. PATIENT LOGIN & VERIFICATION (V3 APIs) ───────────────────────────────
// Request login OTP: POST /v3/profile/login/request/otp
app.post('/api/v3/profile/login/request/otp', async (req, res) => {
  const { loginId, loginMethod } = req.body;
  if (!loginId) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Missing loginId.' } });
  }

  // Find patient by ABHA Number, ABHA Address, or Mobile in SQLite
  const patient = getPatient(loginId);

  if (!patient) {
    return res.status(404).json({ error: { code: 'PATIENT_NOT_FOUND', message: 'No ABHA account found with provided credentials.' } });
  }

  const txnId = generateTxnId();
  activeTransactions.set(txnId, {
    patientId: patient.id,
    purpose: 'login',
    otp: '123456'
  });

  res.json({
    txnId: txnId,
    message: "OTP successfully sent to registered mobile number."
  });
});

// Verify login OTP: POST /v3/profile/login/verify
app.post('/api/v3/profile/login/verify', async (req, res) => {
  const { txnId, otpValue } = req.body;
  if (!txnId || !otpValue) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Missing txnId or otpValue.' } });
  }

  const session = activeTransactions.get(txnId);
  if (!session || session.purpose !== 'login') {
    return res.status(404).json({ error: { code: 'TXN_NOT_FOUND', message: 'Invalid or expired transaction ID.' } });
  }

  if (otpValue.length !== 6) {
    return res.status(400).json({ error: { code: 'INVALID_OTP', message: 'OTP must be 6 digits.' } });
  }

  const patient = getPatient(session.patientId);

  activeTransactions.delete(txnId);

  if (!patient) {
    return res.status(404).json({ error: { code: 'PATIENT_NOT_FOUND', message: 'Patient profile not found.' } });
  }

  res.json({
    token: "mock_jwt_patient_session_" + generateTxnId(),
    profile: {
      healthIdNumber: patient.id,
      abhaAddress: patient.abha_address,
      name: patient.name,
      gender: patient.gender,
      dateOfBirth: patient.dob,
      mobile: patient.mobile,
      bloodGroup: patient.blood_type,
      allergies: patient.allergies,
      conditions: patient.conditions,
      insurance: JSON.parse(patient.insurance || '[]'),
      profilePhoto: null,
      address: "123 Main St",
      stateName: "Delhi",
      districtName: "New Delhi",
      pincode: "110001"
    }
  });
});

// ─── 4. MOCK CONSENT & CERTIFICATES GATEWAY (V0.5 APIs) ──────────────────────
// Initialize Doctor Consent Request: POST /v0.5/consent-requests/init
app.post('/api/v0.5/consent-requests/init', async (req, res) => {
  const { consent } = req.body;
  if (!consent || !consent.patient || !consent.patient.id) {
    return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Missing required consent definition or patient ID.' } });
  }

  // Find patient in SQLite
  const patient = getPatient(consent.patient.id);
  const patientName = patient ? patient.name : 'Unknown Patient';

  const newRequest = {
    appointmentId: consent.appointmentId || Math.floor(Math.random() * 1000),
    patientId: patient ? patient.id : consent.patient.id,
    patientName: patientName,
    facilityId: consent.hip?.id || 'h1',
    facilityName: consent.hip?.name || 'City General Hospital',
    doctorId: consent.requester?.id || 'd1',
    doctorName: consent.requester?.name || 'Dr. Sarah Chen',
    purpose: consent.purpose?.text || 'Consultation Access',
    dataRequested: consent.hiTypes || ['Allergies', 'Conditions', 'Medications', 'Lab Reports', 'Insurance'],
    status: 'pending'
  };

  const created = createCertRequest(newRequest);

  res.status(202).json({
    requestId: generateTxnId(),
    timestamp: new Date().toISOString(),
    consentRequest: {
      id: created.id.toString(),
      status: 'REQUESTED'
    }
  });
});

// Get consent requests: GET /v0.5/consent-requests/status
app.get('/api/v0.5/consent-requests/status', async (req, res) => {
  const { patientId, doctorId } = req.query;
  const list = getCertRequests(patientId, doctorId);
  res.json(list);
});

// Approve Consent: POST /v0.5/consent-requests/:id/approve
app.post('/api/v0.5/consent-requests/:id/approve', async (req, res) => {
  const { id } = req.params;
  const { pin } = req.body;

  if (!pin || pin.length !== 4) {
    return res.status(400).json({ error: { code: 'INVALID_PIN', message: 'ABHA PIN must be exactly 4 digits.' } });
  }

  const reqs = getCertRequests();
  const index = reqs.findIndex(r => r.id === parseInt(id));

  if (index === -1) {
    return res.status(404).json({ error: { code: 'CONSENT_NOT_FOUND', message: 'Consent request not found.' } });
  }

  const signatureHash = `ABHA-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  updateCertRequestStatus(id, 'approved', new Date().toLocaleString(), signatureHash);

  res.json({ status: 'approved', signatureHash, consentId: id });
});

// Deny Consent: POST /v0.5/consent-requests/:id/deny
app.post('/api/v0.5/consent-requests/:id/deny', async (req, res) => {
  const { id } = req.params;
  const reqs = getCertRequests();
  const index = reqs.findIndex(r => r.id === parseInt(id));

  if (index === -1) {
    return res.status(404).json({ error: { code: 'CONSENT_NOT_FOUND', message: 'Consent request not found.' } });
  }

  updateCertRequestStatus(id, 'denied', null, null);
  res.json({ status: 'denied', consentId: id });
});


// ─── 5. APPOINTMENTS, MEDICATIONS & LAB VAULT ───────────────────────────────

// Get medications: GET /api/patient/medications
app.get('/api/patient/medications', async (req, res) => {
  const { patientId } = req.query;
  res.json(getMedications(patientId));
});

// Create prescription/medication: POST /api/patient/medications
app.post('/api/patient/medications', async (req, res) => {
  const { medicine, dosage, frequency, doctor, notes, patientId } = req.body;
  if (!medicine) {
    return res.status(400).json({ error: 'Missing medicine name.' });
  }

  const newMed = createMedication({
    patientId: patientId || '91-5827-3819-2045',
    medicine,
    dosage: dosage || '1 tablet daily',
    frequency: frequency || 'Once daily',
    doctor: doctor || 'Dr. Sarah Chen',
    startDate: new Date().toISOString().split('T')[0],
    notes: notes || '',
    status: 'active'
  });

  res.json(newMed);
});

// Get health reports: GET /api/patient/reports
app.get('/api/patient/reports', async (req, res) => {
  const { patientId } = req.query;
  res.json(getHealthReports(patientId));
});

// Create health/lab report: POST /api/patient/reports
app.post('/api/patient/reports', async (req, res) => {
  const { type, title, from, content, details, patientId, status } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'Missing title or report content.' });
  }

  const newReport = createHealthReport({
    patientId: patientId || '91-5827-3819-2045',
    type: type || 'Doctor',
    title,
    from: from || 'Diagnostics',
    content,
    details,
    status
  });

  res.json(newReport);
});

// Get appointments: GET /api/patient/appointments
app.get('/api/patient/appointments', async (req, res) => {
  const { patientId } = req.query;
  res.json(getAppointments(patientId));
});

// Book appointment: POST /api/patient/appointments
app.post('/api/patient/appointments', async (req, res) => {
  const apptData = req.body;
  if (!apptData.doctorId || !apptData.patientId) {
    return res.status(400).json({ error: 'Missing appointment details.' });
  }

  const certRequestsList = getCertRequests();
  const nextCertId = certRequestsList.length + 1;
  const appointmentsList = getAppointments();
  const nextApptId = appointmentsList.length + 1;

  const cert = createCertRequest({
    appointmentId: nextApptId,
    patientId: apptData.patientId,
    patientName: apptData.patientName || 'Patient',
    facilityId: apptData.facilityId,
    facilityName: apptData.facilityName,
    doctorId: apptData.doctorId,
    doctorName: apptData.doctorName,
    purpose: `Consultation for: ${apptData.reason}`,
    dataRequested: ['Allergies', 'Conditions', 'Medications', 'Lab Reports', 'Insurance'],
    status: 'pending'
  });

  const appt = createAppointment({
    ...apptData,
    certificateRequestId: cert.id,
    status: 'confirmed',
    bookedAt: new Date().toLocaleString()
  });

  res.json({ appt, cert });
});

// Get doctor registry: GET /api/doctors
app.get('/api/doctors', (req, res) => {
  res.json(getDoctors());
});

// Get all patients: GET /api/patients
app.get('/api/patients', (req, res) => {
  const patients = getPatients();
  res.json(patients.map(p => ({
    id: p.id,
    abhaAddress: p.abha_address,
    name: p.name,
    dob: p.dob,
    gender: p.gender,
    bloodType: p.blood_type,
    mobile: p.mobile,
    allergies: p.allergies,
    conditions: p.conditions,
    insurance: typeof p.insurance === 'string' ? JSON.parse(p.insurance || '[]') : (p.insurance || []),
  })));
});

// ─── AI PATIENT SUMMARY ─────────────────────────────────────────────────
app.post('/api/doctor/patient-summary', async (req, res) => {
  const { patientId, month, year, doctorName } = req.body;
  if (!patientId || !month || !year) {
    return res.status(400).json({ error: 'Missing patientId, month, or year.' });
  }

  // Build date range for the given month/year
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const endMonth = month === 12 ? 1 : parseInt(month) + 1;
  const endYear = month === 12 ? parseInt(year) + 1 : parseInt(year);
  const endDate = `${endYear}-${String(endMonth).padStart(2, '0')}-01`;

  // Fetch patient profile
  const patient = getPatient(patientId);
  if (!patient) {
    return res.status(404).json({ error: 'Patient not found.' });
  }

  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const monthName = monthNames[parseInt(month) - 1];

  // Log secure access alert
  createSecurityAlert({
    patientId: patient.id,
    message: `Portal Access Alert: Dr. ${doctorName || 'Sarah Chen'} generated an AI Clinical Summary of your health vault for ${monthName} ${year}.`,
    channel: 'Doctor Portal'
  });

  // Fetch all data (not just date-filtered, for comprehensive summary)
  const allMeds = getMedications(patientId);
  const filteredReports = getHealthReportsForDateRange(patientId, startDate, endDate);
  const allReports = getHealthReports(patientId);

  // Build context text
  const patientContext = `
Patient Profile:
- Name: ${patient.name}
- ABHA ID: ${patient.abha_address}
- DOB: ${patient.dob}
- Gender: ${patient.gender}
- Blood Type: ${patient.blood_type}
- Allergies: ${patient.allergies}
- Chronic Conditions: ${patient.conditions}

All Active Medications:
${allMeds.filter(m => m.status === 'active').map(m => `- ${m.medicine} | ${m.dosage} | ${m.frequency} | Prescribed by ${m.doctor} | Started ${m.startDate} | Notes: ${m.notes}`).join('\n') || '- None'}

Completed Medications:
${allMeds.filter(m => m.status === 'completed').map(m => `- ${m.medicine} | ${m.dosage} | ${m.frequency} | Prescribed by ${m.doctor} | Started ${m.startDate} | Notes: ${m.notes}`).join('\n') || '- None'}

Health Reports in ${monthName} ${year}:
${filteredReports.map(r => `- [${r.type}] ${r.title} (${r.date}) from ${r.from}: ${r.content}${r.details ? ' | Details: ' + r.details : ''}${r.status ? ' | Status: ' + r.status : ''}`).join('\n') || '- No reports in this period'}

All Historical Reports:
${allReports.map(r => `- [${r.type}] ${r.title} (${r.date}) from ${r.from}: ${r.content}${r.details ? ' | Details: ' + r.details : ''}${r.status ? ' | Status: ' + r.status : ''}`).join('\n') || '- None'}
  `.trim();

  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey) {
    const prompt = `You are an expert clinical summarization AI assistant. A doctor has requested a comprehensive patient summary for the month of ${monthName} ${year}.

Using the patient data below, generate a structured clinical summary in Markdown format with these sections:

## 📋 Patient Overview
Brief summary of the patient's profile, demographics, and key identifiers.

## 💊 Current Medications
List all active medications with dosage, frequency, and clinical purpose. Note any recently completed medications.

## 🧪 Lab Reports & Clinical Findings (${monthName} ${year})
Summarize all reports from this period. Highlight any abnormal values or trends.

## ⚠️ Allergies & Contraindications
List known allergies with clinical significance for prescribing.

## 🏥 Chronic Conditions & Disease Management
Summarize ongoing conditions and how they are being managed.

## 📊 Clinical Recommendations
Based on the data, provide 2-3 evidence-based recommendations for the treating physician.

Be thorough, professional, and use proper medical terminology. Keep the tone suitable for doctor-to-doctor clinical communication.

---

${patientContext}`;

    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 2048 }
          })
        }
      );
      const data = await resp.json();
      const summary = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (summary) {
        return res.json({ summary, month: monthName, year, patientName: patient.name });
      }
      console.error('Gemini summary error:', JSON.stringify(data));
    } catch (err) {
      console.error('Gemini summary fetch error:', err.message);
    }
  }

  // Fallback: rule-based summary
  const activeMeds = allMeds.filter(m => m.status === 'active');
  const completedMeds = allMeds.filter(m => m.status === 'completed');
  const fallback = `## 📋 Patient Overview\n**${patient.name}** | ${patient.gender} | DOB: ${patient.dob} | Blood Type: ${patient.blood_type}\nABHA: ${patient.abha_address}\n\n## 💊 Current Medications\n${activeMeds.map(m => `- **${m.medicine}** — ${m.dosage}, ${m.frequency} (${m.notes})`).join('\n') || '- None'}\n\n${completedMeds.length > 0 ? `**Completed:** ${completedMeds.map(m => m.medicine).join(', ')}` : ''}\n\n## 🧪 Lab Reports (${monthName} ${year})\n${filteredReports.map(r => `- **${r.title}** (${r.date}): ${r.content}${r.details ? '\n  ' + r.details : ''}`).join('\n') || '- No reports this period'}\n\n## ⚠️ Allergies\n${patient.allergies}\n\n## 🏥 Conditions\n${patient.conditions}\n\n## 📊 Recommendations\n- Continue monitoring chronic conditions\n- Schedule follow-up labs as needed\n- Review medication efficacy at next visit`;

  res.json({ summary: fallback, month: monthName, year, patientName: patient.name });
});


// ─── 6. PRESCRIPTION SCANNER & DRUG INTERACTION CHECKER ─────────────────────

/**
 * Helper: Call Gemini 2.0 Flash Vision (multimodal Vision Transformer) to extract
 * structured prescription data from a base64-encoded image.
 * Falls back to demo text if no valid API key is available.
 */
async function extractTextFromImage(base64Image, mimeType = 'image/jpeg') {
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey) {
    // Use gemini-2.0-flash — Google's latest multimodal Vision Transformer model
    // It understands handwritten and printed medical documents with high accuracy.
    const VISION_PROMPT = `You are a medical OCR specialist. Analyze this prescription image carefully.

Extract EVERY medication listed in this prescription. For each drug, output one line in this exact format:
<Drug Name> <Dosage>

Examples:
Amoxicillin 500mg
Metformin 1000mg
Lisinopril 10mg

Rules:
- Include brand names as written
- Include the strength/dosage if visible
- Do NOT include directions, frequencies, or doctor notes
- Output ONLY the drug lines — nothing else`;

    const payload = {
      contents: [{
        parts: [
          { text: VISION_PROMPT },
          { inline_data: { mime_type: mimeType, data: base64Image } }
        ]
      }],
      generationConfig: {
        temperature: 0.1,   // Low temperature for factual extraction accuracy
        topP: 0.8,
        maxOutputTokens: 512
      }
    };

    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }
      );
      const data = await resp.json();
      const extractedText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (extractedText && extractedText.trim()) {
        console.log('Vision extraction successful:', extractedText.trim());
        return extractedText.trim();
      } else {
        console.error('Gemini Vision API Error or No Content:', JSON.stringify(data));
        // Fall through to demo fallback
      }
    } catch (err) {
      console.error('Gemini Vision fetch error:', err.message);
      // Fall through to demo fallback
    }
  }

  // Demo fallback — shows the full analysis pipeline working with realistic drugs
  console.log('Using demo prescription fallback (no valid API key or extraction failed)');
  return 'Lisinopril 10mg\nMetformin 500mg\nAtorvastatin 20mg\nAspirin 75mg';
}

/**
 * Helper: Parse drug names from raw OCR/LLM text.
 */
function parseDrugNames(rawText) {
  const lines = rawText.split(/[\n,;]+/).map(l => l.trim()).filter(Boolean);
  const drugs = [];
  for (const line of lines) {
    // Strip dosage (e.g., "10mg", "500 mg", "twice daily") to get clean drug name
    const name = line.replace(/\d+\.?\d*\s*(mg|mcg|g|ml|%|iu|units?|tablets?|capsules?|daily|once|twice|thrice|times?|per|day|week|hour|am|pm|bid|tid|qid|qd|prn|hs)[\s\S]*/gi, '').trim();
    if (name.length > 2) drugs.push(name);
  }
  return [...new Set(drugs)];
}

/**
 * Helper: Normalize a drug name to its generic active ingredient via RxNorm REST API.
 */
async function normalizeViaRxNorm(drugName) {
  try {
    // Step 1: Get RXCUI for the drug name
    const searchResp = await fetch(
      `https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(drugName)}&search=1`,
      { signal: AbortSignal.timeout(4000) }
    );
    const searchData = await searchResp.json();
    const rxcui = searchData?.idGroup?.rxnormId?.[0];

    if (!rxcui) return drugName.toLowerCase(); // Return original if not found

    // Step 2: Get related concepts to find active ingredient (tty=IN)
    const relResp = await fetch(
      `https://rxnav.nlm.nih.gov/REST/rxcui/${rxcui}/allrelated.json`,
      { signal: AbortSignal.timeout(4000) }
    );
    const relData = await relResp.json();
    const groups = relData?.allRelatedGroup?.conceptGroup || [];
    const ingredientGroup = groups.find(g => g.tty === 'IN');
    const ingredient = ingredientGroup?.conceptProperties?.[0]?.name;

    return (ingredient || drugName).toLowerCase();
  } catch {
    // Network/timeout – return the drug name as-is
    return drugName.toLowerCase();
  }
}

/**
 * Helper: Look up a drug pair in the local DDInter dataset.
 */
function lookupDDInter(drugA, drugB) {
  const a = drugA.toLowerCase();
  const b = drugB.toLowerCase();
  return DDINTER.find(entry =>
    (entry.drug_a.toLowerCase() === a && entry.drug_b.toLowerCase() === b) ||
    (entry.drug_a.toLowerCase() === b && entry.drug_b.toLowerCase() === a)
  ) || null;
}

/**
 * Helper: Fall back to OpenFDA drug label search for interaction text.
 */
async function lookupOpenFDA(drugA, drugB) {
  try {
    const query = encodeURIComponent(`drug_interactions:(${drugA} AND ${drugB})`);
    const resp = await fetch(
      `https://api.fda.gov/drug/label.json?search=${query}&limit=1`,
      { signal: AbortSignal.timeout(5000) }
    );
    const data = await resp.json();
    const label = data?.results?.[0];
    if (!label) return null;
    return {
      drug_a: drugA,
      drug_b: drugB,
      severity: 'Unknown',
      description: (label.drug_interactions || ['No detailed interaction text available.'])[0].substring(0, 400),
      management: 'Consult your healthcare provider for guidance on this drug combination.',
      source: 'OpenFDA'
    };
  } catch {
    return null;
  }
}

/**
 * Helper: Generate a patient-friendly plain-language explanation using Gemini.
 */
async function generatePatientExplanation(interactions) {
  const apiKey = process.env.GEMINI_API_KEY;

  const interactionSummary = interactions.map((ix, i) =>
    `${i + 1}. ${ix.drug_a} + ${ix.drug_b} (${ix.severity}): ${ix.description}`
  ).join('\n');

  if (apiKey) {
    const prompt = `You are a pharmacist explaining drug interactions to a patient in simple, caring language. For each interaction below, write 1-2 sentences explaining what the risk means in plain English and what the patient should do. Be clear, empathetic, and non-alarming but accurate.\n\n${interactionSummary}\n\nProvide numbered explanations for each interaction.`;
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        }
      );
      const data = await resp.json();
      const explanation = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (explanation) {
        return explanation;
      } else {
        console.error("Gemini Explanation Error or No Content:", JSON.stringify(data));
        return generateFallbackExplanation(interactions);
      }
    } catch {
      return generateFallbackExplanation(interactions);
    }
  }

  return generateFallbackExplanation(interactions);
}

/**
 * Helper: Generate plain-language explanations locally (no API key needed).
 */
function generateFallbackExplanation(interactions) {
  return interactions.map((ix, i) => {
    const severity = ix.severity.toLowerCase();
    const urgency = severity === 'major' ? '⚠️ Important' : severity === 'moderate' ? '⚡ Note' : 'ℹ️ Minor';
    return `${i + 1}. ${urgency}: ${ix.drug_a} and ${ix.drug_b} — ${ix.management}`;
  }).join('\n\n');
}

/**
 * POST /api/prescription/analyze
 * Body: { image: "data:image/jpeg;base64,..." } OR { image: "base64string...", mimeType: "image/png" }
 *
 * Pipeline:
 *   1. Vision-LLM OCR → raw drug list
 *   2. Parse drug names from text
 *   3. Normalize each via RxNorm → generic ingredient
 *   4. Check all pairs: DDInter local → OpenFDA fallback
 *   5. LLM plain-language explainer
 */
app.post('/api/prescription/analyze', async (req, res) => {
  try {
    const { image, mimeType = 'image/jpeg', demoMode = false } = req.body;

    // Allow demo mode that skips the image (shows pipeline working)
    let rawText;
    if (demoMode || !image) {
      rawText = 'Lisinopril 10mg\nMetformin 500mg\nAtorvastatin 20mg\nAspirin 75mg\nSpironolactone 25mg';
    } else {
      // Strip data URI prefix if present ("data:image/jpeg;base64,")
      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      rawText = await extractTextFromImage(base64Data, mimeType);
    }

    // Step 2: Parse drug names
    const drugNames = parseDrugNames(rawText);
    if (drugNames.length === 0) {
      return res.json({
        rawText,
        drugs: [],
        genericNames: {},
        interactions: [],
        explanation: 'No drug names could be extracted from this image. Please try a clearer photo.'
      });
    }

    // Step 3: Normalize via RxNorm (parallel for speed)
    const genericArr = await Promise.all(drugNames.map(d => normalizeViaRxNorm(d)));
    const genericNames = {}; // { originalName: genericIngredient }
    drugNames.forEach((d, i) => { genericNames[d] = genericArr[i]; });

    // Step 4: Check all drug pairs
    const interactions = [];
    const generics = Object.values(genericNames);
    for (let i = 0; i < generics.length; i++) {
      for (let j = i + 1; j < generics.length; j++) {
        const a = generics[i];
        const b = generics[j];

        // a) Try local DDInter first
        const local = lookupDDInter(a, b);
        if (local) {
          interactions.push({ ...local, source: 'DDInter' });
          continue;
        }

        // b) Fall back to OpenFDA
        const fda = await lookupOpenFDA(a, b);
        if (fda) interactions.push(fda);
      }
    }

    // Step 5: Generate plain-language explanation
    let explanation = 'No significant drug interactions were found for this combination of medications.';
    if (interactions.length > 0) {
      explanation = await generatePatientExplanation(interactions);
    }

    res.json({
      rawText,
      drugs: drugNames,
      genericNames,
      interactions,
      explanation
    });

  } catch (err) {
    console.error('Prescription analyze error:', err);
    res.status(500).json({ error: 'Failed to analyze prescription. Please try again.' });
  }
});

// ─── 7. SECURITY ALERTS & MESSAGING AUTOMATION WEBHOOK ──────────────────────

// Get security alerts: GET /api/patient/security-alerts
app.get('/api/patient/security-alerts', async (req, res) => {
  const { patientId } = req.query;
  res.json(getSecurityAlerts(patientId));
});

// Log manual view alert: POST /api/patient/log-view-alert
app.post('/api/patient/log-view-alert', async (req, res) => {
  const { patientId, doctorName } = req.body;
  if (!patientId) {
    return res.status(400).json({ error: 'Missing patientId.' });
  }
  createSecurityAlert({
    patientId,
    message: `Portal Access Alert: Dr. ${doctorName || 'Sarah Chen'} viewed your verified Health Certificate details.`,
    channel: 'Doctor Portal'
  });
  res.json({ success: true });
});

// Messaging Webhook: POST /api/messages/webhook
app.post('/api/messages/webhook', async (req, res) => {
  const { From, Body } = req.body;

  if (!From || !Body) {
    return res.status(400).json({ error: 'Missing From (phone number) or Body (ABHA ID).' });
  }

  // Body contains the ABHA ID (e.g. 91-5827-3819-2045 or aarav.mehta9012@abdm)
  const patientId = Body.trim();
  const patient = getPatient(patientId);

  if (!patient) {
    return res.json({
      error: 'Access Denied',
      message: `ABHA ID record for "${patientId}" not found in our database. Please verify and try again.`
    });
  }

  // Cleanse phone numbers for comparison
  const incomingPhone = From.replace(/\D/g, '').slice(-10);
  const dbPhone = patient.mobile.replace(/\D/g, '').slice(-10);

  if (incomingPhone !== dbPhone) {
    // Log unauthorized security alert
    createSecurityAlert({
      patientId: patient.id,
      message: `Security Warning: Unauthorized access attempt to query your records via SMS chatbot from phone number ${From}. Access was blocked.`,
      channel: 'SMS Bot'
    });

    return res.json({
      error: 'Access Denied',
      message: `Security Alert: The sender contact number (${From}) does not match the registered contact on file for ABHA ID ${patient.id}. Query blocked.`
    });
  }

  // Verified! Log successful security alert
  createSecurityAlert({
    patientId: patient.id,
    message: `SMS Access Alert: Your ABHA record was queried and verified via SMS chatbot from registered phone number ${From}.`,
    channel: 'SMS Bot'
  });

  // Compile active medications & chronic conditions
  const meds = getMedications(patient.id).filter(m => m.status === 'active');
  const conditions = patient.conditions || 'None';

  const rxList = meds.map((m, idx) => `${idx + 1}. ${m.medicine} - ${m.dosage} (${m.frequency})`).join('\n') || 'No active prescriptions.';

  // Build text payload
  const rawText = `[VERIFIED MEDICAL VAULT RECORD]
Patient Name: ${patient.name}
ABHA ID: ${patient.id}
Gender/DOB: ${patient.gender} | ${patient.dob}
Status: VERIFIED BY REGISTERED MOBILE CONTACT

--- ACTIVE CHRONIC CONDITIONS ---
${conditions}

--- ACTIVE PRESCRIPTIONS ---
${rxList}

Access timestamp: ${new Date().toLocaleString()}
Easy Life Digital Health Locker Service`;

  // Cryptographically sign the message
  const secret = process.env.EASY_LIFE_MSG_SECRET || 'super-secret-signature-key-easy-life';
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(rawText);
  const signature = hmac.digest('hex').toUpperCase();

  const finalResponseText = `${rawText}\n\n--- CRYPTOGRAPHIC ABDM SIGNATURE ---\nVerification Hash: ${signature}\nVerify Key: MSG-VERIFY-HMAC256-V1`;

  res.json({
    text: finalResponseText,
    patientName: patient.name,
    patientId: patient.id,
    signature,
    verified: true
  });
});

// Start server
const PORT = process.env.PORT || 5005;
app.listen(PORT, () => {
  console.log(`ABHA Mock Server running on port ${PORT}`);
});
