/**
 * Deterministic API-Driven Seeding script (Law 10).
 * Bootstraps a demo user, default phase categories, sample catalog products,
 * and an initial renovation project via the public REST API.
 */
const BASE_URL = process.env.API_URL ?? 'http://localhost:3000';

async function api(path, options = {}, cookie = '') {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(options.headers ?? {}),
    },
  });
  const setCookie = res.headers.get('set-cookie');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, setCookie };
}

async function main() {
  console.log(`Seeding via ${BASE_URL}...`);
  let auth = await api('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Mestre Demo',
      email: 'demo@obra.local',
      password: 'password123',
    }),
  });

  if (auth.status !== 201) {
    auth = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'demo@obra.local', password: 'password123' }),
    });
  }

  const cookie = auth.setCookie?.split(';')[0] ?? '';
  if (!cookie) throw new Error('Failed to authenticate seed user');

  const categories = await api('/api/phase-categories', {}, cookie);
  console.log(`Phase categories ready: ${categories.data.length}`);

  const prod = await api(
    '/api/catalog',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Tinta Acrílica Fosca 18L',
        kind: 'MATERIAL',
        purchaseUnit: 'lata',
        unitPrice: 349.9,
        coveragePerUnit: 100,
        applicationUnit: 'm2',
        sourceReference: 'Seed Inicial',
      }),
    },
    cookie
  );
  console.log('Sample catalog product status:', prod.status);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
