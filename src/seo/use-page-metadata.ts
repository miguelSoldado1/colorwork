import { useEffect } from "react";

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

export function usePageMetadata({ description, path, socialImage, title }: PageMetadata) {
  const { alt: imageAlt, path: imagePath } = socialImage ?? DEFAULT_SOCIAL_IMAGE;

  useEffect(() => {
    const canonicalUrl = new URL(path, import.meta.env.VITE_SITE_URL).toString();
    const imageUrl = new URL(imagePath, import.meta.env.VITE_SITE_URL).toString();

    document.title = title;
    setMetaContent("name", "description", description);
    setMetaContent("property", "og:title", title);
    setMetaContent("property", "og:description", description);
    setMetaContent("property", "og:url", canonicalUrl);
    setMetaContent("name", "twitter:title", title);
    setMetaContent("name", "twitter:description", description);
    setMetaContent("property", "og:image", imageUrl);
    setMetaContent("property", "og:image:alt", imageAlt);
    setMetaContent("name", "twitter:image", imageUrl);
    setMetaContent("name", "twitter:image:alt", imageAlt);
    setCanonicalUrl(canonicalUrl);
  }, [description, imageAlt, imagePath, path, title]);
}

function setMetaContent(attribute: "name" | "property", key: string, content: string) {
  const meta = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  meta?.setAttribute("content", content);
}

function setCanonicalUrl(url: string) {
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = url;
}
