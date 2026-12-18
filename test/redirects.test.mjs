import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server.js';
import config from '../next.config.mjs';
import { getLegacyBlogRedirects } from '../config/legacy-blog-redirects.mjs';
import { getLegacyWorkRedirects } from '../config/legacy-work-redirects.mjs';

const origin = 'https://www.kaseyklimes.com';
async function check(source, destination) {
  const response = await unstable_getResponseFromNextConfig({ url: origin + source, nextConfig: config });
  assert.equal(response.status, 308, source);
  assert.equal(response.headers.get('location'), origin + destination);
}

test('renamed housing post preserves query strings and supports padded dates', async () => {
  for (const date of ['2023/5/2', '2023/05/02']) {
    await check(`/notes/${date}/density-doesnt-drive-housing-prices?ref=old`, '/blog/what-really-drives-housing-prices?ref=old');
  }
});

test('dated and undated Universal Heirloom links go straight to the current article', async () => {
  const oldSlug = 'universal-heirloom-what-if-everything-you-touched-was-made-to-last';
  const destination = '/blog/what-if-everything-you-touched-was-made-to-last';
  await check(`/notes/2024/12/22/${oldSlug}`, destination);
  await check(`/notes/${oldSlug}?ref=archive`, `${destination}?ref=archive`);
});

test('numbered and auto-generated Squarespace links resolve to the original posts', async () => {
  await check('/notes/2019/3/7/002-feedback-loops-of-thought', '/blog/feedback-loops-of-thought-power');
  await check('/notes/2020/3/10/rroyd8gwcp76u3yr7obgcyisl0145v', '/blog/the-pandemic-imperative');
});

test('every generated redirect has a real target and resolves through Next', async () => {
  for (const rule of getLegacyBlogRedirects()) {
    const source = rule.source.replace(':year(\\d{4})/:month(\\d{1,2})/:day(\\d{1,2})', '2020/1/2');
    await check(source, rule.destination);
  }
});

test('every legacy link embedded in blog content redirects', async () => {
  for (const file of readdirSync(new URL('../content/blog/', import.meta.url))) {
    const content = readFileSync(new URL(`../content/blog/${file}`, import.meta.url), 'utf8');
    for (const [url] of content.matchAll(/https:\/\/(?:www\.)?kaseyklimes\.com\/notes\/[^\s)]+/g)) {
      const response = await unstable_getResponseFromNextConfig({ url, nextConfig: config });
      assert.equal(response.status, 308, url);
    }
  }
});

test('current blog URLs and unknown legacy slugs are not redirected', async () => {
  for (const source of ['/blog/what-really-drives-housing-prices', '/notes/2023/5/2/missing-post']) {
    const response = await unstable_getResponseFromNextConfig({ url: origin + source, nextConfig: config });
    assert.equal(response.headers.get('location'), null);
  }
});

test('legacy Squarespace work URLs redirect to current pages', async () => {
  await check('/google-maps-ar', '/work/google');
  await check('/about?utm=x', '/?utm=x');
  for (const rule of getLegacyWorkRedirects()) await check(rule.source, rule.destination);
});

test('current work URLs are not redirected', async () => {
  const response = await unstable_getResponseFromNextConfig({ url: origin + '/work/google', nextConfig: config });
  assert.equal(response.headers.get('location'), null);
});
