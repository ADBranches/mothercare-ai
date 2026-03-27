'use client';

import Link from "next/link";
import { Heart, Shield, Activity, MessageCircle, LogIn, LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { db } from "@/lib/firebase";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";
import { useState, useEffect } from "react";

export default function Home() {
  const { user, loading, signIn, signOut } = useAuth();
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchUserRole() {
      if (loading) return;

      if (!user) {
        setUserRole(null);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);

        if (!cancelled) {
          setUserRole(userSnap.exists() ? userSnap.data().role ?? null : null);
        }
      } catch (error) {
        console.error('Failed to fetch user role:', error);
        if (!cancelled) {
          setUserRole(null);
        }
      }
    }

    fetchUserRole();

    return () => {
      cancelled = true;
    };
  }, [user, loading]);


  const registerAs = async (role: 'NURSE' | 'MOTHER') => {
    if (!user) return;

    try {
      const userRef = doc(db, "users", user.uid);
      await setDoc(userRef, {
        email: user.email,
        name: user.displayName,
        role,
        createdAt: serverTimestamp(),
      }, { merge: true });

      setUserRole(role);
    } catch (error) {
      console.error("Failed to register role:", error);
    }
  };
    return (
    <main className="min-h-screen bg-slate-50">
      {/* Header */}
      <nav className="bg-white border-b px-4 py-3 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Heart className="text-rose-600 w-6 h-6" />
          <span className="font-bold text-xl text-slate-900">MAMA-Safe</span>
        </div>
        <div>
          {user ? (
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <UserIcon className="w-4 h-4" />
                <span>{user.displayName} {userRole && `(${userRole})`}</span>
              </div>
              <button 
                onClick={signOut}
                className="flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-rose-600"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <button 
              onClick={signIn}
              className="flex items-center gap-2 bg-rose-600 text-white px-4 py-2 rounded-full text-sm font-semibold hover:bg-rose-700 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Google
            </button>
          )}
        </div>
      </nav>

      {loading && (
        <div className="bg-amber-50 border-b text-amber-700 text-sm px-4 py-2">
          Checking session...
        </div>
      )}

      {/* Hero Section */}
      <div className="bg-white">
        <div className="max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl font-extrabold text-slate-900 sm:text-5xl md:text-6xl">
              AI Maternal & Newborn <span className="text-rose-600">Risk Early-Warning</span>
            </h1>
            <p className="mt-3 max-w-md mx-auto text-base text-slate-500 sm:text-lg md:mt-5 md:text-xl md:max-w-3xl">
              Reducing delayed identification of danger signs through explainable AI and real-time monitoring.
            </p>
          </div>
        </div>
      </div>

      {/* Role Selection / Registration */}
      <div className="max-w-7xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
        {!user ? (
          <div className="text-center bg-white border rounded-2xl p-12 shadow-sm">
            <Shield className="w-12 h-12 text-rose-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Secure Access Required</h2>
            <p className="text-slate-600 mb-6">Please sign in to access the clinical dashboard or the mother assistant.</p>
            <button 
              onClick={signIn}
              className="bg-rose-600 text-white px-8 py-3 rounded-full font-bold hover:bg-rose-700 transition-all"
            >
              Get Started
            </button>
          </div>
        ) : !userRole ? (
          <div className="text-center bg-white border rounded-2xl p-12 shadow-sm">
            <h2 className="text-2xl font-bold mb-6">Complete Your Profile</h2>
            <p className="text-slate-600 mb-8 text-lg">Are you a healthcare professional or an expectant mother?</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button 
                onClick={() => registerAs('NURSE')}
                className="bg-rose-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-rose-700 transition-all flex items-center justify-center gap-3"
              >
                <Activity className="w-6 h-6" />
                I am a Nurse / Midwife
              </button>
              <button 
                onClick={() => registerAs('MOTHER')}
                className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-3"
              >
                <MessageCircle className="w-6 h-6" />
                I am a Mother
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {/* Nurse Dashboard Card */}
            <Link href="/dashboard" className={`group ${userRole !== 'NURSE' && userRole !== 'ADMIN' ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}>
              <div className="bg-white rounded-2xl shadow-sm border p-8 transition-all hover:shadow-md hover:border-rose-200 h-full">
                <div className="w-12 h-12 bg-rose-100 rounded-lg flex items-center justify-center mb-6">
                  <Activity className="text-rose-600 w-6 h-6" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Nurse Dashboard</h2>
                <p className="text-slate-600 mb-4">
                  Access the urgency-sorted patient list, risk scores, and referral tools.
                </p>
                {userRole === 'NURSE' || userRole === 'ADMIN' ? (
                  <span className="text-rose-600 font-semibold group-hover:underline">Enter Dashboard &rarr;</span>
                ) : (
                  <span className="text-slate-400 text-sm italic">Restricted to clinical staff</span>
                )}
              </div>
            </Link>

            {/* Mother Assistant Card */}
            <Link href="/assistant" className={`group ${userRole !== 'MOTHER' && userRole !== 'ADMIN' ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}>
              <div className="bg-white rounded-2xl shadow-sm border p-8 transition-all hover:shadow-md hover:border-blue-200 h-full">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-6">
                  <MessageCircle className="text-blue-600 w-6 h-6" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Mother Assistant</h2>
                <p className="text-slate-600 mb-4">
                  Report symptoms, get health guidance, and receive visit reminders.
                </p>
                {userRole === 'MOTHER' || userRole === 'ADMIN' ? (
                  <span className="text-blue-600 font-semibold group-hover:underline">Start Chat &rarr;</span>
                ) : (
                  <span className="text-slate-400 text-sm italic">Restricted to patients</span>
                )}
              </div>
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
