import { useState, type FormEvent } from 'react';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';
import { useCompanyScope } from '@/store/company_scope_store';
import { useToast } from '@/components/toast';
import { Modal } from '@/components/modal';
import { FormField, SelectField, TextAreaField, CheckField } from '@/components/form_field';
import { ImageUpload } from '@/components/image_upload';

/**
 * Dashboard Quick Actions — legacy parity (MIGRATION-MATRIX §4.3).
 *
 * The legacy dashboard opened inline Bootstrap create-modals for Company
 * Info, About, Services and Impacts, each gated individually on the
 * matching `add <module>` permission. This component reproduces that: the
 * button is shown only when the actor holds the `add*` permission, and it
 * opens a modal with that module's create form (reusing the shared form
 * primitives) rather than navigating to — and being blocked by — the
 * `view*`-gated module page.
 *
 * No new workflow: the payloads and business rules are exactly those of the
 * module pages (pool About/Services/Impacts + CompanyInfo), so the backend
 * remains authoritative.
 */

export type QuickCreateKind = 'companyInfo' | 'about' | 'services' | 'impacts';

interface QuickCreateModalProps {
  kind: QuickCreateKind;
  open: boolean;
  onClose: () => void;
  /** Called after a successful create so the dashboard can refresh counts. */
  onCreated: () => Promise<void> | void;
}

interface PoolForm {
  text: string;
  title: string;
  sub_title: string;
  impact_name: string;
  number: string;
  image: string;
  status: boolean;
  companiesInfo_id: number[];
}

const EMPTY_POOL: PoolForm = {
  text: '',
  title: '',
  sub_title: '',
  impact_name: '',
  number: '',
  image: '',
  status: false,
  companiesInfo_id: [],
};

interface SiteForm {
  company_name: string;
  company_id: number | '';
  contact_title: string;
  about_us_title: string;
  our_services_title: string;
  impacts_title: string;
  products_title: string;
  mission_title: string;
  vision_title: string;
  faq_title: string;
  gallery_title: string;
  header_image: string;
  status: boolean;
}

const EMPTY_SITE: SiteForm = {
  company_name: '',
  company_id: '',
  contact_title: '',
  about_us_title: '',
  our_services_title: '',
  impacts_title: '',
  products_title: '',
  mission_title: '',
  vision_title: '',
  faq_title: '',
  gallery_title: '',
  header_image: '',
  status: false,
};

const KINDS: Record<
  QuickCreateKind,
  {
    title: string;
    singular: string;
    /** @internal pool — linked to sites via companiesInfo_id[] */
    kind: 'pool' | 'site';
    uploadModule: 'about' | 'services' | 'impacts' | 'company-info';
    permission: string;
  }
> = {
  companyInfo: {
    title: 'Add Company Info',
    singular: 'Company Info',
    kind: 'site',
    uploadModule: 'company-info',
    permission: 'add companyInfo',
  },
  about: {
    title: 'Add About',
    singular: 'About',
    kind: 'pool',
    uploadModule: 'about',
    permission: 'add about',
  },
  services: {
    title: 'Add Services',
    singular: 'Service',
    kind: 'pool',
    uploadModule: 'services',
    permission: 'add service',
  },
  impacts: {
    title: 'Add Impacts',
    singular: 'Impact',
    kind: 'pool',
    uploadModule: 'impacts',
    permission: 'add impact',
  },
};

const SITE_TITLE_FIELDS: { key: keyof Omit<SiteForm, 'company_name' | 'company_id' | 'header_image' | 'status'>; label: string }[] = [
  { key: 'about_us_title', label: 'About Us Title' },
  { key: 'our_services_title', label: 'Our Services Title' },
  { key: 'impacts_title', label: 'Impact Title' },
  { key: 'products_title', label: 'Products Title' },
  { key: 'mission_title', label: 'Mission Title' },
  { key: 'vision_title', label: 'Vision Title' },
  { key: 'faq_title', label: 'FAQ Title' },
  { key: 'gallery_title', label: 'Gallery Title' },
];

