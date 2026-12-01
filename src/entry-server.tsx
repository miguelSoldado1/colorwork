import { createMemoryHistory } from "@tanstack/react-router";
import { renderToString } from "react-dom/server";
import { App } from "@/app";
import { createAppRouter } from "@/router";
import { prerenderPages as achievementsPages } from "@/routes/achievements";
import { prerenderPages as homePages } from "@/routes/index";
import { prerenderPages as photoPages } from "@/routes/photo-to-pixel-art";
import { prerenderPages as playPages } from "@/routes/play.$levelId";
import { prerenderPages as privacyPages } from "@/routes/privacy";

export function prerenderPages() {
  return Promise.all(
    [...homePages, ...achievementsPages, ...photoPages, ...privacyPages, ...playPages].map(async (page) => ({
      ...page,
      html: await render(page.path),
    }))
  );
}

async function render(path: string) {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  await router.load();
  return renderToString(<App router={router} />);
}
