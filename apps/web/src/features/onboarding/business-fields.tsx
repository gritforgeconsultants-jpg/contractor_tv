"use client";
import type { BusinessProfileInput, CampaignObjective } from "@ctv/contracts";
import { Button, Chips, Field, Input, MoneyInput, Select } from "@ctv/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useFormContext } from "react-hook-form";
import { AreaPicker } from "@/components/area-picker";
import { ColorField } from "@/components/color-field";
import { UploadButton } from "@/components/upload-button";
import { CommercialFrame } from "@/features/studio/player";
import { industryLabel, industryServices, objectiveLabel, options } from "@/lib/labels";
import { useAssets } from "@/services/queries";

/** Business profile fields, shared by onboarding and settings so the two can never disagree. */
export const emptyBusiness: BusinessProfileInput = {
  businessName: "",
  industry: "roofing",
  website: "",
  phone: "",
  address: { street: "", city: "", state: "TX", zip: "" },
  contactName: "",
  contactEmail: "",
  licenseNumber: "",
  logoAssetId: null,
  logoUrl: null,
  brandColors: { primary: "#12355B", secondary: "#F2A541" },
  services: [],
  serviceAreas: [],
  averageJobValueCents: 0,
  monthlyBudgetCents: 0,
  objectives: [],
};
const useBusinessForm = () => useFormContext<BusinessProfileInput>();

export function CompanyFields() {
  const { register, formState, setValue } = useBusinessForm();
  const e = formState.errors;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Business name" error={e.businessName?.message} required>
        <Input autoComplete="organization" {...register("businessName")} />
      </Field>
      <Field label="Trade" error={e.industry?.message} required>
        <Select
          {...register("industry", { onChange: () => setValue("services", [], { shouldDirty: true }) })}
        >
          {options(industryLabel).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Website" error={e.website?.message} required>
        <Input inputMode="url" autoComplete="url" placeholder="yourcompany.com" {...register("website")} />
      </Field>
      <Field
        label="Business phone"
        hint="Calls from your ads forward here."
        error={e.phone?.message}
        required
      >
        <Input inputMode="tel" autoComplete="tel" {...register("phone")} />
      </Field>
      <Field label="Street address" className="sm:col-span-2" error={e.address?.street?.message} required>
        <Input autoComplete="street-address" {...register("address.street")} />
      </Field>
      <Field label="City" error={e.address?.city?.message} required>
        <Input autoComplete="address-level2" {...register("address.city")} />
      </Field>
      <div className="grid grid-cols-2 gap-5">
        <Field label="State" error={e.address?.state?.message} required>
          <Input maxLength={2} autoComplete="address-level1" {...register("address.state")} />
        </Field>
        <Field label="ZIP code" error={e.address?.zip?.message} required>
          <Input inputMode="numeric" maxLength={5} autoComplete="postal-code" {...register("address.zip")} />
        </Field>
      </div>
      <Field label="Contact name" error={e.contactName?.message} required>
        <Input autoComplete="name" {...register("contactName")} />
      </Field>
      <Field label="Contact email" error={e.contactEmail?.message} required>
        <Input type="email" autoComplete="email" {...register("contactEmail")} />
      </Field>
      <Field
        label="License number"
        optional
        hint="Some states require it in advertising."
        error={e.licenseNumber?.message}
      >
        <Input {...register("licenseNumber")} />
      </Field>
    </div>
  );
}

