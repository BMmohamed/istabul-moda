import "server-only";
import { getAdminDict } from "@/i18n/admin";
import { getPrefs } from "@/lib/prefs";

/** Admin dictionary + locale/settings for Server Components. */
export async function adminContext() {
  const prefs = await getPrefs();
  return { ...prefs, at: getAdminDict(prefs.locale) };
}
