import { ai, MODELS } from "./ai";
import { db } from "./firebase";
import { collection, addDoc, serverTimestamp, query, where, orderBy, onSnapshot } from "firebase/firestore";
import { handleFirestoreError, OperationType } from "./firestore-errors";

export interface ChatMessage {
  role: "user" | "model";
  text: string;
  timestamp?: any;
}

export async function sendMessageToGemini(pregnancyId: string, message: string, history: ChatMessage[]) {
  try {
    // 1. Save user message to Firestore
    await addDoc(collection(db, "pregnancies", pregnancyId, "messages"), {
      role: "user",
      text: message,
      timestamp: serverTimestamp(),
    });

    // 2. Prepare Gemini prompt
    const systemInstruction = `
      You are a supportive, empathetic maternal health assistant for "MAMA-Safe".
      Your goal is to help expectant mothers track their symptoms and provide basic health education.

      CRITICAL SAFETY RULES:
      1. You are NOT a doctor. You provide decision support, not diagnosis.
      2. If the user reports any of the following, tell them to go to the hospital IMMEDIATELY:
         - Vaginal bleeding
         - Severe abdominal pain
         - Seizures or convulsions
         - Severe headache with blurred vision
         - Reduced fetal movement
      3. Use simple, non-medical language.
      4. Be calm and reassuring.
      5. If you are unsure, always recommend speaking to a nurse.
    `;

    const contents = history.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }]
    }));
    contents.push({ role: "user", parts: [{ text: message }] });

    // 3. Call Gemini
    const response = await ai.models.generateContent({
      model: MODELS.flash,
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    const aiText = response.text || "I'm sorry, I'm having trouble responding right now. Please contact your nurse if you have urgent concerns.";

    // 4. Save AI response to Firestore
    await addDoc(collection(db, "pregnancies", pregnancyId, "messages"), {
      role: "model",
      text: aiText,
      timestamp: serverTimestamp(),
    });

    return aiText;
  } catch (error) {
    console.error("Chat error:", error);
    throw error;
  }
}

export function subscribeToMessages(pregnancyId: string, callback: (messages: ChatMessage[]) => void) {
  const q = query(
    collection(db, "pregnancies", pregnancyId, "messages"),
    orderBy("timestamp", "asc")
  );

  return onSnapshot(q, (snapshot) => {
    const messages = snapshot.docs.map(doc => doc.data() as ChatMessage);
    callback(messages);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, `pregnancies/${pregnancyId}/messages`);
  });
}
