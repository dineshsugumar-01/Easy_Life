import React, { useState, useEffect } from 'react';
import {
  Shield, User, FileText, CheckCircle, X, Award, AlertTriangle,
  Lock, Key, Ban, Activity, Building2, Stethoscope, LogOut,
  Calendar, Info, ChevronRight, Plus, Check, ArrowRight, Download,
  Share2, FileSpreadsheet, Smartphone, Monitor, Bell, Pill,
  FlaskConical, Send, Upload, ClipboardList, Heart, Zap, Eye,
  Clock, RefreshCw, FilePlus, AlertCircle, Brain
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import * as api from './api';

// ─── TYPES ─────────────────────────────────────────────────────────────
type Portal = 'login' | 'patient' | 'doctor';
type PatientTab = 'dashboard' | 'records' | 'book' | 'consent' | 'profile' | 'scan';
type DoctorTab = 'appointments' | 'send-report' | 'upload-lab' | 'patient-summary';

interface Patient {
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

interface Medication {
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

interface HealthReport {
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

interface Appointment {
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

interface CertificateRequest {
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

// ─── STATIC ACCOUNTS ───────────────────────────────────────────────────
const PATIENT: Patient = {
  id: '91-5827-3819-2045',
  abhaAddress: 'aarav.mehta9012@abdm',
  name: 'Aarav Mehta',
  dob: '12/10/1988',
  gender: 'Male',
  bloodType: 'O+',
  mobile: '+91 98765 43210',
  allergies: 'Penicillin, Peanuts',
  conditions: 'Type 2 Diabetes, Hypertension',
  insurance: ['BlueCross PPO', 'Aetna'],
};

// Facilities are passive HFR (Health Facility Registry) records — they have NO login.
const FACILITIES = [
  { id: 'h1', name: 'City General Hospital', type: 'Hospital', hfrId: 'IN-HR-12345' },
];

// Each doctor has their own individual HPR ID credential (Healthcare Professional Registry).
// The facilityId links them to a registered facility, but the facility itself never authenticates.
const DOCTORS = [
  { id: 'd1', name: 'Dr. Sarah Chen', specialty: 'Cardiology', facilityId: 'h1', hprId: 'HPR-10-0001-4827', mobile: '+91 99887 11001', councilReg: 'NMC-2018-04521' },
];

const TIME_SLOTS = ['09:00 AM', '10:30 AM', '12:00 PM', '02:00 PM', '03:30 PM', '05:00 PM'];
const CERT_FIELDS = ['Allergies', 'Conditions', 'Medications', 'Lab Reports', 'Insurance'];
const LAB_TESTS = ['Complete Blood Count (CBC)', 'Lipid Profile', 'Blood Glucose (Fasting)', 'Thyroid Function Test (T3/T4/TSH)', 'Liver Function Test', 'Kidney Function Test', 'HbA1c', 'Urine Analysis'];

// ─── ROOT APP ──────────────────────────────────────────────────────────
const App = () => {
  // ── Shared live state (all portals read/write this) ──
  const [portal, setPortal] = useState<Portal>('login');
  const [activeDoctor, setActiveDoctor] = useState<typeof DOCTORS[0] | null>(null);
  const [patient, setPatient] = useState<Patient>(PATIENT);

  const [medications, setMedications] = useState<Medication[]>([]);
  const [healthReports, setHealthReports] = useState<HealthReport[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [certRequests, setCertRequests] = useState<CertificateRequest[]>([]);
  const [securityAlerts, setSecurityAlerts] = useState<any[]>([]);

  useEffect(() => {
    if (portal === 'patient' || portal === 'doctor') {
      const loadData = async () => {
        try {
          const patientId = portal === 'patient' ? patient.id : undefined;
          const meds = await api.fetchMedications(patientId);
          setMedications(meds);

          const reports = await api.fetchHealthReports(patientId);
          setHealthReports(reports);

          const appts = await api.fetchAppointments(patientId);
          setAppointments(appts);

          const certs = await api.getConsentRequests({
            patientId: portal === 'patient' ? patient.id : undefined,
            doctorId: portal === 'doctor' ? activeDoctor?.id : undefined
          });
          setCertRequests(certs);

          if (portal === 'patient') {
            const alerts = await api.fetchSecurityAlerts(patient.id);
            setSecurityAlerts(alerts);
          }
        } catch (error) {
          console.error("Failed to load records from backend:", error);
        }
      };
      loadData();
    }
  }, [portal, patient.id, activeDoctor?.id]);

  // ── Helpers ──
  const logout = () => {
    setPortal('login');
    setActiveDoctor(null);
  };

  const addHealthReport = async (report: Omit<HealthReport, 'id'>) => {
    try {
      const newReport = await api.createHealthReport(report);
      setHealthReports(prev => [newReport, ...prev]);
    } catch (error) {
      console.error(error);
      alert("Failed to save report to backend.");
    }
  };

  const bookAppointment = async (data: Omit<Appointment, 'id' | 'certificateRequestId'>) => {
    try {
      const result = await api.makeAppointment(data);
      setCertRequests(prev => [result.cert, ...prev]);
      setAppointments(prev => [result.appt, ...prev]);
      return result;
    } catch (error) {
      console.error(error);
      alert("Failed to create appointment in backend.");
    }
  };

  const approveRequest = async (certId: number, pin: string) => {
    try {
      const result = await api.approveConsentRequest(certId, pin);
      setCertRequests(prev =>
        prev.map(r => r.id === certId
          ? { ...r, status: 'approved', approvedAt: new Date().toLocaleString(), signatureHash: result.signatureHash }
          : r
        )
      );
    } catch (error: any) {
      alert(error.message || "Failed to approve consent.");
    }
  };

  const denyRequest = async (certId: number) => {
    try {
      await api.denyConsentRequest(certId);
      setCertRequests(prev => prev.map(r => r.id === certId ? { ...r, status: 'denied' } : r));
    } catch (error) {
      alert("Failed to deny consent.");
    }
  };

  const sharedProps = {
    patient, medications, setMedications,
    healthReports, addHealthReport,
    appointments, certRequests,
    approveRequest, denyRequest, bookAppointment,
    logout,
    securityAlerts, setSecurityAlerts,
  };

  const content = (
    <>
      {portal === 'login' && (
        <LoginScreen
          certRequests={certRequests}
          setPortal={setPortal}
          setActiveDoctor={setActiveDoctor}
          setPatient={setPatient}
        />
      )}
      {portal === 'patient' && <PatientPortal {...sharedProps} />}
      {portal === 'doctor' && activeDoctor && (
        <DoctorPortal
          {...sharedProps}
          doctor={activeDoctor}
          facility={FACILITIES.find(f => f.id === activeDoctor.facilityId)!}
        />
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Top toolbar */}
      <header className="bg-slate-900 text-white px-4 md:px-6 py-4 flex flex-wrap justify-between items-center border-b border-slate-800 gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-lg font-bold text-white font-display leading-none tracking-tight">Easy Life</h1>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-[10px] bg-slate-800 border border-slate-700 text-slate-300 px-3 py-1.5 rounded-md">
            <span className="text-teal-400 font-semibold">Portal: </span>
            {portal === 'login' ? 'Unauthenticated' :
             portal === 'patient' ? `Patient (${patient?.name || 'Aarav Mehta'})` :
             portal === 'doctor' ? `HPR · ${activeDoctor?.name}` : 'Unauthenticated'}
          </span>
        </div>
      </header>

      {/* Main workspace */}
      <main className="flex-1 flex justify-center items-start p-3 md:p-6 overflow-hidden">
        <div className="flex-1 bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-w-7xl w-full h-[calc(100vh-120px)]">
          {content}
        </div>
      </main>

      <footer className="bg-slate-800 text-slate-500 py-2 text-center text-[10px] border-t border-slate-700">
        Ayushman Bharat Digital Mission (ABDM) · NHA Government of India · For Demonstration Purposes
      </footer>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════
// LOGIN SCREEN
// ═══════════════════════════════════════════════════════════════════════
const LoginScreen = ({ certRequests, setPortal, setActiveDoctor, setPatient }: any) => {
  const [selectedRole, setSelectedRole] = useState<'patient' | 'doctor' | null>(null);
  const [step, setStep] = useState(1);
  const [loginId, setLoginId] = useState('');
  const [otp, setOtp] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<typeof DOCTORS[0] | null>(null);
  const [hprId, setHprId] = useState('');
  const [doctorOtp, setDoctorOtp] = useState('');
  const [doctorStep, setDoctorStep] = useState(1);
  const [txnId, setTxnId] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const patientPendingCount = certRequests.filter((r: CertificateRequest) => r.status === 'pending').length;

  const handlePatientLogin = async () => {
    if (step === 1) {
      if (!loginId.trim()) {
        alert('Please enter your Mobile Number or ABHA ID.');
        return;
      }
      try {
        const transactionId = await api.generateLoginOtp(loginId.trim());
        setTxnId(transactionId);
        setIsRegistering(false);
        setStep(2);
      } catch (error: any) {
        if (error.message && error.message.includes('No ABHA account found')) {
          try {
            const transactionId = await api.generateEnrollmentOtp(loginId.trim());
            setTxnId(transactionId);
            setIsRegistering(true);
            setStep(2);
          } catch (err: any) {
            alert(err.message || 'Failed to request OTP.');
          }
        } else {
          alert(error.message || 'Failed to request OTP.');
        }
      }
      return;
    }
    if (step === 2 && otp.length === 6) {
      try {
        let data;
        if (isRegistering) {
          data = await api.enrolByAadhaar(txnId, otp);
        } else {
          data = await api.verifyLoginOtp(txnId, otp);
        }
        setPatient(data.profile);
        setPortal('patient');
      } catch (error: any) {
        alert(error.message || 'OTP verification failed.');
      }
    }
  };

  const handleDoctorLogin = () => {
    if (doctorStep === 1) {
      const doc = DOCTORS.find(d => d.hprId === hprId.trim());
      if (!doc) { alert('HPR ID not found. Try: ' + DOCTORS.map(d => d.hprId).join(', ')); return; }
      setSelectedDoctor(doc);
      setDoctorStep(2);
      return;
    }
    if (doctorStep === 2 && doctorOtp.length === 6 && selectedDoctor) {
      setActiveDoctor(selectedDoctor);
      setPortal('doctor');
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center bg-slate-50 p-4 lg:p-12 min-h-full overflow-y-auto">
      {/* Auth Card */}
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm space-y-6 shrink-0">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6 text-slate-700" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight font-display">Easy Life</h2>
            <p className="text-xs text-slate-500">ABHA Digital Health Platform</p>
          </div>
        </div>

        {!selectedRole && (
          <div className="space-y-4">
            <div className="text-center">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Select Portal</h3>
            </div>

            <button
              onClick={() => setSelectedRole('patient')}
              className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-2xl p-4 text-left flex items-center gap-4 transition-all hover:bg-slate-100/50 group"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-slate-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700 text-sm">General / Patient</span>
                  {patientPendingCount > 0 && (
                    <span className="bg-rose-500 text-white text-[9px] font-bold px-2 py-0.5 rounded-full">{patientPendingCount} pending</span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">Access your ABHA health vault and records</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              onClick={() => setSelectedRole('doctor')}
              className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-2xl p-4 text-left flex items-center gap-4 transition-all hover:bg-slate-100/50 group"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center shrink-0">
                <Stethoscope className="w-5 h-5 text-slate-600" />
              </div>
              <div className="flex-1">
                <span className="font-bold text-slate-700 text-sm">Doctor / Healthcare Professional</span>
                <p className="text-xs text-slate-500 mt-0.5">HPR login — view queue, records & upload lab results</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        )}

        {selectedRole === 'patient' && (
          <div className="space-y-4">
            <button onClick={() => { setSelectedRole(null); setStep(1); setLoginId(''); setOtp(''); }} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 mb-2 font-semibold">
              <X className="w-3.5 h-3.5" /> Back
            </button>

            <div className="space-y-1">
              <h3 className="font-bold text-slate-800 text-base">Patient Login</h3>
              <p className="text-xs text-slate-500">Mobile / ABHA ID Verification · Step {step} of 2</p>
            </div>

            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mobile Number or ABHA ID</label>
                  <input
                    type="text" value={loginId}
                    onChange={e => setLoginId(e.target.value)}
                    placeholder="e.g. 9876543210 or name@abdm"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-base font-bold tracking-wide focus:outline-none focus:ring-2 focus:ring-slate-400 bg-slate-50 focus:bg-white"
                  />
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-600 flex gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
                  <span>Enter your registered 10-digit mobile number or your ABHA ID. An OTP will be sent for login. If not registered, we will automatically set up a new ABHA account.</span>
                </div>
                <button
                  disabled={!loginId.trim()}
                  onClick={handlePatientLogin}
                  className="w-full bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all hover:bg-slate-900"
                >
                  Get OTP <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={async () => {
                    try {
                      const demoTxnId = await api.generateLoginOtp('aarav.mehta9012@abdm');
                      const data = await api.verifyLoginOtp(demoTxnId, '123456');
                      setPatient(data.profile);
                      setPortal('patient');
                    } catch (error: any) {
                      alert(error.message || 'Failed to login as Demo Patient.');
                    }
                  }}
                  className="w-full text-center text-xs text-slate-500 font-semibold hover:underline pt-1"
                >
                  Demo Quick Login (Aarav Mehta) →
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-xs text-slate-600">OTP sent to registered mobile number</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Enter 6-Digit OTP</label>
                  <input
                    type="text" maxLength={6} value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • • • •"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-xl font-bold tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-slate-400 focus:bg-white bg-slate-50"
                  />
                </div>
                <button
                  disabled={otp.length !== 6}
                  onClick={handlePatientLogin}
                  className="w-full bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all hover:bg-slate-900"
                >
                  Verify & Login <CheckCircle className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    try {
                      let data;
                      if (isRegistering) {
                        data = await api.enrolByAadhaar(txnId, '123456');
                      } else {
                        data = await api.verifyLoginOtp(txnId, '123456');
                      }
                      setPatient(data.profile);
                      setPortal('patient');
                    } catch (error: any) {
                      alert(error.message || 'OTP Verification failed.');
                    }
                  }}
                  className="w-full text-center text-xs text-slate-500 font-semibold hover:underline"
                >
                  Skip OTP (Demo →)
                </button>
              </div>
            )}
          </div>
        )}

        {selectedRole === 'doctor' && (
          <div className="space-y-4">
            <button onClick={() => { setSelectedRole(null); setDoctorStep(1); setHprId(''); setDoctorOtp(''); setSelectedDoctor(null); }} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 mb-2 font-semibold">
              <X className="w-3.5 h-3.5" /> Back
            </button>

            <div className="space-y-1">
              <h3 className="font-bold text-slate-800 text-base">Healthcare Professional Login</h3>
              <p className="text-xs text-slate-500">HPR ID Verification · Step {doctorStep} of 2</p>
            </div>

            {doctorStep === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">HPR ID (Healthcare Professional Registry)</label>
                  <input
                    type="text" value={hprId}
                    onChange={e => setHprId(e.target.value)}
                    placeholder="HPR-XX-XXXX-XXXX"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-sm font-bold tracking-wider focus:outline-none focus:ring-2 focus:ring-slate-400 bg-slate-50 focus:bg-white"
                  />
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-600 flex gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-slate-500" />
                  <span>Your HPR ID is your personal council-verified credential. An OTP will be sent to your registered mobile.</span>
                </div>
                <button
                  disabled={!hprId.trim()}
                  onClick={handleDoctorLogin}
                  className="w-full bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all hover:bg-slate-900"
                >
                  Get OTP <ArrowRight className="w-4 h-4" />
                </button>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <p className="text-[10px] text-slate-400 font-bold uppercase text-center">Demo Quick Login</p>
                  {DOCTORS.map(doc => {
                    const fac = FACILITIES.find(f => f.id === doc.facilityId);
                    return (
                      <button
                        key={doc.id}
                        onClick={() => { setActiveDoctor(doc); setPortal('doctor'); }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 transition-all text-left"
                      >
                        <Stethoscope className="w-4 h-4 text-slate-500 shrink-0" />
                        <div className="flex-1">
                          <span className="block text-xs font-semibold text-slate-800">{doc.name}</span>
                          <span className="block text-[10px] text-slate-400">{doc.specialty} · {fac?.name}</span>
                        </div>
                        <span className="text-[9px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 shrink-0">{doc.hprId}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {doctorStep === 2 && selectedDoctor && (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                  <Stethoscope className="w-5 h-5 text-slate-600 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-slate-800">{selectedDoctor.name}</p>
                    <p className="text-slate-500">{selectedDoctor.specialty} · {FACILITIES.find(f => f.id === selectedDoctor.facilityId)?.name}</p>
                    <p className="text-slate-400 font-mono mt-0.5">{selectedDoctor.hprId}</p>
                  </div>
                </div>

                <div className="text-center">
                  <p className="text-xs text-slate-600">OTP sent to <strong>{selectedDoctor.mobile.replace(/\d(?=\d{5})/g, '•').slice(0, -5) + selectedDoctor.mobile.slice(-5)}</strong></p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Enter 6-Digit OTP</label>
                  <input
                    type="text" maxLength={6} value={doctorOtp}
                    onChange={e => setDoctorOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="• • • • • •"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-xl font-bold tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-slate-400 focus:bg-white bg-slate-50"
                  />
                </div>
                <button
                  disabled={doctorOtp.length !== 6}
                  onClick={handleDoctorLogin}
                  className="w-full bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all hover:bg-slate-900"
                >
                  Verify & Login <CheckCircle className="w-4 h-4" />
                </button>
                <button onClick={() => { setActiveDoctor(selectedDoctor); setPortal('doctor'); }} className="w-full text-center text-xs text-slate-500 font-semibold hover:underline">
                  Skip OTP (Demo →)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════
// PATIENT PORTAL
// ═══════════════════════════════════════════════════════════════════════
const PatientPortal = ({ patient, medications, healthReports, appointments, certRequests, approveRequest, denyRequest, bookAppointment, logout, securityAlerts = [] }: any) => {
  const [tab, setTab] = useState<PatientTab>('dashboard');
  const [selectedReport, setSelectedReport] = useState<HealthReport | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [showSignModal, setShowSignModal] = useState<{ certId: number } | null>(null);
  const [pin, setPin] = useState('');

  // ── Prescription Scanner State ──
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<api.PrescriptionAnalysisResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Appointment booking state
  const [selFacility, setSelFacility] = useState(FACILITIES[0].id);
  const [selDoctor, setSelDoctor] = useState('');
  const [apptDate, setApptDate] = useState('2026-07-01');
  const [apptTime, setApptTime] = useState(TIME_SLOTS[0]);
  const [apptReason, setApptReason] = useState('');
  const [bookingDone, setBookingDone] = useState<string | null>(null);

  const pendingCerts = certRequests.filter((r: CertificateRequest) => r.status === 'pending');
  const myMedications = medications as Medication[];
  const activeMeds = myMedications.filter(m => m.status === 'active');
  const doctorsForFacility = DOCTORS.filter(d => d.facilityId === selFacility);
  const selDoctorObj = DOCTORS.find(d => d.id === selDoctor);

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selDoctor || !apptReason.trim()) { alert('Please select a doctor and enter a reason.'); return; }
    const facility = FACILITIES.find(f => f.id === selFacility)!;
    const doctor = DOCTORS.find(d => d.id === selDoctor)!;
    bookAppointment({
      patientId: patient.id, patientName: patient.name,
      facilityId: facility.id, facilityName: facility.name,
      doctorId: doctor.id, doctorName: doctor.name,
      specialty: doctor.specialty,
      date: apptDate, time: apptTime, reason: apptReason.trim(),
      status: 'confirmed', bookedAt: new Date().toLocaleString(),
    });
    setBookingDone(`Your appointment with ${doctor.name} on ${apptDate} at ${apptTime} has been confirmed. A health certificate request has been sent to the doctor automatically.`);
    setApptReason(''); setSelDoctor('');
  };

  const handleApprove = () => {
    if (!showSignModal) return;
    approveRequest(showSignModal.certId, pin);
    setShowSignModal(null); setPin('');
  };

  const navItems: { key: PatientTab; label: string; icon: any; badge?: number }[] = [
    { key: 'dashboard', label: 'Home', icon: Shield },
    { key: 'records', label: 'Records', icon: FileSpreadsheet },
    { key: 'book', label: 'Book', icon: Calendar },
    { key: 'consent', label: 'Consent', icon: Key, badge: pendingCerts.length },
    { key: 'scan', label: 'Scan Rx', icon: FlaskConical },
    { key: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-100 px-4 md:px-6 py-3 shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <p className="font-bold text-sm text-slate-800 font-display leading-none">Easy Life</p>
            <p className="text-[10px] text-teal-600 font-semibold">{patient.abhaAddress}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {pendingCerts.length > 0 && (
            <button onClick={() => setTab('consent')} className="relative p-2 rounded-full hover:bg-slate-100">
              <Bell className="w-5 h-5 text-slate-600" />
              <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-rose-500 rounded-full text-white text-[8px] font-bold flex items-center justify-center">{pendingCerts.length}</span>
            </button>
          )}
          <button onClick={logout} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-all">
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar */}
        <nav className="hidden md:flex flex-col w-56 border-r border-slate-100 bg-white p-4 gap-1 shrink-0">
          {navItems.map(({ key, label, icon: Icon, badge }) => (
            <button key={key} onClick={() => setTab(key)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all relative ${tab === key ? 'bg-teal-500 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Icon className="w-4 h-4" /> {label}
              {badge !== undefined && badge > 0 && (
                <span className="absolute right-3 w-5 h-5 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">{badge}</span>
              )}
            </button>
          ))}
          <div className="mt-auto pt-4 border-t border-slate-100 flex items-center gap-2">
            <img src="/john_doe_avatar.png" alt="avatar" className="w-9 h-9 rounded-xl object-cover border border-slate-200" />
            <div>
              <p className="text-xs font-bold text-slate-800">{patient.name}</p>
              <p className="text-[10px] text-slate-400">{patient.bloodType} · {patient.dob?.split('/')[2] || '1990'}</p>
            </div>
          </div>
        </nav>

        {/* Main content */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-20 md:pb-6">

          {/* ── DASHBOARD ── */}
          {tab === 'dashboard' && (
            <div className="max-w-3xl space-y-5">
              {/* Welcome hero */}
              <div className="bg-gradient-to-r from-slate-900 to-teal-900 rounded-3xl p-6 text-white relative overflow-hidden shadow-lg">
                <div className="absolute -top-10 -right-10 w-48 h-48 bg-teal-400/10 rounded-full" />
                <div className="relative">
                  <div className="flex items-center gap-4 mb-4">
                    <img src="/john_doe_avatar.png" alt="avatar" className="w-14 h-14 rounded-2xl object-cover border-2 border-teal-400/30 shadow-lg" />
                    <div>
                      <p className="text-xs text-teal-300 font-semibold">Good day,</p>
                      <h2 className="text-xl font-bold font-display">{patient.name}</h2>
                      <p className="text-[11px] text-slate-300 mt-0.5">{patient.abhaAddress}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={() => setTab('book')} className="bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md">
                      <Calendar className="w-3.5 h-3.5" /> Book Appointment
                    </button>
                    <button onClick={() => setTab('scan')} className="bg-purple-500 hover:bg-purple-400 text-white font-semibold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-md">
                      <FlaskConical className="w-3.5 h-3.5" /> Scan Prescription
                    </button>
                    <button onClick={() => setShowQR(true)} className="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all">
                      <Share2 className="w-3.5 h-3.5" /> Share ABHA QR
                    </button>
                  </div>
                </div>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Active Medications', value: activeMeds.length, icon: Pill, color: 'bg-sky-50 text-sky-600' },
                  { label: 'Health Reports', value: (healthReports as HealthReport[]).filter(r => r.patientId === patient.id).length, icon: FileText, color: 'bg-purple-50 text-purple-600' },
                  { label: 'Appointments', value: (appointments as Appointment[]).length, icon: Calendar, color: 'bg-emerald-50 text-emerald-600' },
                  { label: 'Pending Consents', value: pendingCerts.length, icon: Bell, color: pendingCerts.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-400' },
                ].map(({ label, value, icon: Icon, color }) => (
                  <div key={label} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center shrink-0`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold text-slate-400 uppercase">{label}</p>
                      <p className="text-lg font-bold text-slate-800">{value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pending alerts */}
              {pendingCerts.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-amber-600" />
                    <div>
                      <p className="font-semibold text-amber-900 text-sm">{pendingCerts.length} Certificate Access Request{pendingCerts.length > 1 ? 's' : ''} Pending</p>
                      <p className="text-[11px] text-amber-700 mt-0.5">Doctors await your signature to access health data</p>
                    </div>
                  </div>
                  <button onClick={() => setTab('consent')} className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shrink-0">
                    Review
                  </button>
                </div>
              )}

              {/* Active medications quick view */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Pill className="w-4 h-4" /> Ongoing Medications ({activeMeds.length})
                </h4>
                <div className="grid gap-3">
                  {activeMeds.map(med => (
                    <div key={med.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-xs shrink-0">Rx</div>
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{med.medicine}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{med.dosage} · {med.frequency}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{med.doctor} · Since {med.startDate}</p>
                        </div>
                      </div>
                      <span className="text-[10px] bg-sky-50 text-sky-700 border border-sky-100 font-semibold px-2.5 py-0.5 rounded-full shrink-0">Active</span>
                    </div>
                  ))}
                  {activeMeds.length === 0 && (
                    <div className="text-center text-slate-400 py-6 border border-dashed border-slate-200 rounded-2xl">
                      <Pill className="w-6 h-6 mx-auto text-slate-300 mb-1" />
                      <p className="text-xs text-slate-500">No active medications</p>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Security & Privacy Feed ── */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4" /> Privacy Activity Log
                  <span className="ml-auto text-[9px] font-semibold bg-rose-50 text-rose-600 border border-rose-100 px-2 py-0.5 rounded-full">
                    {securityAlerts.length} event{securityAlerts.length !== 1 ? 's' : ''}
                  </span>
                </h4>
                <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-lg">
                  {/* Header bar */}
                  <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-800 bg-slate-900">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Live Access Monitor · ABHA Secure</span>
                  </div>
                  {/* Log entries */}
                  <div className="divide-y divide-slate-800/60 max-h-60 overflow-y-auto">
                    {securityAlerts.length === 0 ? (
                      <div className="px-4 py-6 text-center">
                        <Shield className="w-6 h-6 text-slate-600 mx-auto mb-1" />
                        <p className="text-xs text-slate-500">No access events recorded yet</p>
                      </div>
                    ) : (
                      [...securityAlerts].reverse().map((alert: any, idx: number) => {
                        const isBlocked = alert.message?.toLowerCase().includes('unauthorized') || alert.message?.toLowerCase().includes('blocked') || alert.message?.toLowerCase().includes('denied') || alert.message?.toLowerCase().includes('warning');
                        const isBot = alert.channel === 'SMS Bot';
                        const isAI = alert.channel === 'Doctor Portal' && alert.message?.toLowerCase().includes('summary');
                        const isCert = alert.channel === 'Doctor Portal' && !isAI;
                        const ts = isNaN(Date.parse(alert.timestamp)) ? new Date() : new Date(alert.timestamp);
                        return (
                          <div key={idx} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-900/50 transition-colors">
                            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              isBlocked ? 'bg-rose-900/50 text-rose-400' :
                              isAI ? 'bg-purple-900/50 text-purple-400' :
                              isCert ? 'bg-amber-900/50 text-amber-400' :
                              'bg-emerald-900/50 text-emerald-400'
                            }`}>
                              {isBlocked ? <Ban className="w-3.5 h-3.5" /> :
                               isAI ? <Brain className="w-3.5 h-3.5" /> :
                               isCert ? <Eye className="w-3.5 h-3.5" /> :
                               isBot ? <Smartphone className="w-3.5 h-3.5" /> :
                               <Activity className="w-3.5 h-3.5" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`text-[11px] font-semibold leading-snug ${
                                isBlocked ? 'text-rose-300' :
                                isAI ? 'text-purple-300' :
                                isCert ? 'text-amber-300' :
                                'text-emerald-300'
                              }`}>{alert.message}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                  isBlocked ? 'bg-rose-900/60 text-rose-400' :
                                  isAI ? 'bg-purple-900/60 text-purple-400' :
                                  isCert ? 'bg-amber-900/60 text-amber-400' :
                                  'bg-emerald-900/60 text-emerald-400'
                                }`}>
                                  {isBlocked ? 'BLOCKED' : isAI ? 'AI SUMMARY' : isCert ? 'CERT VIEW' : 'SMS BOT'}
                                </span>
                                <span className="text-[9px] text-slate-600 flex items-center gap-1">
                                  <Clock className="w-2.5 h-2.5" />
                                  {ts.toLocaleString('en-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' })}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {securityAlerts.length > 0 && (
                    <div className="px-4 py-2 border-t border-slate-800 bg-slate-900 flex items-center justify-between">
                      <span className="text-[9px] text-slate-500">End-to-end encrypted · HMAC-SHA256</span>
                      <span className="text-[9px] text-emerald-500 font-semibold flex items-center gap-1"><Lock className="w-2.5 h-2.5" /> Secured</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── RECORDS ── */}
          {tab === 'records' && (
            <div className="max-w-2xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">My Health Records</h3>
                <p className="text-xs text-slate-500 mt-1">All reports and prescriptions — updated in real-time by doctors and labs</p>
              </div>

              {/* Medications */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2"><Pill className="w-4 h-4" /> Medications</h4>
                <div className="space-y-2">
                  {(medications as Medication[]).map(med => (
                    <div key={med.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${med.status === 'active' ? 'bg-sky-50 text-sky-600' : 'bg-slate-100 text-slate-400'}`}>Rx</div>
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{med.medicine}</p>
                          <p className="text-[11px] text-slate-500">{med.dosage} · {med.frequency}</p>
                          <p className="text-[10px] text-slate-400">{med.doctor}</p>
                        </div>
                      </div>
                      <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${med.status === 'active' ? 'bg-sky-50 text-sky-700 border-sky-100' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                        {med.status === 'active' ? 'Active' : 'Completed'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Health Reports */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2"><FileText className="w-4 h-4" /> Lab & Doctor Reports</h4>
                <div className="space-y-2">
                  {(healthReports as HealthReport[]).filter(r => r.patientId === patient.id).map(report => (
                    <button
                      key={report.id}
                      onClick={() => setSelectedReport(report)}
                      className="w-full bg-white border border-slate-200 hover:border-slate-300 rounded-2xl p-4 flex items-center justify-between shadow-sm text-left transition-all hover:shadow-md"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${report.type === 'Lab' ? 'bg-purple-50 text-purple-600' : report.type === 'Doctor' ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600'}`}>
                          {report.type === 'Lab' ? 'Lab' : report.type === 'Doctor' ? 'Dr.' : 'Rx'}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{report.title}</p>
                          <p className="text-[11px] text-slate-500">{report.from} · {report.date}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {report.status && (
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${report.status === 'Normal' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-teal-50 text-teal-700 border-teal-100'}`}>
                            {report.status}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>
                  ))}
                  {(healthReports as HealthReport[]).filter(r => r.patientId === patient.id).length === 0 && (
                    <div className="text-center text-slate-400 py-10 border border-dashed border-slate-200 rounded-2xl">
                      <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-semibold text-slate-600">No reports yet</p>
                      <p className="text-xs mt-1">Reports from labs and doctors will appear here</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── BOOK APPOINTMENT ── */}
          {tab === 'book' && (
            <div className="max-w-xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">Book Appointment</h3>
                <p className="text-xs text-slate-500 mt-1">When confirmed, an automatic health certificate request is sent to your doctor for review.</p>
              </div>

              {bookingDone ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-8 text-center space-y-4">
                  <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-8 h-8 text-emerald-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-emerald-900 text-lg">Appointment Confirmed!</h4>
                    <p className="text-sm text-emerald-700 mt-2 leading-relaxed">{bookingDone}</p>
                  </div>
                  <div className="flex gap-3 justify-center">
                    <button onClick={() => { setBookingDone(null); setTab('consent'); }} className="bg-emerald-600 text-white font-semibold px-5 py-2.5 rounded-xl text-sm hover:bg-emerald-700">
                      Review Consent Request
                    </button>
                    <button onClick={() => setBookingDone(null)} className="bg-white border border-emerald-300 text-emerald-700 font-semibold px-5 py-2.5 rounded-xl text-sm hover:bg-emerald-50">
                      Book Another
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBook} className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 space-y-4 shadow-sm">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Hospital / Clinic (Facility)</label>
                    <select value={selFacility} onChange={e => { setSelFacility(e.target.value); setSelDoctor(''); }}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white">
                      {FACILITIES.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Doctor / Speciality</label>
                    <select value={selDoctor} onChange={e => setSelDoctor(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white">
                      <option value="">-- Choose Doctor --</option>
                      {doctorsForFacility.map(d => <option key={d.id} value={d.id}>{d.name} ({d.specialty})</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">Date</label>
                      <input type="date" value={apptDate} onChange={e => setApptDate(e.target.value)}
                        className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">Time Slot</label>
                      <select value={apptTime} onChange={e => setApptTime(e.target.value)}
                        className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white">
                        {TIME_SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Reason / Symptoms</label>
                    <textarea value={apptReason} onChange={e => setApptReason(e.target.value)}
                      rows={3} placeholder="e.g. Regular BP check and diabetes review..."
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
                  </div>
                  {selDoctorObj && (
                    <div className="bg-teal-50 border border-teal-100 rounded-xl p-3.5 text-xs text-teal-800 flex gap-2">
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-teal-600" />
                      <span>Upon booking, a <strong>health certificate request</strong> will be automatically sent to <strong>{selDoctorObj.name}</strong>. You'll need to approve it in the Consent tab for them to view your health data.</span>
                    </div>
                  )}
                  <button type="submit" className="w-full bg-teal-600 hover:bg-teal-700 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow">
                    <Calendar className="w-4 h-4" /> Confirm Appointment
                  </button>
                </form>
              )}

              {/* Booked appointments */}
              {(appointments as Appointment[]).length > 0 && (
                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">My Appointments</h4>
                  {(appointments as Appointment[]).map(appt => {
                    const cert = (certRequests as CertificateRequest[]).find(r => r.id === appt.certificateRequestId);
                    return (
                      <div key={appt.id} className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-bold text-slate-800 text-sm">{appt.doctorName}</p>
                            <p className="text-[11px] text-slate-500">{appt.specialty} · {appt.facilityName}</p>
                            <p className="text-xs font-semibold text-teal-600 mt-1">{appt.date} @ {appt.time}</p>
                          </div>
                          <span className="text-[10px] bg-emerald-50 text-emerald-700 font-semibold px-2.5 py-0.5 rounded-full border border-emerald-100">Confirmed</span>
                        </div>
                        {cert && (
                          <div className={`mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] ${cert.status === 'pending' ? 'text-amber-700' : cert.status === 'approved' ? 'text-emerald-700' : 'text-red-600'}`}>
                            <div className="flex items-center gap-1.5">
                              <Key className="w-3.5 h-3.5" />
                              <span className="font-semibold">Certificate: {cert.status.charAt(0).toUpperCase() + cert.status.slice(1)}</span>
                            </div>
                            {cert.status === 'pending' && (
                              <button onClick={() => setTab('consent')} className="bg-amber-100 text-amber-700 font-semibold px-2 py-0.5 rounded text-[10px]">Approve →</button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── CONSENT CENTER ── */}
          {tab === 'consent' && (
            <div className="max-w-2xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">Consent Center</h3>
                <p className="text-xs text-slate-500 mt-1">Control which providers can access your health records and for how long.</p>
              </div>

              {(certRequests as CertificateRequest[]).length === 0 && (
                <div className="text-center py-16 text-slate-400">
                  <Key className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                  <p className="font-semibold text-slate-600">No consent requests</p>
                  <p className="text-xs mt-1">When you book appointments or providers request access, it will appear here</p>
                </div>
              )}

              {(certRequests as CertificateRequest[]).map(req => (
                <div key={req.id} className={`bg-white border rounded-3xl p-5 shadow-sm relative overflow-hidden transition-all ${req.status === 'pending' ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200'}`}>
                  <div className={`absolute top-0 left-0 right-0 h-1 ${req.status === 'pending' ? 'bg-amber-400' : req.status === 'approved' ? 'bg-emerald-500' : 'bg-red-400'}`} />

                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 text-sm">{req.facilityName}</p>
                        <p className="text-[11px] text-slate-500">Doctor: {req.doctorName} · {req.requestedAt}</p>
                      </div>
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${req.status === 'pending' ? 'bg-amber-50 text-amber-700 border-amber-200' : req.status === 'approved' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                      {req.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-700 mb-3 leading-relaxed">
                    <span className="font-semibold text-slate-500 block mb-0.5">Purpose:</span>
                    {req.purpose}
                  </div>

                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mb-1.5">Requested Health Data</p>
                    <div className="flex flex-wrap gap-1.5">
                      {req.dataRequested.map(f => (
                        <span key={f} className="text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-100 px-2 py-0.5 rounded">{f}</span>
                      ))}
                    </div>
                  </div>

                  {req.status === 'pending' && (
                    <div className="flex gap-2 mt-4">
                      <button onClick={() => setShowSignModal({ certId: req.id })} className="flex-1 bg-teal-600 hover:bg-teal-700 text-white font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow">
                        <Key className="w-3.5 h-3.5" /> Approve & Sign
                      </button>
                      <button onClick={() => denyRequest(req.id)} className="bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center gap-1">
                        <Ban className="w-3.5 h-3.5" /> Deny
                      </button>
                    </div>
                  )}

                  {req.status === 'approved' && (
                    <p className="text-[11px] text-emerald-600 mt-3 font-semibold flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> Approved · Expires {req.expiresAt} · Hash: {req.signatureHash}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ── PROFILE ── */}
          {tab === 'profile' && (
            <div className="max-w-xl space-y-5">
              {/* Official ABHA Card */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden relative">
                <div className="absolute top-0 left-0 right-0 h-2 flex">
                  <div className="flex-1 bg-orange-500" /><div className="flex-1 bg-white border-x border-slate-100" /><div className="flex-1 bg-green-600" />
                </div>
                <div className="p-6 pt-8">
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-2">
                      <Shield className="w-6 h-6 text-teal-600" />
                      <div>
                        <p className="text-[8px] text-slate-400 uppercase tracking-widest">Government of India</p>
                        <p className="text-xs font-extrabold text-slate-800 font-display">National Health Authority</p>
                      </div>
                    </div>
                    <span className="bg-sky-50 text-sky-700 text-[9px] font-bold px-2 py-0.5 rounded border border-sky-100">ABHA CARD</span>
                  </div>

                  <div className="flex gap-4">
                    <div className="relative">
                      <img src="/john_doe_avatar.png" alt="avatar" className="w-24 h-28 object-cover rounded-xl border border-slate-200 shadow" />
                      <div className="absolute -bottom-1 -right-1 bg-emerald-500 p-0.5 rounded-full border border-white">
                        <CheckCircle className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>

                    <div className="flex-1 space-y-2 text-xs">
                      <div>
                        <p className="text-[9px] text-slate-400 uppercase">Full Name</p>
                        <p className="font-bold text-slate-800 text-sm">{patient.name}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                        <div><p className="text-[9px] text-slate-400 uppercase">ABHA Address</p><p className="font-semibold text-slate-700">{patient.abhaAddress}</p></div>
                        <div><p className="text-[9px] text-slate-400 uppercase">ABHA Number</p><p className="font-semibold text-slate-700">{patient.id}</p></div>
                        <div><p className="text-[9px] text-slate-400 uppercase">Gender</p><p className="font-semibold text-slate-700">{patient.gender}</p></div>
                        <div><p className="text-[9px] text-slate-400 uppercase">Year of Birth</p><p className="font-semibold text-slate-700">{patient.dob.split('/')[2]}</p></div>
                        <div><p className="text-[9px] text-slate-400 uppercase">Blood Group</p><p className="font-semibold text-rose-600">{patient.bloodType}</p></div>
                        <div><p className="text-[9px] text-slate-400 uppercase">Mobile</p><p className="font-semibold text-slate-700">{patient.mobile}</p></div>
                      </div>
                    </div>

                    <button onClick={() => setShowQR(true)} className="border border-slate-200 p-1.5 rounded-xl hover:scale-105 transition-transform self-start">
                      <QRCodeSVG value={`ABHA:${patient.id}`} size={64} />
                      <p className="text-[8px] text-center text-slate-400 mt-0.5 font-bold">Zoom</p>
                    </button>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <div className="grid grid-cols-1 gap-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Allergies</span>
                        <span className="font-semibold text-rose-600">{patient.allergies}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Conditions</span>
                        <span className="font-semibold text-slate-700">{patient.conditions}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Insurance</span>
                        <span className="font-semibold text-slate-700">{patient.insurance?.join(', ') || 'None'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
                    <div className="flex items-center gap-1"><Shield className="w-3.5 h-3.5 text-emerald-500" /> ABDM Verified Identity</div>
                    <span>Easy Life Secure Vault</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => alert('PDF download mocked!')} className="flex-1 bg-white border border-slate-300 hover:border-slate-400 text-slate-700 font-semibold py-3 rounded-xl text-xs flex items-center justify-center gap-1.5">
                  <Download className="w-4 h-4" /> Download Card
                </button>
                <button onClick={() => setShowQR(true)} className="flex-1 bg-white border border-slate-300 hover:border-slate-400 text-slate-700 font-semibold py-3 rounded-xl text-xs flex items-center justify-center gap-1.5">
                  <Share2 className="w-4 h-4" /> Share QR Code
                </button>
              </div>
            </div>
          )}

          {/* ── PRESCRIPTION SCANNER ── */}
          {tab === 'scan' && (() => {
            const severityConfig: Record<string, { bg: string; border: string; badge: string; dot: string }> = {
              Major:    { bg: 'bg-rose-50',   border: 'border-rose-200',   badge: 'bg-rose-100 text-rose-700',   dot: 'bg-rose-500' },
              Moderate: { bg: 'bg-amber-50',  border: 'border-amber-200',  badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
              Minor:    { bg: 'bg-sky-50',    border: 'border-sky-200',    badge: 'bg-sky-100 text-sky-700',     dot: 'bg-sky-400' },
              Unknown:  { bg: 'bg-slate-50',  border: 'border-slate-200',  badge: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
            };
            const handleFileChange = (file: File) => {
              setScanFile(file);
              setScanResult(null);
              setScanError(null);
              const reader = new FileReader();
              reader.onload = (e) => setScanPreview(e.target?.result as string);
              reader.readAsDataURL(file);
            };
            const runAnalysis = async (demo = false) => {
              setScanLoading(true);
              setScanError(null);
              setScanResult(null);
              try {
                const result = await api.analyzePrescription(demo ? undefined : scanPreview ?? undefined, demo);
                setScanResult(result);
              } catch (err: any) {
                setScanError(err.message || 'Analysis failed. Please try again.');
              } finally {
                setScanLoading(false);
              }
            };
            const majorCount = scanResult?.interactions.filter(i => i.severity === 'Major').length ?? 0;
            const modCount   = scanResult?.interactions.filter(i => i.severity === 'Moderate').length ?? 0;
            return (
              <div className="max-w-3xl space-y-5">
                {/* Hero */}
                <div className="bg-gradient-to-r from-purple-900 to-indigo-900 rounded-3xl p-6 text-white relative overflow-hidden shadow-lg">
                  <div className="absolute -top-8 -right-8 w-40 h-40 bg-purple-400/10 rounded-full" />
                  <div className="relative">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 bg-purple-500/30 rounded-2xl flex items-center justify-center">
                        <FlaskConical className="w-5 h-5 text-purple-200" />
                      </div>
                      <div>
                        <h2 className="text-lg font-bold font-display">Prescription Scanner</h2>
                        <p className="text-purple-200 text-xs">AI-powered drug interaction checker</p>
                      </div>
                    </div>
                    <p className="text-purple-100/80 text-xs leading-relaxed">
                      Upload a prescription → AI extracts drug names → RxNorm normalizes generics → DDInter checks interactions → plain-language safety report.
                    </p>
                  </div>
                </div>
                {/* Upload */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                    <Upload className="w-4 h-4 text-purple-500" /> Upload Prescription Image
                  </h3>
                  <label htmlFor="rx-upload" className={`block border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${scanPreview ? 'border-purple-300 bg-purple-50' : 'border-slate-200 hover:border-purple-300 hover:bg-purple-50/50'}`}>
                    {scanPreview ? (
                      <div className="space-y-3">
                        <img src={scanPreview} alt="Prescription preview" className="max-h-48 mx-auto rounded-xl object-contain shadow-md" />
                        <p className="text-xs text-purple-600 font-semibold">{scanFile?.name} · Click to change</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center mx-auto">
                          <Upload className="w-6 h-6 text-purple-400" />
                        </div>
                        <p className="text-sm font-semibold text-slate-600">Drop prescription image here</p>
                        <p className="text-xs text-slate-400">JPG, PNG, WEBP · Max 10 MB</p>
                      </div>
                    )}
                    <input id="rx-upload" type="file" accept="image/*" className="hidden" onChange={e => { if (e.target.files?.[0]) handleFileChange(e.target.files[0]); }} />
                  </label>
                  <div className="flex gap-3 mt-4">
                    <button id="btn-analyze-rx" onClick={() => runAnalysis(false)} disabled={!scanPreview || scanLoading}
                      className="flex-1 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition-all shadow-md">
                      {scanLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                      {scanLoading ? 'Analyzing…' : 'Analyze Prescription'}
                    </button>
                    <button id="btn-demo-rx" onClick={() => runAnalysis(true)} disabled={scanLoading}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-semibold rounded-xl text-sm flex items-center gap-2 transition-all">
                      <Zap className="w-4 h-4 text-amber-500" /> Demo
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2 text-center">No image? Tap <strong>Demo</strong> to run a sample analysis instantly.</p>
                </div>
                {/* Pipeline loading */}
                {scanLoading && (
                  <div className="bg-white border border-purple-100 rounded-2xl p-5 shadow-sm">
                    <p className="text-xs font-bold text-slate-700 mb-3">Processing pipeline…</p>
                    {([
                      { label: 'Vision LLM — extracting drug names from image', icon: Eye },
                      { label: 'RxNorm — normalising to generic ingredients', icon: RefreshCw },
                      { label: 'DDInter — checking local interaction database', icon: FlaskConical },
                      { label: 'OpenFDA — fallback lookup for unmatched pairs', icon: Brain },
                      { label: 'LLM Explainer — generating patient-friendly report', icon: FileText },
                    ] as { label: string; icon: any }[]).map(({ label, icon: Icon }, i) => (
                      <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0">
                        <div className="w-7 h-7 bg-purple-100 rounded-lg flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5 text-purple-600 animate-pulse" />
                        </div>
                        <p className="text-xs text-slate-600">{label}</p>
                      </div>
                    ))}
                  </div>
                )}
                {/* Error */}
                {scanError && (
                  <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                    <p className="text-sm text-rose-700">{scanError}</p>
                  </div>
                )}
                {/* Results */}
                {scanResult && (
                  <div className="space-y-4">
                    {/* Summary bar */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-emerald-500" />
                        <span className="text-sm font-bold text-slate-800">Analysis Complete</span>
                      </div>
                      <div className="flex gap-2 ml-auto flex-wrap">
                        <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-semibold">{scanResult.drugs.length} drugs detected</span>
                        {majorCount > 0 && <span className="px-3 py-1 bg-rose-100 text-rose-700 rounded-full text-xs font-bold">{majorCount} Major ⚠️</span>}
                        {modCount > 0 && <span className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-semibold">{modCount} Moderate</span>}
                        {scanResult.interactions.length === 0 && <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-semibold">✓ No interactions</span>}
                      </div>
                    </div>
                    {/* Detected drugs */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                        <Pill className="w-4 h-4 text-indigo-500" /> Detected Medications
                      </h3>
                      <div className="space-y-2">
                        {scanResult.drugs.map(drug => (
                          <div key={drug} className="flex items-center justify-between bg-slate-50 rounded-xl px-3 py-2">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 bg-indigo-400 rounded-full" />
                              <span className="text-sm font-semibold text-slate-700">{drug}</span>
                            </div>
                            {scanResult.genericNames[drug] && scanResult.genericNames[drug] !== drug.toLowerCase() && (
                              <span className="text-xs text-slate-400 font-mono bg-white border border-slate-200 px-2 py-0.5 rounded-lg">→ {scanResult.genericNames[drug]}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    {/* Interactions */}
                    {scanResult.interactions.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-500" /> Drug Interactions Found
                        </h3>
                        <div className="space-y-3">
                          {scanResult.interactions.map((ix, i) => {
                            const cfg = severityConfig[ix.severity] || severityConfig.Unknown;
                            return (
                              <div key={i} className={`rounded-2xl border p-4 ${cfg.bg} ${cfg.border}`}>
                                <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <div className={`w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
                                    <span className="font-bold text-sm text-slate-800 capitalize">{ix.drug_a} + {ix.drug_b}</span>
                                  </div>
                                  <div className="flex gap-2">
                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${cfg.badge}`}>{ix.severity}</span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/80 text-slate-500 border border-slate-200">{ix.source}</span>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-700 leading-relaxed mb-2">{ix.description}</p>
                                <div className="flex items-start gap-2 bg-white/60 rounded-xl p-2.5">
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                  <p className="text-xs text-slate-600 leading-relaxed font-medium">{ix.management}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {/* Plain-language explanation */}
                    <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl p-5 shadow-sm">
                      <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                        <Brain className="w-4 h-4 text-indigo-500" /> AI Safety Explanation
                        <span className="ml-auto text-[10px] font-semibold text-indigo-400 bg-indigo-100 px-2 py-0.5 rounded-full">Gemini</span>
                      </h3>
                      <div className="bg-white/80 rounded-xl p-4 border border-indigo-100">
                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{scanResult.explanation}</p>
                      </div>
                      <p className="text-[10px] text-indigo-400 mt-2">⚕️ For awareness only. Always consult your doctor or pharmacist before changing medications.</p>
                    </div>
                    {/* Raw OCR */}
                    <details className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
                      <summary className="text-xs font-semibold text-slate-500 cursor-pointer select-none flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5" /> View raw OCR text
                      </summary>
                      <pre className="mt-3 text-[11px] text-slate-600 font-mono whitespace-pre-wrap bg-slate-50 rounded-xl p-3 leading-relaxed">{scanResult.rawText}</pre>
                    </details>
                  </div>
                )}
              </div>
            );
          })()}

        </div>
      </div>

      {/* Mobile bottom nav */}

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 py-2 px-4 flex justify-around z-50">
        {navItems.map(({ key, label, icon: Icon, badge }) => (
          <button key={key} onClick={() => setTab(key)} className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${tab === key ? 'text-teal-600' : 'text-slate-400'} relative`}>
            <Icon className="w-5 h-5" />
            {label}
            {badge !== undefined && badge > 0 && <span className="absolute -top-1 right-0 w-4 h-4 bg-rose-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center">{badge}</span>}
          </button>
        ))}
      </nav>

      {/* Report Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className={`px-5 py-4 flex justify-between items-center ${selectedReport.type === 'Lab' ? 'bg-purple-600' : 'bg-blue-600'} text-white`}>
              <div className="flex items-center gap-2">
                {selectedReport.type === 'Lab' ? <FlaskConical className="w-5 h-5" /> : <Stethoscope className="w-5 h-5" />}
                <span className="font-bold text-sm">{selectedReport.type} Report</span>
              </div>
              <button onClick={() => setSelectedReport(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <h4 className="font-bold text-slate-800 text-lg">{selectedReport.title}</h4>
              <div className="flex gap-4 text-xs text-slate-500">
                <span>From: <strong className="text-slate-700">{selectedReport.from}</strong></span>
                <span>Date: <strong className="text-slate-700">{selectedReport.date}</strong></span>
              </div>
              {selectedReport.details && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-1.5">Test Results</p>
                  <p className="text-sm font-semibold text-slate-800">{selectedReport.details}</p>
                </div>
              )}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1.5">Clinical Notes</p>
                <p className="text-sm text-slate-700 leading-relaxed italic">"{selectedReport.content}"</p>
              </div>
              {selectedReport.status && (
                <div className="flex justify-center">
                  <span className={`text-sm font-bold px-4 py-1.5 rounded-full border ${selectedReport.status === 'Normal' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-teal-50 text-teal-700 border-teal-200'}`}>
                    Status: {selectedReport.status}
                  </span>
                </div>
              )}
            </div>
            <div className="px-5 py-4 border-t border-slate-100">
              <button onClick={() => setSelectedReport(null)} className="w-full bg-teal-600 text-white font-semibold py-2.5 rounded-xl text-sm hover:bg-teal-700">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* PIN Sign Modal */}
      {showSignModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xs w-full shadow-2xl p-6 space-y-5 text-center">
            <div className="w-14 h-14 bg-teal-50 rounded-full flex items-center justify-center mx-auto">
              <Key className="w-7 h-7 text-teal-600" />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-lg">Sign with ABHA PIN</h4>
              <p className="text-xs text-slate-500 mt-1">Enter your 4-digit security PIN to authorize this consent</p>
            </div>
            <input
              type="password" maxLength={4} value={pin}
              onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="• • • •"
              className="w-full border border-slate-300 rounded-xl py-3 text-center text-2xl font-bold tracking-[0.5em] focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <div className="flex gap-2">
              <button
                disabled={pin.length !== 4}
                onClick={handleApprove}
                className="flex-1 bg-teal-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-2.5 rounded-xl text-sm hover:bg-teal-700"
              >
                Confirm
              </button>
              <button onClick={() => { setShowSignModal(null); setPin(''); }} className="bg-slate-100 text-slate-600 font-semibold px-4 py-2.5 rounded-xl text-sm">
                Cancel
              </button>
            </div>
            <p className="text-[10px] text-slate-400">Demo: Enter any 4 digits</p>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {showQR && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-xs w-full shadow-2xl p-6 space-y-4 text-center">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-800">ABHA QR Code</span>
              <button onClick={() => setShowQR(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <div className="flex justify-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <QRCodeSVG value={`ABHA:${patient.id}:${patient.name}`} size={200} />
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">Scan at any ABDM-registered hospital counter for instant registration and record sharing.</p>
          </div>
        </div>
      )}
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════════════
// HOSPITAL PORTAL
// ═══════════════════════════════════════════════════════════════════════
const DoctorPortal = ({ doctor, facility, medications, healthReports, appointments, certRequests, addHealthReport, logout }: any) => {
  const [tab, setTab] = useState<DoctorTab>('appointments');
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [showCertModal, setShowCertModal] = useState<CertificateRequest | null>(null);
  const [reportText, setReportText] = useState('');
  const [reportType, setReportType] = useState('Doctor');
  const [reportTitle, setReportTitle] = useState('');
  const [prescLines, setPrescLines] = useState('');
  const [sentSuccess, setSentSuccess] = useState(false);

  const [patientsList, setPatientsList] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  // Summary state variables
  const [summaryPatientId, setSummaryPatientId] = useState('');
  const [summaryMonth, setSummaryMonth] = useState(new Date().getMonth() + 1);
  const [summaryYear, setSummaryYear] = useState(new Date().getFullYear());
  const [summaryResult, setSummaryResult] = useState<string | null>(null);
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const myAppointments = (appointments as Appointment[]).filter(a => a.doctorId === doctor.id);

  const getCert = (appt: Appointment) => (certRequests as CertificateRequest[]).find(r => r.id === appt.certificateRequestId);

  const [selectedTest, setSelectedTest] = useState('');
  const [testResult, setTestResult] = useState('');
  const [testDetails, setTestDetails] = useState('');
  const [testNotes, setTestNotes] = useState('');
  const [testStatus, setTestStatus] = useState('Normal');

  useEffect(() => {
    const loadPatients = async () => {
      try {
        const list = await api.fetchPatients();
        setPatientsList(list);
      } catch (err) {
        console.error("Failed to load patients list:", err);
      }
    };
    loadPatients();
  }, []);

  useEffect(() => {
    // Clear all fields on tab change to keep input fresh
    setReportText('');
    setReportTitle('');
    setPrescLines('');
    setSelectedTest('');
    setTestResult('');
    setTestDetails('');
    setTestNotes('');
    setTestStatus('Normal');
    
    // Clear summary results
    setSummaryResult(null);
    setSummaryError(null);
    
    if (tab !== 'send-report' && tab !== 'upload-lab') {
      setSelectedAppt(null);
    }

    if (!selectedAppt) {
      setSelectedPatient(null);
      setSearchQuery('');
    }
  }, [tab]);

  useEffect(() => {
    if (selectedAppt) {
      const match = patientsList.find(p => p.id === selectedAppt.patientId);
      if (match) {
        setSelectedPatient(match);
        setSearchQuery(`${match.name} (${match.id})`);
      } else {
        const tempPatient = {
          id: selectedAppt.patientId,
          name: selectedAppt.patientName,
          abhaAddress: '',
          dob: '',
          gender: '',
          bloodType: '',
          mobile: '',
          allergies: '',
          conditions: '',
          insurance: []
        };
        setSelectedPatient(tempPatient);
        setSearchQuery(`${selectedAppt.patientName} (${selectedAppt.patientId})`);
      }
    }
  }, [selectedAppt, patientsList]);

  const handleSendReport = () => {
    if (!selectedPatient) { alert('Please select a patient first.'); return; }
    if (!reportTitle.trim() || !reportText.trim()) { alert('Please fill in all fields.'); return; }
    addHealthReport({
      type: reportType as any,
      title: reportTitle.trim(),
      from: doctor.name,
      date: new Date().toLocaleDateString(),
      content: reportText.trim(),
      details: prescLines.trim() || undefined,
      patientId: selectedPatient.id,
    });
    setReportText(''); setReportTitle(''); setPrescLines('');
    setSentSuccess(true);
    setTimeout(() => setSentSuccess(false), 4000);
  };

  const handleUploadLab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) { alert('Please select a patient first.'); return; }
    if (!selectedTest || !testResult.trim()) { alert('Please fill in all required fields.'); return; }
    addHealthReport({
      type: 'Lab',
      title: selectedTest,
      from: facility.name,
      date: new Date().toLocaleDateString(),
      content: testNotes.trim() || 'Test completed. Results reviewed by facility laboratory.',
      details: testDetails.trim() || undefined,
      patientId: selectedPatient.id,
      status: testStatus,
    });
    setSelectedTest(''); setTestResult(''); setTestDetails(''); setTestNotes('');
    setSentSuccess(true);
    setTimeout(() => setSentSuccess(false), 4000);
  };

  const handleGenerateSummary = async () => {
    if (!summaryPatientId) { alert('Please select a patient.'); return; }
    setIsGeneratingSummary(true);
    setSummaryError(null);
    setSummaryResult(null);
    try {
      const res = await api.fetchPatientSummary(summaryPatientId, summaryMonth, summaryYear, doctor.name);
      setSummaryResult(res.summary);
    } catch (err: any) {
      setSummaryError(err.message || 'Failed to generate summary.');
    } finally {
      setIsGeneratingSummary(false);
    }
  };

  const approvedPatients = React.useMemo(() => {
    const approvedIds = new Set(
      (certRequests as CertificateRequest[])
        .filter(r => r.doctorId === doctor.id && r.status === 'approved')
        .map(r => r.patientId)
    );
    
    return Array.from(approvedIds).map(id => {
      const p = patientsList.find(p => p.id === id);
      if (p) return p;
      const r = (certRequests as CertificateRequest[]).find(req => req.patientId === id);
      return {
        id,
        name: r?.patientName || 'Unknown Patient',
        abhaAddress: '',
        dob: '',
        gender: '',
        bloodType: '',
        mobile: '',
        allergies: '',
        conditions: '',
        insurance: []
      };
    });
  }, [certRequests, doctor.id, patientsList]);

  const modalPatient = showCertModal ? (patientsList.find(p => p.id === showCertModal.patientId) || {
    name: showCertModal.patientName,
    bloodType: 'N/A',
    allergies: 'Awaiting consent...',
    conditions: 'Awaiting consent...',
  }) : null;

  const renderBoldText = (text: string) => {
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        return <strong key={index} className="font-semibold text-slate-800">{part}</strong>;
      }
      return part;
    });
  };

  const renderMarkdown = (md: string) => {
    return md.split('\n').map((line, i) => {
      if (line.startsWith('### ')) {
        return <h5 key={i} className="text-sm font-bold text-slate-800 mt-4 mb-2 flex items-center gap-1.5">{line.replace('### ', '')}</h5>;
      }
      if (line.startsWith('## ')) {
        return <h4 key={i} className="text-base font-bold text-slate-800 mt-6 mb-3 border-b border-slate-100 pb-1 flex items-center gap-2">{line.replace('## ', '')}</h4>;
      }
      if (line.startsWith('# ')) {
        return <h3 key={i} className="text-lg font-black text-slate-900 mt-8 mb-4 flex items-center gap-2">{line.replace('# ', '')}</h3>;
      }
      if (line.startsWith('- ') || line.startsWith('* ')) {
        const content = line.substring(2);
        return (
          <li key={i} className="text-xs text-slate-600 ml-4 list-disc pl-1 py-1">
            {renderBoldText(content)}
          </li>
        );
      }
      if (line.trim() === '') return <div key={i} className="h-2" />;
      return <p key={i} className="text-xs text-slate-600 leading-relaxed py-1">{renderBoldText(line)}</p>;
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-100 px-4 md:px-6 py-3 shrink-0 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-bold text-sm text-slate-800 font-display leading-none">{facility.name}</p>
            <p className="text-[10px] text-blue-600 font-semibold">{doctor.name} · {doctor.specialty}</p>
          </div>
        </div>
        <button onClick={logout} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          <LogOut className="w-3.5 h-3.5" /> Logout
        </button>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <nav className="hidden md:flex flex-col w-52 border-r border-slate-100 bg-white p-4 gap-1 shrink-0">
          <button onClick={() => setTab('appointments')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === 'appointments' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Calendar className="w-4 h-4" /> Patient Queue
          </button>
          <button onClick={() => setTab('send-report')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === 'send-report' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Send className="w-4 h-4" /> Send Report
          </button>
          <button onClick={() => setTab('upload-lab')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === 'upload-lab' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
            <FlaskConical className="w-4 h-4" /> Lab Report
          </button>
          <button onClick={() => setTab('patient-summary')} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${tab === 'patient-summary' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}>
            <Brain className="w-4 h-4" /> Patient Summary
          </button>
        </nav>

        <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-20 md:pb-6">

          {/* ── APPOINTMENTS / PATIENT QUEUE ── */}
          {tab === 'appointments' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">Patient Appointment Queue</h3>
                <p className="text-xs text-slate-500 mt-1">View incoming appointments. Health certificate access is auto-requested upon patient booking.</p>
              </div>

              {myAppointments.length === 0 && (
                <div className="text-center py-16 text-slate-400 border border-dashed border-slate-200 rounded-3xl">
                  <Calendar className="w-10 h-10 mx-auto text-slate-300 mb-3" />
                  <p className="font-semibold text-slate-600">No appointments yet</p>
                  <p className="text-xs mt-1">When patients book with you, appointments will appear here</p>
                </div>
              )}

              {myAppointments.map(appt => {
                const cert = getCert(appt);
                return (
                  <div key={appt.id} className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full uppercase">Appointment #{appt.id}</span>
                        </div>
                        <h4 className="font-bold text-slate-800 text-lg">{appt.patientName}</h4>
                        <p className="text-xs text-slate-500">{appt.specialty}</p>
                        <p className="text-xs font-semibold text-blue-600 mt-1">{appt.date} @ {appt.time}</p>
                      </div>
                      <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full">Confirmed</span>
                    </div>

                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 text-xs text-slate-700">
                      <span className="font-semibold text-slate-500 block mb-0.5">Reason for Visit:</span>
                      {appt.reason}
                    </div>

                    {/* Certificate status */}
                    {cert && (
                      <div className={`rounded-2xl p-4 border ${cert.status === 'pending' ? 'bg-amber-50 border-amber-200' : cert.status === 'approved' ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Key className={`w-4 h-4 ${cert.status === 'pending' ? 'text-amber-600' : cert.status === 'approved' ? 'text-emerald-600' : 'text-red-600'}`} />
                            <div>
                              <p className={`text-xs font-bold ${cert.status === 'pending' ? 'text-amber-800' : cert.status === 'approved' ? 'text-emerald-800' : 'text-red-800'}`}>
                                Health Certificate Request —{' '}
                                {cert.status === 'pending' ? 'Awaiting Patient Approval' :
                                 cert.status === 'approved' ? 'Approved by Patient' : 'Denied by Patient'}
                              </p>
                              {cert.status === 'pending' && (
                                <p className="text-[10px] text-amber-600 mt-0.5">Patient has been notified. Once approved, you can view their health data.</p>
                              )}
                              {cert.status === 'approved' && (
                                <p className="text-[10px] text-emerald-600 mt-0.5">Approved at {cert.approvedAt} · Sig: {cert.signatureHash}</p>
                              )}
                            </div>
                          </div>
                          {cert.status === 'approved' && (
                            <button
                              onClick={async () => {
                                setShowCertModal(cert);
                                try {
                                  await api.logCertificateViewAlert(cert.patientId, doctor.name);
                                } catch (e) {
                                  console.error("Failed to log certificate view alert:", e);
                                }
                              }}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1 shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" /> View Certificate
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {cert?.status === 'approved' && (
                      <button onClick={() => { setSelectedAppt(appt); setTab('send-report'); }} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow">
                        <Send className="w-3.5 h-3.5" /> Send Report / Prescription to Patient
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ── SEND REPORT ── */}
          {tab === 'send-report' && (
            <div className="max-w-xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">Send Report to Patient</h3>
                <p className="text-xs text-slate-500 mt-1">Reports and prescriptions are saved directly to the patient's health vault.</p>
              </div>

              {sentSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-emerald-900 text-sm">Report sent successfully!</p>
                    <p className="text-xs text-emerald-700">Saved to {selectedPatient?.name}'s health vault in real-time.</p>
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 space-y-4 shadow-sm">
                {/* Searchable Patient Input */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Patient *</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => {
                        setSearchQuery(e.target.value);
                        setShowDropdown(true);
                        if (!e.target.value.trim()) {
                          setSelectedPatient(null);
                        }
                      }}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                      placeholder="Search patient by name, ABHA ID, or mobile number..."
                      className="w-full border border-slate-300 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                    <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                    {selectedPatient && (
                      <CheckCircle className="absolute right-3.5 top-3.5 w-4 h-4 text-emerald-500" />
                    )}
                  </div>
                  
                  {/* Dropdown Suggestions */}
                  {showDropdown && searchQuery.trim() !== '' && (
                    <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-2xl shadow-lg max-h-48 overflow-y-auto">
                      {patientsList
                        .filter(p => 
                          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.id.includes(searchQuery) ||
                          p.mobile.includes(searchQuery)
                        )
                        .map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedPatient(p);
                              setSearchQuery(`${p.name} (${p.id})`);
                              setShowDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-slate-50 border-b border-slate-100 last:border-0 flex flex-col"
                          >
                            <span className="text-xs font-bold text-slate-800">{p.name}</span>
                            <span className="text-[10px] text-slate-500">ABHA: {p.id} · Mobile: {p.mobile}</span>
                          </button>
                        ))
                      }
                      {patientsList.filter(p => 
                        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        p.id.includes(searchQuery) ||
                        p.mobile.includes(searchQuery)
                      ).length === 0 && (
                        <div className="px-4 py-3 text-xs text-slate-400 text-center">No patients found</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Report Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Report Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Doctor', 'Prescription'].map(t => (
                      <button key={t} type="button" onClick={() => setReportType(t)}
                        className={`py-2 rounded-xl border text-xs font-semibold transition-all ${reportType === t ? 'bg-blue-600 text-white border-blue-600 shadow' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                        {t === 'Doctor' ? '📋 Clinical Notes' : '💊 Prescription'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Report title */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Report Title</label>
                  <input
                    type="text" value={reportTitle}
                    onChange={e => setReportTitle(e.target.value)}
                    placeholder={reportType === 'Doctor' ? 'e.g. Post-Consultation Clinical Notes' : 'e.g. Antihypertensive Prescription'}
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* If prescription, show medication line */}
                {reportType === 'Prescription' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Prescription Details (Medicine, Dose, Frequency)</label>
                    <input
                      type="text" value={prescLines}
                      onChange={e => setPrescLines(e.target.value)}
                      placeholder="e.g. Amlodipine 5mg · 1 tablet daily · Morning after food"
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Clinical Notes / Observations</label>
                  <textarea
                    value={reportText} onChange={e => setReportText(e.target.value)}
                    rows={4} placeholder="Enter your findings, observations, or instructions for the patient..."
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <button onClick={handleSendReport} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow">
                  <Send className="w-4 h-4" /> Send to Patient Vault
                </button>
              </div>
            </div>
          )}

          {/* ── UPLOAD LAB REPORT ── */}
          {tab === 'upload-lab' && (
            <div className="max-w-xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">Upload Facility Lab Report</h3>
                <p className="text-xs text-slate-500 mt-1">Diagnostic lab reports are saved directly to the patient's ABHA health vault.</p>
              </div>

              {sentSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-emerald-900 text-sm">Lab report uploaded successfully!</p>
                    <p className="text-xs text-emerald-700">Instantly saved to {selectedPatient?.name}'s health vault.</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleUploadLab} className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 space-y-4 shadow-sm">
                {/* Searchable Patient Input */}
                <div className="relative">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Patient *</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => {
                        setSearchQuery(e.target.value);
                        setShowDropdown(true);
                        if (!e.target.value.trim()) {
                          setSelectedPatient(null);
                        }
                      }}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                      placeholder="Search patient by name, ABHA ID, or mobile number..."
                      className="w-full border border-slate-300 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                    <User className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                    {selectedPatient && (
                      <CheckCircle className="absolute right-3.5 top-3.5 w-4 h-4 text-emerald-500" />
                    )}
                  </div>
                  
                  {/* Dropdown Suggestions */}
                  {showDropdown && searchQuery.trim() !== '' && (
                    <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-2xl shadow-lg max-h-48 overflow-y-auto">
                      {patientsList
                        .filter(p => 
                          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.id.includes(searchQuery) ||
                          p.mobile.includes(searchQuery)
                        )
                        .map(p => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedPatient(p);
                              setSearchQuery(`${p.name} (${p.id})`);
                              setShowDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-slate-50 border-b border-slate-100 last:border-0 flex flex-col"
                          >
                            <span className="text-xs font-bold text-slate-800">{p.name}</span>
                            <span className="text-[10px] text-slate-500">ABHA: {p.id} · Mobile: {p.mobile}</span>
                          </button>
                        ))
                      }
                      {patientsList.filter(p => 
                        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        p.id.includes(searchQuery) ||
                        p.mobile.includes(searchQuery)
                      ).length === 0 && (
                        <div className="px-4 py-3 text-xs text-slate-400 text-center">No patients found</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Test type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Test Type *</label>
                  <select value={selectedTest} onChange={e => setSelectedTest(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                    <option value="">-- Select Test --</option>
                    {LAB_TESTS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                {/* Test result summary */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Result Summary *</label>
                  <input type="text" value={testResult} onChange={e => setTestResult(e.target.value)}
                    placeholder="e.g. All values within normal limits"
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>

                {/* Detailed values */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Measured Values / Readings</label>
                  <input type="text" value={testDetails} onChange={e => setTestDetails(e.target.value)}
                    placeholder="e.g. Hemoglobin: 14.2 g/dL | WBC: 7.8 x10⁹/L"
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>

                {/* Status */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Overall Status</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['Normal', 'Abnormal', 'Critical'].map(s => (
                      <button key={s} type="button" onClick={() => setTestStatus(s)}
                        className={`py-2 rounded-xl border text-xs font-semibold transition-all ${testStatus === s ? (s === 'Normal' ? 'bg-emerald-600 text-white border-emerald-600' : s === 'Abnormal' ? 'bg-amber-600 text-white border-amber-600' : 'bg-red-600 text-white border-red-600') : 'bg-white border-slate-200 text-slate-600'}`}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lab notes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Lab Observations / Notes</label>
                  <textarea value={testNotes} onChange={e => setTestNotes(e.target.value)}
                    rows={3} placeholder="Additional observations or recommendations..."
                    className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>

                <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow">
                  <Upload className="w-4 h-4" /> Upload Lab Report
                </button>
              </form>
            </div>
          )}

          {/* ── AI PATIENT SUMMARY ── */}
          {tab === 'patient-summary' && (
            <div className="max-w-3xl space-y-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800 font-display">AI Patient Summary</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Summarize patient records, medications, allergies, and lab reports for a specific month using Gemini AI. Permission is required.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 space-y-4 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Select Patient */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Approved Patient</label>
                    <select
                      value={summaryPatientId}
                      onChange={e => setSummaryPatientId(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      <option value="">-- Select Patient --</option>
                      {approvedPatients.map(p => (
                        <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
                      ))}
                    </select>
                  </div>

                  {/* Select Month */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Month</label>
                    <select
                      value={summaryMonth.toString()}
                      onChange={e => setSummaryMonth(parseInt(e.target.value))}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                        <option key={m} value={m}>
                          {new Date(2026, m - 1).toLocaleString('default', { month: 'long' })}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Select Year */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Year</label>
                    <select
                      value={summaryYear.toString()}
                      onChange={e => setSummaryYear(parseInt(e.target.value))}
                      className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      {[2024, 2025, 2026].map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  onClick={handleGenerateSummary}
                  disabled={isGeneratingSummary || !summaryPatientId}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow transition-all font-sans"
                >
                  {isGeneratingSummary ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Generating AI Summary...
                    </>
                  ) : (
                    <>
                      <Brain className="w-4 h-4" /> Generate AI Clinical Summary
                    </>
                  )}
                </button>
              </div>

              {summaryError && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex gap-3 animate-pulse">
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-red-800">Summarization Failed</p>
                    <p className="text-red-600 mt-0.5">{summaryError}</p>
                  </div>
                </div>
              )}

              {summaryResult && (
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center text-teal-600">
                        <Brain className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-800">Clinical Summary Analysis</h4>
                        <p className="text-[10px] text-slate-400">Powered by Gemini AI Clinical Summarizer</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-0.5 rounded-full">
                      {new Date(2026, summaryMonth - 1).toLocaleString('default', { month: 'long' })} {summaryYear}
                    </span>
                  </div>

                  <div className="prose prose-slate max-w-none space-y-2 font-sans">
                    {renderMarkdown(summaryResult)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 py-2 px-4 flex justify-around z-50">
        <button onClick={() => setTab('appointments')} className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${tab === 'appointments' ? 'text-blue-600' : 'text-slate-400'}`}>
          <Calendar className="w-5 h-5" /> Queue
        </button>
        <button onClick={() => setTab('send-report')} className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${tab === 'send-report' ? 'text-blue-600' : 'text-slate-400'}`}>
          <Send className="w-5 h-5" /> Send
        </button>
        <button onClick={() => setTab('upload-lab')} className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${tab === 'upload-lab' ? 'text-blue-600' : 'text-slate-400'}`}>
          <FlaskConical className="w-5 h-5" /> Lab
        </button>
        <button onClick={() => setTab('patient-summary')} className={`flex flex-col items-center gap-1 text-[10px] font-semibold ${tab === 'patient-summary' ? 'text-blue-600' : 'text-slate-400'}`}>
          <Brain className="w-5 h-5" /> Summary
        </button>
      </nav>

      {/* Certificate View Modal */}
      {showCertModal && modalPatient && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-emerald-600 px-5 py-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5" />
                <span className="font-bold text-sm">Patient Health Certificate</span>
              </div>
              <button onClick={() => setShowCertModal(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-emerald-800">Signed & Verified by Patient</p>
                  <p className="text-emerald-600 font-mono mt-0.5">{showCertModal.signatureHash}</p>
                </div>
              </div>

              {/* Patient Summary */}
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                    <p className="text-[9px] text-slate-400 uppercase">Patient</p>
                    <p className="font-bold text-slate-800">{modalPatient.name}</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                    <p className="text-[9px] text-slate-400 uppercase">Blood Type</p>
                    <p className="font-bold text-rose-600">{modalPatient.bloodType}</p>
                  </div>
                </div>
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-3">
                  <p className="text-[9px] text-slate-400 uppercase mb-0.5">Known Allergies</p>
                  <p className="font-semibold text-rose-700">{modalPatient.allergies}</p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                  <p className="text-[9px] text-slate-400 uppercase mb-0.5">Chronic Conditions</p>
                  <p className="font-semibold text-slate-700">{modalPatient.conditions}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mb-1.5">Active Medications</p>
                  {(medications as Medication[])
                    .filter((m: Medication) => m.status === 'active' && m.patientId === showCertModal.patientId)
                    .map((med: Medication) => (
                      <div key={med.id} className="bg-sky-50 border border-sky-100 rounded-xl p-3 mb-2">
                        <p className="font-semibold text-sky-800 text-xs">{med.medicine}</p>
                        <p className="text-[10px] text-sky-600">{med.dosage} · {med.frequency}</p>
                      </div>
                    ))}
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mb-1.5">Recent Lab Reports</p>
                  {(healthReports as HealthReport[])
                    .filter((r: HealthReport) => r.type === 'Lab' && r.patientId === showCertModal.patientId)
                    .slice(0, 2)
                    .map((r: HealthReport) => (
                      <div key={r.id} className="bg-purple-50 border border-purple-100 rounded-xl p-3 mb-2">
                        <p className="font-semibold text-purple-800 text-xs">{r.title}</p>
                        <p className="text-[10px] text-purple-600">{r.date} · {r.status}</p>
                        {r.details && <p className="text-[10px] text-purple-700 mt-1">{r.details}</p>}
                      </div>
                    ))}
                </div>
                <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 text-[10px] text-amber-800">
                  ⚠️ This certificate shows only patient-authorized fields. Access expires: {showCertModal.expiresAt}
                </div>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-100">
              <button onClick={() => setShowCertModal(null)} className="w-full bg-blue-600 text-white font-semibold py-2.5 rounded-xl text-sm hover:bg-blue-700">Close Certificate</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
