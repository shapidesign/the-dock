import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type Firestore } from "firebase-admin/firestore";

let adminApp: App | null = null;

export function getFirebaseAdmin(): {
  app: App;
  db: Firestore;
  verifyIdToken: (token: string) => Promise<string | null>;
  toVector: (values: number[]) => unknown;
} | null {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return null;

  try {
    if (!adminApp) {
      const existing = getApps()[0];
      if (existing) {
        adminApp = existing;
      } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        adminApp = initializeApp({
          credential: cert(parsed),
          projectId,
        });
      } else {
        adminApp = initializeApp({ projectId });
      }
    }

    const db = getFirestore(adminApp);
    const auth = getAuth(adminApp);

    return {
      app: adminApp,
      db,
      verifyIdToken: async (token: string) => {
        try {
          const decoded = await auth.verifyIdToken(token);
          return decoded.uid;
        } catch {
          return null;
        }
      },
      toVector: (values: number[]) => FieldValue.vector(values),
    };
  } catch {
    return null;
  }
}
