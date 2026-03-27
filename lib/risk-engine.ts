import { RiskLevel } from "@prisma/client";

export interface RiskInput {
  systolic: number;
  diastolic: number;
  symptoms: string[];
  fetalHeartRate?: number;
}

export interface RiskResult {
  level: RiskLevel;
  reasons: string[];
  nextSteps: string;
}

export function evaluateClinicalRisk(input: RiskInput): RiskResult {
  const reasons: string[] = [];
  let level: RiskLevel = RiskLevel.LOW;

  // 1. Blood Pressure Logic (Hypertension)
  if (input.systolic >= 160 || input.diastolic >= 110) {
    level = RiskLevel.EMERGENCY;
    reasons.push("Severe Hypertension (Danger of Eclampsia)");
  } else if (input.systolic >= 140 || input.diastolic >= 90) {
    level = RiskLevel.HIGH;
    reasons.push("Moderate Hypertension (Preeclampsia risk)");
  } else if (input.systolic >= 130 || input.diastolic >= 85) {
    level = RiskLevel.MODERATE;
    reasons.push("Mild Hypertension (Monitor closely)");
  }

  // 2. Fetal Heart Rate
  if (input.fetalHeartRate && (input.fetalHeartRate < 110 || input.fetalHeartRate > 160)) {
    level = RiskLevel.EMERGENCY;
    reasons.push("Abnormal Fetal Heart Rate (Fetal Distress)");
  }

  // 3. Symptom Flags
  const dangerSymptoms = ["bleeding", "severe_headache", "blurred_vision", "seizures"];
  const matchingDanger = input.symptoms.filter(s => dangerSymptoms.includes(s));
  
  if (matchingDanger.length > 0) {
    level = RiskLevel.EMERGENCY;
    reasons.push(`Danger signs detected: ${matchingDanger.join(", ")}`);
  }

  // Next Steps
  let nextSteps = "Routine follow-up as scheduled.";
  if (level === RiskLevel.EMERGENCY) {
    nextSteps = "IMMEDIATE REFERRAL to Tertiary Hospital. Do not delay.";
  } else if (level === RiskLevel.HIGH) {
    nextSteps = "Urgent consultation with Senior Midwife or Doctor within 24 hours.";
  } else if (level === RiskLevel.MODERATE) {
    nextSteps = "Close monitoring. Re-check vitals in 48 hours.";
  }

  return { level, reasons, nextSteps };
}
