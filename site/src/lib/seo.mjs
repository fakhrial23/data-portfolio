// Social-preview metadata (Open Graph + Twitter card). Pure: strings in, tag list out.
// LinkedIn and others need ABSOLUTE urls for the image, so url/image tags are only emitted when the
// site origin is known (SITE_URL at build time); otherwise they are left out rather than wrong.

const MAX_DESCRIPTION = 200;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

function tidy(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > MAX_DESCRIPTION ? `${clean.slice(0, MAX_DESCRIPTION - 1).trimEnd()}…` : clean;
}

/**
 * @param {{origin?: string, pagePath: string, imagePath: string, title: string, description?: string,
 *   siteName: string, imageAlt: string}} input
 *   origin: e.g. 'https://user.github.io' (no path); pagePath/imagePath already include any base path.
 * @returns {{canonical: string | null, tags: {property?: string, name?: string, content: string}[]}}
 */
export function socialMeta({ origin, pagePath, imagePath, title, description, siteName, imageAlt }) {
  const absolute = (path) => (origin ? new URL(path, origin).href : null);
  const pageUrl = absolute(pagePath);
  const imageUrl = absolute(imagePath);
  const text = tidy(description);

  const tags = [
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:site_name', content: siteName },
    text && { property: 'og:description', content: text },
    pageUrl && { property: 'og:url', content: pageUrl },
    imageUrl && { property: 'og:image', content: imageUrl },
    imageUrl && { property: 'og:image:width', content: String(OG_IMAGE_WIDTH) },
    imageUrl && { property: 'og:image:height', content: String(OG_IMAGE_HEIGHT) },
    imageUrl && imageAlt && { property: 'og:image:alt', content: imageAlt },
    { name: 'twitter:card', content: imageUrl ? 'summary_large_image' : 'summary' },
    { name: 'twitter:title', content: title },
    text && { name: 'twitter:description', content: text },
    imageUrl && { name: 'twitter:image', content: imageUrl },
  ].filter((tag) => tag && tag.content);

  return { canonical: pageUrl, tags };
}
