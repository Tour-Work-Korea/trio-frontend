import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const origin = 'https://ddakji.kr';
const koreaTime = Date.now() + 9 * 60 * 60 * 1000;
const koreaDate = offset => new Date(koreaTime + offset * 86_400_000)
  .toISOString().slice(0, 10);
const listRoutes = ['guesthouses', 'contents', 'community', 'employ'];
const detailPathPattern = /^(guesthouses|contents|employ)\/[1-9]\d*$/;
const routes = {
  guesthouses: {
    endpoint: 'guesthouses',
    title: 'guesthouseName',
    descriptions: ['guesthouseShortIntro', 'guesthouseLongDesc'],
    body: ['guesthouseShortIntro', 'guesthouseLongDesc'],
    fallback: 'webSeo.guesthouse.description',
  },
  contents: {
    endpoint: 'parties',
    title: 'partyTitle',
    descriptions: ['extraInfo', 'partySchedule'],
    body: ['partySchedule', 'extraInfo'],
    fallback: 'webSeo.content.description',
  },
  employ: {
    endpoint: 'recruits',
    title: 'recruitTitle',
    descriptions: ['recruitShortDescription', 'recruitDetail'],
    body: ['recruitShortDescription', 'workType', 'workDuration', 'workPart', 'recruitCondition', 'recruitDetail'],
    fallback: 'webSeo.recruit.description',
  },
};

const escapeHtml = value => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

const text = value => typeof value === 'string'
  ? value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
  : '';

function addCanonical(template, url) {
  return template.replace('</head>', () =>
    `    <link rel="canonical" href="${url}" />\n    <meta property="og:url" content="${url}" />\n  </head>`,
  );
}

function render(template, url, title, description, article) {
  const titleHtml = escapeHtml(title);
  const descriptionHtml = escapeHtml(description);
  const metaValues = {
    'name="description"': descriptionHtml,
    'property="og:title"': titleHtml,
    'property="og:description"': descriptionHtml,
    'name="twitter:title"': titleHtml,
    'name="twitter:description"': descriptionHtml,
  };
  let html = template.replace(/<title>[^<]*<\/title>/, () => `<title>${titleHtml}</title>`);
  for (const [attribute, value] of Object.entries(metaValues)) {
    const tag = new RegExp(`<meta\\s+${attribute}\\s+content="[^"]*"\\s*/?>`);
    if (!tag.test(html)) throw new Error(`Missing template metadata: ${attribute}`);
    html = html.replace(tag, () => `<meta ${attribute} content="${value}" />`);
  }
  if (article) {
    const mount = '<div id="root"></div>';
    if (!html.includes(mount)) throw new Error('Missing app root in the HTML template');
    html = html.replace(mount, () => `<div id="root">${article}</div>`);
  }
  return addCanonical(html, url);
}

const locations = sitemap => [...sitemap.matchAll(/<loc>https:\/\/ddakji\.kr\/([^<]+)<\/loc>/g)]
  .map(match => match[1]).filter(path => detailPathPattern.test(path));

function articleFor(route, name, record, fields, description) {
  const paragraphs = new Set(fields.map(key => text(record[key])).filter(Boolean));
  if (route === 'contents' && record.partyStartDateTime) {
    const raw = record.partyStartDateTime;
    const date = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(raw) ? raw : `${raw}+09:00`);
    if (!Number.isNaN(date.getTime())) {
      paragraphs.add(new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul', dateStyle: 'long', timeStyle: 'short',
      }).format(date));
    }
  }
  if (!paragraphs.size) paragraphs.add(description);
  const body = [...paragraphs].map(value => `<p>${escapeHtml(value)}</p>`).join('');
  return `<main><article><h1>${escapeHtml(name)}</h1>${body}</article></main>`;
}

async function generate() {
  const [dist, output, includeDetails] = process.argv.slice(2);
  const catalog = JSON.parse(await readFile(
    new URL('../../../packages/app/src/locales/ko.json', import.meta.url),
    'utf8',
  ));
  const home = join(dist, 'index.html');
  const template = await readFile(home, 'utf8');
  await mkdir(join(output, 'list'), {recursive: true});
  for (const route of listRoutes) {
    await writeFile(join(output, 'list', route), render(
      template, `${origin}/${route}`,
      catalog[`webSeo.${route}.title`], catalog[`webSeo.${route}.description`],
    ));
  }
  await writeFile(home, addCanonical(template, `${origin}/`));
  if (includeDetails !== 'true') return;

  const sitemapPath = join(dist, 'sitemap.xml');
  const sitemap = await readFile(sitemapPath, 'utf8');
  const current = new Set(locations(sitemap));
  const deleted = new Set();
  const urls = [...current];
  const api = new URL(process.env.API_BASE_URL);
  if (api.protocol !== 'https:') throw new Error('Expected an HTTPS API_BASE_URL');
  api.pathname = api.pathname.replace(/\/?$/, '/');
  await mkdir(join(output, 'details'), {recursive: true});
  for (const route of Object.keys(routes)) {
    await mkdir(join(output, 'details', route), {recursive: true});
  }

  async function writeDetail(path) {
    const [route, id] = path.split('/');
    const config = routes[route];
    const url = new URL(`user/${config.endpoint}/${id}`, api);
    if (route === 'guesthouses') {
      url.search = new URLSearchParams({
        checkIn: koreaDate(0),
        checkOut: koreaDate(1),
        guestCount: '1',
      });
    }
    const response = await fetch(url, {
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404 || response.status === 410) {
      deleted.add(path);
      return;
    }
    if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
    const record = await response.json();
    const name = text(record?.[config.title]);
    if (!name) throw new Error(`Missing public title for ${path}`);
    const title = catalog['webSeo.detail.title'].replace('{{name}}', () => name);
    const description = config.descriptions.map(key => text(record[key])).find(Boolean)
      || catalog[config.fallback].replace('{{name}}', () => name);
    await writeFile(join(output, 'details', path), render(
      template, `${origin}/${path}`, title, [...description].slice(0, 160).join(''),
      articleFor(route, name, record, config.body, description),
    ));
  }

  for (let offset = 0; offset < urls.length; offset += 8) {
    await Promise.all(urls.slice(offset, offset + 8).map(writeDetail));
  }
  const filtered = sitemap.replace(
    /[ \t]*<url>\s*<loc>https:\/\/ddakji\.kr\/([^<]+)<\/loc>\s*<\/url>\r?\n?/g,
    (entry, path) => deleted.has(path) ? '' : entry,
  );
  const temporaryPath = `${sitemapPath}.tmp`;
  await writeFile(temporaryPath, filtered);
  await rename(temporaryPath, sitemapPath);
  console.log(`Generated ${current.size - deleted.size} detail pages; excluded ${deleted.size} deleted URLs from the sitemap.`);
}

generate().catch(error => {
  console.error(`Search HTML generation failed: ${error.message}`);
  process.exitCode = 1;
});