export function QuickCreateModal({
  kind,
  open,
  onClose,
  onCreated,
}: QuickCreateModalProps) {
  const meta = KINDS[kind];
  const { sites, companies } = useCompanyScope();
  const toast = useToast();

  const [pool, setPool] = useState<PoolForm>(EMPTY_POOL);
  const [site, setSite] = useState<SiteForm>(EMPTY_SITE);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const reset = () => {
    setPool(EMPTY_POOL);
    setSite(EMPTY_SITE);
    setFormError(null);
    setFieldErrors({});
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      if (meta.kind === 'pool') {
        const payload: Record<string, unknown> = {
          image: pool.image,
          status: pool.status ?? false,
          companiesInfo_id: pool.companiesInfo_id,
        };
        if (kind === 'about') payload.text = pool.text;
        if (kind === 'services') {
          payload.title = pool.title;
          payload.sub_title = pool.sub_title;
        }
        if (kind === 'impacts') {
          payload.impact_name = pool.impact_name;
          payload.number = pool.number === '' ? undefined : Number(pool.number);
        }
        await api[kind].create(payload);
      } else {
        await api.companyInfo.create({
          company_name: site.company_name,
          company_id: site.company_id === '' ? undefined : Number(site.company_id),
          contact_title: site.contact_title,
          header_image: site.header_image,
          status: site.status,
          about_us_title: site.about_us_title || null,
          mission_title: site.mission_title || null,
          vision_title: site.vision_title || null,
          our_services_title: site.our_services_title || null,
          impacts_title: site.impacts_title || null,
          products_title: site.products_title || null,
          faq_title: site.faq_title || null,
          gallery_title: site.gallery_title || null,
        });
      }
      toast.success(`${meta.singular} added successfully`);
      onClose();
      reset();
      await onCreated();
    } catch (err) {
      const normalized = normalizeApiError(err);
      setFormError(normalized.message);
      setFieldErrors(normalized.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title={meta.title} onClose={onClose} wide>
      <form onSubmit={submit} noValidate>
        {formError && (
          <div className="vp-banner vp-banner-error" role="alert">{formError}</div>
        )}

        {meta.kind === 'site' ? (
          <>
            <div className="vp-two-col">
              <FormField
                label="Site Name"
                required
                value={site.company_name}
                onChange={(e) => setSite((f) => ({ ...f, company_name: e.target.value }))}
                error={fieldErrors.company_name}
                hint="This is the site name, not the company name."
                disabled={submitting}
              />
              <SelectField
                label="Owning Company"
                required
                value={site.company_id}
                onChange={(e) =>
                  setSite((f) => ({
                    ...f,
                    company_id: e.target.value === '' ? '' : Number(e.target.value),
                  }))
                }
                error={fieldErrors.company_id}
                disabled={submitting}
              >
                <option value="">Select a company…</option>
                {companies.map((c) => (
                  <option key={c.company_id} value={c.company_id}>
                    {c.name}
                  </option>
                ))}
              </SelectField>
            </div>

            <ImageUpload
              module={meta.uploadModule}
              value={site.header_image || null}
              onChange={(path) => setSite((f) => ({ ...f, header_image: path }))}
              label="Header Image"
              required
              error={fieldErrors.header_image}
              disabled={submitting}
            />

            <FormField
              label="Contact Title"
              required
              value={site.contact_title}
              onChange={(e) => setSite((f) => ({ ...f, contact_title: e.target.value }))}
              error={fieldErrors.contact_title}
              disabled={submitting}
            />

            <div className="vp-two-col">
              {SITE_TITLE_FIELDS.map(({ key, label }) => (
                <FormField
                  key={key}
                  label={label}
                  required
                  value={site[key]}
                  onChange={(e) => setSite((f) => ({ ...f, [key]: e.target.value }))}
                  error={fieldErrors[key]}
                  disabled={submitting}
                />
              ))}
            </div>

            <CheckField
              label="Active"
              checked={site.status}
              onChange={(checked) => setSite((f) => ({ ...f, status: checked }))}
              hint="Activating deactivates the company's other sites."
            />
          </>
        ) : (
          <>
            <div className="vp-field">
              <span className="vp-label">
                Company Info Sites <span className="vp-required">*</span>
              </span>
              <div className="vp-accordion">
                {sites.length === 0 && (
                  <p className="vp-hint" style={{ padding: 10 }}>
                    No company info sites available.
                  </p>
                )}
                {sites.map((siteRef) => (
                  <label
                    key={siteRef.companiesInfo_id}
                    className="vp-check"
                    style={{ padding: '6px 14px' }}
                  >
                    <input
                      type="checkbox"
                      checked={pool.companiesInfo_id.includes(siteRef.companiesInfo_id)}
                      onChange={(e) =>
                        setPool((f) => ({
                          ...f,
                          companiesInfo_id: e.target.checked
                            ? [...f.companiesInfo_id, siteRef.companiesInfo_id]
                            : f.companiesInfo_id.filter((id) => id !== siteRef.companiesInfo_id),
                        }))
                      }
                      disabled={submitting}
                    />
                    <span>{siteRef.company_name}</span>
                  </label>
                ))}
              </div>
              {fieldErrors.companiesInfo_id && (
                <p className="vp-field-message" role="alert">{fieldErrors.companiesInfo_id}</p>
              )}
            </div>

            {kind === 'about' && (
              <TextAreaField
                label="Text"
                required
                value={pool.text}
                onChange={(e) => setPool((f) => ({ ...f, text: e.target.value }))}
                error={fieldErrors.text}
                disabled={submitting}
              />
            )}
            {kind === 'services' && (
              <>
                <FormField
                  label="Title"
                  required
                  value={pool.title}
                  onChange={(e) => setPool((f) => ({ ...f, title: e.target.value }))}
                  error={fieldErrors.title}
                  disabled={submitting}
                />
                <FormField
                  label="Sub Title"
                  required
                  value={pool.sub_title}
                  onChange={(e) => setPool((f) => ({ ...f, sub_title: e.target.value }))}
                  error={fieldErrors.sub_title}
                  disabled={submitting}
                />
              </>
            )}
            {kind === 'impacts' && (
              <>
                <FormField
                  label="Impact Name"
                  required
                  value={pool.impact_name}
                  onChange={(e) => setPool((f) => ({ ...f, impact_name: e.target.value }))}
                  error={fieldErrors.impact_name}
                  disabled={submitting}
                />
                <FormField
                  label="Number"
                  required
                  type="number"
                  value={pool.number}
                  onChange={(e) => setPool((f) => ({ ...f, number: e.target.value }))}
                  error={fieldErrors.number}
                  hint="Legacy default range: 1–1000 (API accepts any integer ≥ 0)."
                  disabled={submitting}
                />
              </>
            )}

            <ImageUpload
              module={meta.uploadModule}
              value={pool.image || null}
              onChange={(path) => setPool((f) => ({ ...f, image: path }))}
              label="Image"
              required
              error={fieldErrors.image}
              disabled={submitting}
            />

            <CheckField
              label="Active"
              checked={pool.status}
              onChange={(checked) => setPool((f) => ({ ...f, status: checked }))}
            />
          </>
        )}

        <div className="vp-form-actions">
          <button
            type="button"
            className="vp-btn vp-btn-ghost"
            onClick={() => {
              reset();
              onClose();
            }}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className="vp-btn vp-btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : `Add ${meta.singular}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Config for the dashboard's quick-action buttons (gated on `add`). */
export const QUICK_ACTIONS: {
  kind: QuickCreateKind;
  label: string;
  permission: string;
}[] = [
  { kind: 'companyInfo', label: '+ Company Info', permission: 'add companyInfo' },
  { kind: 'about', label: '+ About', permission: 'add about' },
  { kind: 'services', label: '+ Service', permission: 'add service' },
  { kind: 'impacts', label: '+ Impact', permission: 'add impact' },
];
