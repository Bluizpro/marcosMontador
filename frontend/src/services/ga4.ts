import crypto from 'node:crypto';

export type Ga4UtmRow = {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  users: number;
  pageViews: number;
};

export type Ga4ReportResult = {
  configured: boolean;
  error?: string;
  totals: { sessions: number; users: number; pageViews: number };
  rows: Ga4UtmRow[];
};

let cachedToken: { value: string; expiresAt: number } | null = null;

function base64Url(input: string): string {
  return Buffer.from(input).toString('base64url');
}

async function getAccessToken(clientEmail: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.value;
  }

  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/analytics.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const unsigned = `${header}.${claim}`;
  const signature = crypto
    .createSign('RSA-SHA256')
    .update(unsigned)
    .sign(privateKey.replace(/\\n/g, '\n'), 'base64url');

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: `${unsigned}.${signature}`,
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Falha ao autenticar no Google (${res.status}): ${text.slice(0, 120)}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedToken = { value: data.access_token, expiresAt: now + (data.expires_in ?? 3500) };
  return data.access_token;
}

export async function fetchGa4UtmReport(days: 7 | 30 | 0): Promise<Ga4ReportResult> {
  const propertyId = process.env.GA_PROPERTY_ID?.trim();
  const clientEmail = process.env.GA_CLIENT_EMAIL?.trim();
  const privateKey = process.env.GA_PRIVATE_KEY?.trim();

  const emptyTotals = { sessions: 0, users: 0, pageViews: 0 };

  if (!propertyId || !clientEmail || !privateKey) {
    return { configured: false, totals: emptyTotals, rows: [] };
  }

  try {
    const token = await getAccessToken(clientEmail, privateKey);
    const startDate = days === 0 ? '365daysAgo' : `${days}daysAgo`;

    const res = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dateRanges: [{ startDate, endDate: 'today' }],
          dimensions: [
            { name: 'sessionSource' },
            { name: 'sessionMedium' },
            { name: 'sessionCampaignName' },
          ],
          metrics: [
            { name: 'sessions' },
            { name: 'activeUsers' },
            { name: 'screenPageViews' },
          ],
          orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
          limit: 50,
        }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) {
      const text = await res.text();
      return {
        configured: true,
        error: `GA4 retornou ${res.status}: ${text.slice(0, 140)}`,
        totals: emptyTotals,
        rows: [],
      };
    }

    const json = (await res.json()) as {
      rows?: Array<{
        dimensionValues?: Array<{ value?: string }>;
        metricValues?: Array<{ value?: string }>;
      }>;
    };

    const rows: Ga4UtmRow[] = (json.rows || []).map((r) => ({
      source: r.dimensionValues?.[0]?.value || '(direct)',
      medium: r.dimensionValues?.[1]?.value || '(none)',
      campaign: r.dimensionValues?.[2]?.value || '(not set)',
      sessions: Number(r.metricValues?.[0]?.value || 0),
      users: Number(r.metricValues?.[1]?.value || 0),
      pageViews: Number(r.metricValues?.[2]?.value || 0),
    }));

    const totals = rows.reduce(
      (acc, r) => ({
        sessions: acc.sessions + r.sessions,
        users: acc.users + r.users,
        pageViews: acc.pageViews + r.pageViews,
      }),
      emptyTotals
    );

    return { configured: true, totals, rows };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro inesperado ao consultar GA4.';
    return { configured: true, error: message, totals: emptyTotals, rows: [] };
  }
}