export function BrandFields() {
  const { watch, setValue } = useBusinessForm();
  const [colors, logoAssetId, businessName, phone, website] = watch([
    "brandColors",
    "logoAssetId",
    "businessName",
    "phone",
    "website",
  ]);
  const assets = useAssets().data ?? [];
  const logo = assets.find((a) => a.id === logoAssetId);
  const set = (brandColors: typeof colors) => setValue("brandColors", brandColors, { shouldDirty: true });
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-2">
      <div className="space-y-5">
        <Field
          group
          label="Company logo"
          hint="PNG with a clear background works best. No logo? We use your business name."
        >
          <div className="flex flex-wrap items-center gap-3">
            {logo && (
              // eslint-disable-next-line @next/next/no-img-element -- signed or in-browser URL
              <img
                src={logo.url}
                alt="Your logo"
                className="h-14 max-w-40 rounded-lg border border-line bg-white object-contain p-2"
              />
            )}
            <UploadButton
              kinds={["logo"]}
              onUploaded={(a) => setValue("logoAssetId", a.id, { shouldDirty: true })}
            >
              {logo ? "Replace logo" : "Upload logo"}
            </UploadButton>
            {logo && (
              <Button variant="ghost" onClick={() => setValue("logoAssetId", null, { shouldDirty: true })}>
                Remove
              </Button>
            )}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <ColorField
            label="Main color"
            value={colors.primary}
            onChange={(primary) => set({ ...colors, primary })}
          />
          <ColorField
            label="Accent color"
            value={colors.secondary}
            onChange={(secondary) => set({ ...colors, secondary })}
          />
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-sm font-semibold">How it looks on TV</p>
        <CommercialFrame
          label="Sample end card with your colors"
          assets={assets}
          creative={{
            brandColors: colors,
            businessName,
            phone,
            qrUrl: website,
            logoAssetId: logoAssetId ?? null,
            scenes: [
              {
                id: "end",
                label: "End",
                durationSec: 5,
                backdrop: "brand",
                assetId: null,
                headline: businessName || "Your business",
                subline: "Call or scan today.",
                voiceover: "",
                textPosition: "center",
                showLogo: true,
                showPhone: true,
                showQr: true,
              },
            ],
          }}
        />
      </div>
    </div>
  );
}

export function ServicesFields() {
  const { watch, control, formState } = useBusinessForm();
  const [industry, services] = watch(["industry", "services"]);
  const [custom, setCustom] = useState("");
  const all = [...new Set([...industryServices[industry], ...services])];
  return (
    <Controller
      control={control}
      name="services"
      render={({ field }) => {
        const add = () => {
          const v = custom.trim();
          if (v && !field.value.includes(v)) field.onChange([...field.value, v]);
          setCustom("");
        };
        return (
          <div className="space-y-5">
            <Field group label="Services you offer" error={formState.errors.services?.message}>
              <Chips
                options={all.map((s) => ({ value: s, label: s }))}
                value={field.value}
                onChange={field.onChange}
              />
            </Field>
            <div className="flex max-w-md items-end gap-2">
              <Field label="Add another service" className="flex-1">
                <Input
                  value={custom}
                  maxLength={60}
                  onChange={(e) => setCustom(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      add();
                    }
                  }}
                />
              </Field>
              <Button variant="secondary" onClick={add}>
                <Plus /> Add
              </Button>
            </div>
          </div>
        );
      }}
    />
  );
}

export function AreaFields() {
  const { control, formState } = useBusinessForm();
  return (
    <Controller
      control={control}
      name="serviceAreas"
      render={({ field }) => (
        <AreaPicker
          include={field.value}
          exclude={[]}
          allowExclusions={false}
          allowTerritories={false}
          error={formState.errors.serviceAreas?.message}
          onChange={(a) => field.onChange(a.include)}
        />
      )}
    />
  );
}

export function BudgetFields() {
  const { control, formState } = useBusinessForm();
  const e = formState.errors;
  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Controller
          control={control}
          name="averageJobValueCents"
          render={({ field }) => (
            <Field
              label="Average job value"
              hint="A rough number is fine. It helps judge whether a lead is worth its cost."
              error={e.averageJobValueCents?.message}
              required
            >
              <MoneyInput value={field.value || null} onChange={(v) => field.onChange(v ?? 0)} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="monthlyBudgetCents"
          render={({ field }) => (
            <Field
              label="Monthly advertising budget"
              hint="You can change it for every campaign. Below about $1,500, results are hard to measure."
              error={e.monthlyBudgetCents?.message}
              required
            >
              <MoneyInput value={field.value || null} onChange={(v) => field.onChange(v ?? 0)} />
            </Field>
          )}
        />
      </div>
      <Controller
        control={control}
        name="objectives"
        render={({ field }) => (
          <Field group label="What do you want from TV advertising?" error={e.objectives?.message}>
            <Chips<CampaignObjective>
              options={options(objectiveLabel)}
              value={field.value}
              onChange={field.onChange}
            />
          </Field>
        )}
      />
    </div>
  );
}
