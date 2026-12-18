import { readdirSync } from 'node:fs';

// Historical slugs that differ from the current Markdown filenames.
// Keep these aliases when renaming posts so inbound links remain valid.
export const legacyBlogAliases = {
  '001-what-the-hell-is-water': 'what-the-hell-is-water',
  '002-feedback-loops-of-thought': 'feedback-loops-of-thought-power',
  '003-nobody-to-shoot': 'nobody-to-shoot',
  '004-dynamics-of-scale-with-humans-and-capital': 'humans-capital-dynamics-of-scale-in-social-systems',
  '005-a-constructive-critique-of-data-as-labor': 'a-constructive-critique-of-data-as-labor',
  'an-augmented-mind-designing-a-personal-knowledge-base-with-notion':
    'an-augmented-mind-designing-a-knowledge-base-with-notion',
  'pandemic-imperative': 'the-pandemic-imperative',
  'rroyd8gwcp76u3yr7obgcyisl0145v': 'the-pandemic-imperative',
  'a-state-of-digital-nature':
    'a-state-of-digital-nature-cancel-culture-the-gamification-of-political-discourse',
  'big-salaries-vote-republican-but-high-property-values-vote-democrat-why-1':
    'big-salaries-vote-republican-but-high-property-values-vote-democrat-why',
  'density-doesnt-drive-housing-prices': 'what-really-drives-housing-prices',
  'why-america-needs-villages': 'the-urban-form-of-loneliness-why-america-needs-villages',
  'universal-heirloom-what-if-everything-you-touched-was-made-to-last':
    'what-if-everything-you-touched-was-made-to-last',
};

export function getLegacyBlogRedirects() {
  const slugs = readdirSync(new URL('../content/blog/', import.meta.url))
    .filter(file => file.endsWith('.md'))
    .map(file => file.slice(0, -3));
  const targets = { ...Object.fromEntries(slugs.map(slug => [slug, slug])), ...legacyBlogAliases };

  return Object.entries(targets).flatMap(([oldSlug, slug]) => {
    if (!slugs.includes(slug)) throw new Error(`Missing blog redirect target: ${slug}`);
    // Match dates independently of frontmatter: some posts were republished.
    return [
      `/notes/:year(\\d{4})/:month(\\d{1,2})/:day(\\d{1,2})/${oldSlug}`,
      `/notes/${oldSlug}`,
    ].map(source => ({ source, destination: `/blog/${slug}`, permanent: true }));
  });
}
