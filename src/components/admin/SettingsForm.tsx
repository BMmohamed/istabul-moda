"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { saveSettings } from "@/app/admin/actions";
import { usePrefs } from "@/components/providers/PrefsProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { formatMoney, roundSecondary } from "@/lib/currency";
import type { CurrencyCode, StoreSettings } from "@/types/store";
import { SingleImage } from "./ImageInputs";
import { EnglishFields, SaveBar, Section, SelectField, TabPanel, Tabs, TextField, Toggle, btnPrimary, useAdminT } from "./ui";

type Form = Omit<StoreSettings, "exchange_rate"> & { exchange_rate: string };

const CURRENCIES: CurrencyCode[] = ["USD", "SYP", "TRY"];

type TabKey = "store" | "contact" | "currency";
const TAB_ORDER: TabKey[] = ["store", "contact", "currency"];
const tabOf = (field: string): TabKey =>
  /^(whatsapp|instagram|facebook)/.test(field) ? "contact" : /currency|exchange/.test(field) ? "currency" : "store";

export function SettingsForm({ initial }: { initial: StoreSettings }) {
  const t = useAdminT();
  const { locale } = usePrefs();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState<Form>({ ...initial, exchange_rate: String(initial.exchange_rate) });
  const [errors, setErrors] = useState<string[]>([]);
  const [tab, setTab] = useState<TabKey>("store");
  const [pending, start] = useTransition();
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((s) => ({ ...s, [k]: v }));
  const str = (k: keyof Form) => ((f[k] as string | null | undefined) ?? "") as string;

  const err = (field: string) => {
    if (!errors.includes(field)) return null;
    return (t.settings.errors as Record<string, string>)[field] ?? t.editor.errors.invalid;
  };

  const rate = Number(f.exchange_rate) || 0;
  const sample = 50;
  const secondary = f.secondary_currency ?? (f.primary_currency === "USD" ? "SYP" : "USD");
  const allowedDefault = f.enable_dual_currency && f.secondary_currency ? [f.primary_currency, f.secondary_currency] : [f.primary_currency];

  const save = () =>
    start(async () => {
      setErrors([]);
      const res = await saveSettings({
        ...f,
        exchange_rate: rate,
        whatsapp_number: f.whatsapp_number ?? "",
        default_currency: allowedDefault.includes(f.default_currency) ? f.default_currency : f.primary_currency,
      });
      if (!res.ok) {
        const fields = res.fields ?? [];
        setErrors(fields);
        const target = TAB_ORDER.find((k) => fields.some((x) => tabOf(x) === k));
        if (target) setTab(target);
        toast(t.common.error);
        return;
      }
      toast(t.settings.saved);
      router.refresh();
    });

  const pair = (arKey: keyof Form, enKey: keyof Form, arLabel: string, enLabel: string) => ({ arKey, enKey, arLabel, enLabel });
  const texts = [
    pair("store_name_ar", "store_name_en", t.settings.storeNameAr, t.settings.storeNameEn),
    pair("tagline_ar", "tagline_en", t.settings.taglineAr, t.settings.taglineEn),
    pair("announcement_ar", "announcement_en", t.settings.announcementAr, t.settings.announcementEn),
    pair("hero_badge_ar", "hero_badge_en", t.settings.heroBadgeAr, t.settings.heroBadgeEn),
    pair("hero_title_ar", "hero_title_en", t.settings.heroTitleAr, t.settings.heroTitleEn),
  ];

  return (
    <div className="space-y-5 pb-24">
      <h1 className="text-2xl font-bold">{t.settings.title}</h1>
      <Tabs
        id="settings"
        value={tab}
        onChange={setTab}
        tabs={TAB_ORDER.map((key) => ({ key, label: t.settings.tabs[key], error: errors.some((e) => tabOf(e) === key) }))}
      />
      <TabPanel id="settings" name="store" active={tab}>
        <div className="max-w-2xl space-y-5">
        <Section title={t.settings.identity}>
          {texts.map((p) => (
            <TextField key={p.arKey} label={p.arLabel} value={str(p.arKey)} onChange={(v) => set(p.arKey, v as never)} error={err(p.arKey)} />
          ))}
          <EnglishFields>
            {texts.map((p) => (
              <TextField key={p.enKey} label={p.enLabel} value={str(p.enKey)} dir="ltr" onChange={(v) => set(p.enKey, v as never)} />
            ))}
          </EnglishFields>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SingleImage label={t.settings.logo} value={f.logo_url} onChange={(v) => v && set("logo_url", v)} folder="brand" maxWidth={512} allowClear={false} />
            <SingleImage label={t.settings.hero} value={f.hero_image_url ?? null} onChange={(v) => set("hero_image_url", v)} folder="hero" aspect="aspect-[4/5]" maxWidth={1600} />
          </div>
        </Section>
        </div>
      </TabPanel>
      <TabPanel id="settings" name="contact" active={tab}>
        <div className="max-w-2xl space-y-5">
          <Section title="WhatsApp">
            <TextField
              label={t.settings.whatsapp}
              value={f.whatsapp_number ?? ""}
              onChange={(v) => set("whatsapp_number", v)}
              dir="ltr"
              inputMode="tel"
              placeholder="9639XXXXXXXX"
              hint={t.settings.whatsappHint}
              error={err("whatsapp_number") && t.settings.errors.whatsapp}
            />
          </Section>

          <Section title={t.settings.socials}>
            <TextField label="Instagram" value={f.instagram_url ?? ""} onChange={(v) => set("instagram_url", v)} dir="ltr" placeholder="https://instagram.com/…" error={err("instagram_url")} />
            <TextField label="Facebook" value={f.facebook_url ?? ""} onChange={(v) => set("facebook_url", v)} dir="ltr" placeholder="https://facebook.com/…" error={err("facebook_url")} />
          </Section>
        </div>
      </TabPanel>
      <TabPanel id="settings" name="currency" active={tab}>
        <div className="max-w-2xl space-y-5">
          <Section title={t.settings.currency}>
            <SelectField label={t.settings.primary} value={f.primary_currency} onChange={(v) => set("primary_currency", v as CurrencyCode)} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
            <Toggle
              label={t.settings.dual}
              checked={f.enable_dual_currency}
              onChange={(v) => setF((s) => ({ ...s, enable_dual_currency: v, secondary_currency: v ? (s.secondary_currency ?? secondary) : s.secondary_currency }))}
            />
            {f.enable_dual_currency && (
              <>
                <SelectField
                  label={t.settings.secondary}
                  value={f.secondary_currency ?? ""}
                  onChange={(v) => set("secondary_currency", v as CurrencyCode)}
                  options={CURRENCIES.filter((c) => c !== f.primary_currency).map((c) => ({ value: c, label: c }))}
                />
                {err("secondary_currency") && <p className="text-xs text-red-700">{t.settings.errors.secondary_currency}</p>}
                <TextField
                  label={t.settings.rate(f.primary_currency, f.secondary_currency ?? secondary)}
                  type="number"
                  inputMode="decimal"
                  value={f.exchange_rate}
                  onChange={(v) => set("exchange_rate", v)}
                  error={err("exchange_rate")}
                />
                <p className="border border-line bg-mist px-3 py-2 text-sm tabular-nums" aria-live="polite">
                  <span className="font-semibold">{t.settings.preview}: </span>
                  {rate > 0
                    ? t.settings.previewText(
                        formatMoney(sample, f.primary_currency, locale),
                        formatMoney(roundSecondary(sample, rate), f.secondary_currency ?? secondary, locale),
                      )
                    : "—"}
                </p>
              </>
            )}
            <SelectField
              label={t.settings.defaultCurrency}
              value={allowedDefault.includes(f.default_currency) ? f.default_currency : f.primary_currency}
              onChange={(v) => set("default_currency", v as CurrencyCode)}
              options={allowedDefault.map((c) => ({ value: c, label: c }))}
            />
          </Section>
        </div>
      </TabPanel>

      <SaveBar aboveNav>
        <button type="button" onClick={save} disabled={pending} className={`${btnPrimary} w-full md:w-auto md:min-w-48`}>
          <Save className="size-4" />
          {pending ? t.common.saving : t.common.save}
        </button>
      </SaveBar>
    </div>
  );
}
