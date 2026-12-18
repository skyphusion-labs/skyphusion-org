import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from "node:fs";
import worker from './src/index.ts';

const mockAssets = {
  fetch: async () => new Response('Mocked Vanilla Static HTML Payload'),
};

describe('Skyphusion Org Landing Site Router', () => {
  it('should process root request headers and execute cleanly', async () => {
    const request = new Request('https://skyphusion.org', {
      method: 'GET',
    });

    const response = await worker.fetch(request, { ASSETS: mockAssets });

    expect(response.status).toBe(200);
  });

  it('should 301 redirect www to the apex domain', async () => {
    const request = new Request('https://www.skyphusion.org/projects', {
      method: 'GET',
    });

    const response = await worker.fetch(request, { ASSETS: mockAssets });

    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('https://skyphusion.org/projects');
  });

  it('should return health JSON without hitting assets', async () => {
    const request = new Request('https://skyphusion.org/health', {
      method: 'GET',
    });

    const assetsFetch = vi.fn();
    const response = await worker.fetch(request, {
      ASSETS: { fetch: assetsFetch },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(assetsFetch).not.toHaveBeenCalled();
    await expect(response.json()).resolves.toEqual({ ok: true, service: 'skyphusion-org' });
  });
});

describe('Pagefeather is the flagship (fl1218)', () => {
  const read = (f: string) => readFileSync(new URL(`./public/${f}`, import.meta.url), 'utf8');
  const html = read('index.html');
  const llms = read('llms.txt');
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
  const graph: Array<Record<string, unknown>> = ld['@graph'];

  it('names Pagefeather in the title, meta description, OG and Twitter tags', () => {
    expect(html).toMatch(/<title>Pagefeather: WordPress and WooCommerce on Cloudflare Workers/);
    for (const re of [
      /<meta name="description" content="Pagefeather runs WordPress and WooCommerce on Cloudflare Workers/,
      /<meta property="og:title" content="Pagefeather:/,
      /<meta property="og:description" content="Pagefeather, the Skyphusion Labs flagship/,
      /<meta name="twitter:title" content="Pagefeather:/,
      /<meta name="twitter:description" content="Pagefeather, the Skyphusion Labs flagship/,
    ]) {
      expect(html).toMatch(re);
    }
    expect(html).toContain('<link rel="canonical" href="https://skyphusion.org/" />');
  });

  it('has a Pagefeather flagship section and card with CTAs, ahead of Vivijure', () => {
    const section = html.indexOf('<section id="pagefeather" class="flagship" data-flagship="pagefeather"');
    const card = html.indexOf('data-flagship-card="pagefeather"');
    const vivijure = html.indexOf('<section id="vivijure"');
    expect(section).toBeGreaterThan(-1);
    expect(card).toBeGreaterThan(section);
    expect(vivijure).toBeGreaterThan(card);
    expect(html).toMatch(/<h2 id="pagefeather-title">Pagefeather<\/h2>/);
    expect(html).toMatch(/data-cta="pagefeather"[^>]*>\s*<span class="btn-label">Meet Pagefeather/);
    expect(html).toContain('href="https://github.com/skyphusion-labs/pagefeather"');
    expect(html.indexOf('href="https://pagefeather.dev"')).toBeLessThan(vivijure);
  });

  it('states the limits next to the claim', () => {
    const section = html.slice(html.indexOf('<section id="pagefeather"'), html.indexOf('<section id="vivijure"'));
    expect(section).toContain('pre-alpha');
    expect(section).toContain('no hosted Pagefeather service');
    expect(section).toContain('/docs/guide/limits.md');
    expect(section).toContain('v0.5.0');
  });

  it('JSON-LD has a Pagefeather SoftwareApplication, and the Organization names it', () => {
    const app = graph.find((n) => n['@id'] === 'https://skyphusion.org/#pagefeather');
    expect(app?.['@type']).toBe('SoftwareApplication');
    expect(app?.name).toBe('Pagefeather');
    expect(app?.softwareVersion).toBe('0.5.0');
    const org = graph.find((n) => n['@type'] === 'Organization')!;
    expect(String(org.description)).toContain('main product is Pagefeather');
    expect(org.owns).toEqual({ '@id': 'https://skyphusion.org/#pagefeather' });
  });

  it('lists Pagefeather first in llms.txt', () => {
    expect(llms).toMatch(/^## Flagship: Pagefeather$/m);
    expect(llms.indexOf('pagefeather.dev')).toBeLessThan(llms.indexOf('vivijure.dev'));
  });

  it('states the licence and non-affiliation, and makes no hosted-service claim', () => {
    expect(html).toContain('GPL-2.0-or-later');
    expect(html).toContain('https://spdx.org/licenses/GPL-2.0-or-later.html');
    expect(html).toMatch(/not affiliated with or endorsed by WordPress\.org/);
    const pf = html.slice(html.indexOf('<section id="pagefeather"'), html.indexOf('<section id="vivijure"'));
    expect(pf).not.toMatch(/sign up|signup|free trial|our cloud|managed|we host|production-ready/i);
    expect(html).not.toMatch(/aggregateRating|"review"/);
  });

  it('never names another product first in a "product focus" clause', () => {
    const clauses = html.match(/product focus[^.;]*/gi) ?? [];
    for (const c of clauses) {
      const pf = c.indexOf('Pagefeather');
      expect(pf, c).toBeGreaterThan(-1);
      for (const other of ['Vivijure', 'Postern']) {
        const i = c.indexOf(other);
        if (i > -1) expect(pf, c).toBeLessThan(i);
      }
    }
    expect(html).not.toMatch(/Product focus (is|remains|stays) Vivijure/i);
  });

  it('uses no em or en dashes', () => {
    for (const text of [html, llms]) expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});
