import { LocaleProvider } from "@pomeg-dev/nextpress-client/i18n";
import { GTM } from "@pomeg-dev/nextpress-client/analytics";
import { getSettings } from "@/nextpress.config";
import { PostsProbe } from "@/components/posts-probe";

const messages = { en: {} };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings(["blogname", "google_tag_manager_id"]);

  return (
    <LocaleProvider messages={messages}>
      <html lang="en">
        <body>
          <GTM gtmId={settings.google_tag_manager_id || undefined} />
          {children}
          <PostsProbe />
        </body>
      </html>
    </LocaleProvider>
  );
}
