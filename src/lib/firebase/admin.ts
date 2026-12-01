import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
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

    return {
      app: adminApp,
      db,
      // firebase-admin/auth crashes on Vercel (jwks-rsa require()s ESM-only jose),
      // so let Identity Toolkit validate the token instead.
      verifyIdToken: async (token: string) => {
        const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
        if (!apiKey || !token) return null;
        try {
          const res = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ idToken: token }),
              signal: AbortSignal.timeout(5000),
            }
          );
          if (!res.ok) return null;
          const json = (await res.json()) as { users?: Array<{ localId?: string }> };
          return json.users?.[0]?.localId ?? null;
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
