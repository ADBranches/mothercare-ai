'use client';

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { evaluateClinicalRisk, RiskInput } from "@/lib/risk-engine";
import { Activity, History, Plus, AlertCircle, CheckCircle } from "lucide-react";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";

interface PatientDetailsProps {
  patient: any;
  onClose: () => void;
}

export default function PatientDetails({ patient, onClose }: PatientDetailsProps) {
  const [pregnancy, setPregnancy] = useState<any>(null);
  const [visits, setVisits] = useState<any[]>([]);
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [newVisit, setNewVisit] = useState<RiskInput>({
    systolic: 120,
    diastolic: 80,
    symptoms: [],
    fetalHeartRate: 140
  });

  useEffect(() => {
    // 1. Find active pregnancy
    const q = query(collection(db, "pregnancies"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const active = snapshot.docs.find(d => d.data().patientId === patient.id);
      if (active) {
        setPregnancy({ id: active.id, ...active.data() });
        
        // 2. Fetch visits for this pregnancy
        const vQ = query(collection(db, "pregnancies", active.id, "visits"), orderBy("date", "desc"));
        onSnapshot(vQ, (vSnap) => {
          setVisits(vSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        });
      }
    });

    return () => unsubscribe();
  }, [patient.id]);

  const handleAddVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pregnancy) return;

    try {
      // 1. Evaluate Risk
      const risk = evaluateClinicalRisk(newVisit);

      // 2. Save Visit
      await addDoc(collection(db, "pregnancies", pregnancy.id, "visits"), {
        ...newVisit,
        date: serverTimestamp(),
      });

      // 3. Update Pregnancy Risk Level
      await updateDoc(doc(db, "pregnancies", pregnancy.id), {
        riskLevel: risk.level,
        updatedAt: serverTimestamp(),
      });

      // 3b. Update Patient Document for Dashboard List
      await updateDoc(doc(db, "patients", patient.id), {
        currentRiskLevel: risk.level,
        updatedAt: serverTimestamp(),
      });

      // 4. Save Assessment
      await addDoc(collection(db, "pregnancies", pregnancy.id, "assessments"), {
        score: risk.level,
        reasons: risk.reasons,
        nextSteps: risk.nextSteps,
        date: serverTimestamp(),
        isAiGenerated: false
      });

      setShowVisitForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `pregnancies/${pregnancy.id}/visits`);
    }
  };

  const toggleSymptom = (symptom: string) => {
    setNewVisit(prev => ({
      ...prev,
      symptoms: prev.symptoms.includes(symptom) 
        ? prev.symptoms.filter(s => s !== symptom)
        : [...prev.symptoms, symptom]
    }));
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <header className="p-6 border-b flex justify-between items-center bg-white sticky top-0">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{patient.name}</h2>
            <p className="text-slate-500 text-sm">Patient ID: {patient.id}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold text-xl">&times;</button>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Pregnancy Status */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-50 p-4 rounded-xl border">
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">Current Risk</p>
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${
                  pregnancy?.riskLevel === 'EMERGENCY' ? 'bg-rose-600 animate-pulse' :
                  pregnancy?.riskLevel === 'HIGH' ? 'bg-rose-500' :
                  pregnancy?.riskLevel === 'MODERATE' ? 'bg-amber-500' : 'bg-green-500'
                }`}></div>
                <span className="font-bold text-slate-900">{pregnancy?.riskLevel || 'NOT ASSESSED'}</span>
              </div>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border">
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">EDD</p>
              <p className="font-bold text-slate-900">{pregnancy?.edd ? new Date(pregnancy.edd.seconds * 1000).toLocaleDateString() : 'N/A'}</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border">
              <p className="text-xs text-slate-500 uppercase font-bold mb-1">Total Visits</p>
              <p className="font-bold text-slate-900">{visits.length}</p>
            </div>
          </section>

          {/* Actions */}
          <div className="flex gap-4">
            <button 
              onClick={() => setShowVisitForm(true)}
              className="bg-rose-600 text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 hover:bg-rose-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Record New Visit
            </button>
          </div>

          {showVisitForm && (
            <div className="bg-slate-50 border rounded-xl p-6 shadow-inner">
              <h3 className="text-lg font-bold mb-4">New Antenatal Visit</h3>
              <form onSubmit={handleAddVisit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Systolic BP</label>
                    <input 
                      type="number" 
                      className="w-full border rounded-lg px-4 py-2"
                      value={newVisit.systolic}
                      onChange={e => setNewVisit({...newVisit, systolic: parseInt(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Diastolic BP</label>
                    <input 
                      type="number" 
                      className="w-full border rounded-lg px-4 py-2"
                      value={newVisit.diastolic}
                      onChange={e => setNewVisit({...newVisit, diastolic: parseInt(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 uppercase">Fetal Heart Rate</label>
                    <input 
                      type="number" 
                      className="w-full border rounded-lg px-4 py-2"
                      value={newVisit.fetalHeartRate}
                      onChange={e => setNewVisit({...newVisit, fetalHeartRate: parseInt(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase">Danger Signs / Symptoms</label>
                  <div className="flex flex-wrap gap-2">
                    {["bleeding", "severe_headache", "blurred_vision", "seizures", "swelling", "reduced_movement"].map(s => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSymptom(s)}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                          newVisit.symptoms.includes(s) 
                            ? 'bg-rose-100 border-rose-300 text-rose-700' 
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {s.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 justify-end">
                  <button 
                    type="button" 
                    onClick={() => setShowVisitForm(false)}
                    className="px-4 py-2 text-slate-600 font-semibold"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="bg-slate-900 text-white px-6 py-2 rounded-lg font-semibold"
                  >
                    Save Visit & Assess Risk
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Visit History */}
          <section>
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <History className="w-5 h-5 text-slate-400" />
              Visit History
            </h3>
            <div className="space-y-4">
              {visits.length === 0 ? (
                <p className="text-slate-500 text-sm italic">No visits recorded yet.</p>
              ) : visits.map(visit => (
                <div key={visit.id} className="bg-white border rounded-xl p-4 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-slate-900">
                      {visit.date ? new Date(visit.date.seconds * 1000).toLocaleDateString() : 'N/A'}
                    </p>
                    <p className="text-sm text-slate-500">BP: {visit.systolic}/{visit.diastolic} • FHR: {visit.fetalHeartRate || 'N/A'}</p>
                  </div>
                  <div className="text-right">
                    {visit.symptoms?.length > 0 && (
                      <div className="flex gap-1">
                        {visit.symptoms.map((s: string) => (
                          <span key={s} className="bg-rose-50 text-rose-600 text-[10px] px-1.5 py-0.5 rounded border border-rose-100 uppercase font-bold">
                            {s.replace("_", " ")}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
