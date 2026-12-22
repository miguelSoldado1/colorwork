const DEFAULT_SOCIAL_IMAGE = {
  alt: "Colorwork color-by-number board with a pixel art character half painted and numbered cells left to color",
  path: "/social-preview.png",
};

interface SocialImage {
  alt: string;
  path: string;
}

interface PageMetadata {
  description: string;
  path: string;
  socialImage?: SocialImage;
  title: string;
}

export function pageHead({ description, path, socialImage, title }: PageMetadata) {
  const image = socialImage ?? DEFAULT_SOCIAL_IMAGE;
  const canonicalUrl = new URL(path, import.meta.env.VITE_SITE_URL).toString();
  const imageUrl = new URL(image.path, import.meta.env.VITE_SITE_URL).toString();

  return {
    links: [{ href: canonicalUrl, rel: "canonical" }],
    meta: [
      { title },
      { content: description, name: "description" },
      { content: title, property: "og:title" },
      { content: description, property: "og:description" },
      { content: canonicalUrl, property: "og:url" },
      { content: imageUrl, property: "og:image" },
      { content: image.alt, property: "og:image:alt" },
      { content: title, name: "twitter:title" },
      { content: description, name: "twitter:description" },
      { content: imageUrl, name: "twitter:image" },
      { content: image.alt, name: "twitter:image:alt" },
    ],
  };
}
