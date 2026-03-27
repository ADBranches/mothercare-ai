'use client';

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp } from "firebase/firestore";
import { useAuth } from "@/components/AuthProvider";
import { Activity, UserPlus, Search, AlertCircle } from "lucide-react";
import { handleFirestoreError, OperationType } from "@/lib/firestore-errors";

import PatientDetails from "@/components/PatientDetails";

export default function DashboardPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [newPatient, setNewPatient] = useState({ name: "", phone: "", location: "" });

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, "patients"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const patientData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPatients(patientData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "patients");
    });

    return () => unsubscribe();
  }, [user]);

  const handleAddPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, "patients"), {
        ...newPatient,
        createdAt: serverTimestamp(),
      });
      setNewPatient({ name: "", phone: "", location: "" });
      setShowAddForm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "patients");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      {selectedPatient && (
        <PatientDetails 
          patient={selectedPatient} 
          onClose={() => setSelectedPatient(null)} 
        />
      )}
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Nurse Dashboard</h1>
            <p className="text-slate-500 text-sm">Real-time maternal risk monitoring</p>
          </div>
          <button 
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-rose-600 text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 hover:bg-rose-700 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Register New Patient
          </button>
        </header>

        {showAddForm && (
          <div className="bg-white border rounded-xl p-6 mb-8 shadow-sm">
            <h2 className="text-xl font-bold mb-4">Register Patient</h2>
            <form onSubmit={handleAddPatient} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input 
                type="text" 
                placeholder="Full Name" 
                required
                className="border rounded-lg px-4 py-2"
                value={newPatient.name}
                onChange={e => setNewPatient({...newPatient, name: e.target.value})}
              />
              <input 
                type="text" 
                placeholder="Phone Number" 
                required
                className="border rounded-lg px-4 py-2"
                value={newPatient.phone}
                onChange={e => setNewPatient({...newPatient, phone: e.target.value})}
              />
              <input 
                type="text" 
                placeholder="Location / Village" 
                className="border rounded-lg px-4 py-2"
                value={newPatient.location}
                onChange={e => setNewPatient({...newPatient, location: e.target.value})}
              />
              <button type="submit" className="bg-slate-900 text-white px-4 py-2 rounded-lg font-semibold sm:col-span-3">
                Save Patient Record
              </button>
            </form>
          </div>
        )}

        <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b bg-slate-50 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input type="text" placeholder="Search patients..." className="bg-transparent border-none focus:ring-0 text-sm w-full" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Patient Name</th>
                  <th className="px-6 py-4 font-semibold">Phone</th>
                  <th className="px-6 py-4 font-semibold">Location</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">Loading patients...</td></tr>
                ) : patients.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">No patients registered yet.</td></tr>
                ) : patients.map(patient => (
                  <tr key={patient.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{patient.name}</td>
                    <td className="px-6 py-4 text-slate-600">{patient.phone}</td>
                    <td className="px-6 py-4 text-slate-600">{patient.location || "N/A"}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-tight ${
                        patient.currentRiskLevel === 'EMERGENCY' ? 'bg-rose-100 text-rose-700' :
                        patient.currentRiskLevel === 'HIGH' ? 'bg-rose-50 text-rose-600' :
                        patient.currentRiskLevel === 'MODERATE' ? 'bg-amber-100 text-amber-700' :
                        patient.currentRiskLevel === 'LOW' ? 'bg-green-100 text-green-700' :
                        'bg-slate-100 text-slate-500'
                      }`}>
                        {patient.currentRiskLevel || 'STABLE'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => setSelectedPatient(patient)}
                        className="text-rose-600 font-semibold text-sm hover:underline"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
