import {readFile, rename, writeFile} from 'node:fs/promises';


const site = 'https://ddakji.kr';
const pageSize = 50;
const maxPages = 1000;
const maxUrls = 50_000;
const maxBytes = 50 * 1024 * 1024;
const koreaTime = Date.now() + 9 * 60 * 60 * 1000;

function koreaDate(daysFromToday) {
  return new Date(koreaTime + daysFromToday * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

const sources = [
  {
    endpoint: 'user/guesthouses',
    route: 'guesthouses',
    idKey: 'id',
    params: {
      checkIn: koreaDate(0),
      checkOut: koreaDate(1),
      guestCount: '1',
      availableOnly: 'false',
    },
  },
  {
    endpoint: 'user/parties/search',
    route: 'contents',
    idKey: 'partyId',
    params: {sortBy: 'LATEST'},
  },
  {
    endpoint: 'user/recruits',
    route: 'employ',
    idKey: 'recruitId',
    params: {sortBy: 'LATEST'},
  },
];

async function collectUrls(apiBase, {endpoint, route, idKey, params}) {
  const urls = new Set();
  for (let page = 0; page < maxPages; page += 1) {
    const url = new URL(endpoint, apiBase);
    url.search = new URLSearchParams({...params, page, size: pageSize});

    const response = await fetch(url, {signal: AbortSignal.timeout(15_000)});
    if (!response.ok) {
      throw new Error(`${endpoint} page ${page} returned HTTP ${response.status}`);
    }
    const {content, last, number} = await response.json();
    if (
      !Array.isArray(content) ||
      typeof last !== 'boolean' ||
      number !== page ||
      (!last && content.length === 0)
    ) {
      throw new Error(`${endpoint} returned invalid pagination for page ${page}`);
    }

    for (const item of content) {
      const id = item?.[idKey];
      if (!Number.isSafeInteger(id) || id <= 0) {
        throw new Error(`${endpoint} returned an invalid ${idKey} on page ${page}`);
      }
      urls.add(`${site}/${route}/${id}`);
    }
    if (last) {
      return urls;
    }
  }
  throw new Error(`${endpoint} exceeded the ${maxPages}-page limit`);
}

async function generate() {
  const [sitemapPath] = process.argv.slice(2);
  const apiBase = new URL(process.env.API_BASE_URL);
  if (!sitemapPath || apiBase.protocol !== 'https:') {
    throw new Error('Expected a sitemap path and an HTTPS API_BASE_URL');
  }
  apiBase.pathname = apiBase.pathname.replace(/\/?$/, '/');

  const base = (await readFile(sitemapPath, 'utf8')).trimEnd();
  const closingTag = '</urlset>';
  if (!base.endsWith(closingTag)) {
    throw new Error('Expected an existing sitemap with a closing urlset tag');
  }

  const existing = new Set(
    Array.from(base.matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]),
  );
  const groups = await Promise.all(
    sources.map(source => collectUrls(apiBase, source)),
  );
  const additions = new Set(
    groups.flatMap(group => [...group]).filter(url => !existing.has(url)),
  );
  const entries = [...additions].sort().map(url => `  <url><loc>${url}</loc></url>\n`);
  const xml = `${base.slice(0, -closingTag.length)}${entries.join('')}${closingTag}\n`;
  if (existing.size + additions.size > maxUrls || Buffer.byteLength(xml) > maxBytes) {
    throw new Error('Sitemap exceeds the XML sitemap size limit');
  }

  const temporaryPath = `${sitemapPath}.tmp`;
  await writeFile(temporaryPath, xml);
  await rename(temporaryPath, sitemapPath);
  console.log(`Added ${additions.size} public detail URLs to the sitemap.`);
}

generate().catch(error => {
  console.error(`Sitemap generation failed: ${error.message}`);
  process.exitCode = 1;
});
