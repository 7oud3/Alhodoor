import { createVerify } from 'crypto';

export const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'studio-6098024039-4334b';

function b64urlJson(part: string): any {
  return JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
}

let certCache: { at: number; certs: Record<string, string> } | null = null;

async function googleCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() - certCache.at < 60 * 60 * 1000) return certCache.certs;
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { cache: 'no-store', signal: AbortSignal.timeout(10000) },
  );
  if (!res.ok) throw new Error('certs ' + res.status);
  const certs = (await res.json()) as Record<string, string>;
  certCache = { at: Date.now(), certs };
  return certs;
}

/** التحقق من Firebase ID token (RS256) بشهادات جوجل العامة. */
export async function verifyFirebaseIdToken(idToken: unknown): Promise<any | null> {
  if (typeof idToken !== 'string' || idToken.length > 4096) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson(parts[0]);
    const claims = b64urlJson(parts[1]);
    if (header.alg !== 'RS256' || !header.kid) return null;
    const now = Math.floor(Date.now() / 1000);
    if (
      claims.aud !== FIREBASE_PROJECT_ID ||
      claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !claims.sub ||
      typeof claims.exp !== 'number' || claims.exp <= now ||
      typeof claims.iat !== 'number' || claims.iat > now + 300 ||
      typeof claims.auth_time !== 'number' || claims.auth_time > now + 300
    ) return null;
    const cert = (await googleCerts())[header.kid];
    if (!cert) return null;
    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    return verifier.verify(cert, signature) ? claims : null;
  } catch {
    return null;
  }
}
