import { useRef, useState } from 'react';
import { resolveImageUrl } from '@/utils/resolve_image_url';
import type { UploadModule } from '@/config/constants';
import { api } from '@/api';
import { normalizeApiError } from '@/api/client';

interface ImageUploadProps {
  /** Upload module — determines server-side directory & tenancy rules. */
  module: UploadModule;
  /** Required for site-scoped modules; omit for pool modules. */
  companyInfoId?: number;
  /** Current stored path (may be uploads/... or a legacy bare filename). */
  value: string | null;
  onChange: (path: string) => void;
  label?: string;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  /** Legacy bare filenames from product categories live elsewhere. */
  legacyProductCategory?: boolean;
}

const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Two-step image upload (MIGRATION-MATRIX §3.5):
 *  1. POST /api/uploads (multipart) → { path, url }
 *  2. The returned `path` is attached to the parent form's image field.
 *
 * The parent form is submitted only after a successful upload, so a failed
 * upload never corrupts database state.
 */
export function ImageUpload({
  module,
  companyInfoId,
  value,
  onChange,
  label = 'Image',
  required,
  error,
  disabled,
  legacyProductCategory,
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const needsCompanyInfo = !['about', 'services', 'impacts', 'company-info'].includes(module);
  const companyInfoMissing = needsCompanyInfo && companyInfoId === undefined;

  const handleFile = async (file: File) => {
    setUploadError(null);

    if (file.size > MAX_BYTES) {
      setUploadError('Image size must not exceed 2 MB.');
      return;
    }

    setUploading(true);
    try {
      const response = await api.uploads.store(
        module,
        file,
        companyInfoId,
      );
      onChange(response.path);
    } catch (err) {
      const normalized = normalizeApiError(err);
      setUploadError(normalized.message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const displayError = error ?? uploadError;

  return (
    <div className={`vp-field ${displayError ? 'vp-field-error' : ''}`}>
      <span className="vp-label">
        {label}
        {required && <span className="vp-required" aria-hidden="true"> *</span>}
      </span>

      <div className="vp-image-upload">
        <img
          src={resolveImageUrl(value, { productCategoryLegacy: legacyProductCategory })}
          alt={value ? 'Current image' : 'No image'}
          className="vp-image-thumb"
        />
        <div className="vp-image-actions">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={disabled || uploading || companyInfoMissing}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
            aria-label={`${label} file input`}
          />
          {uploading && <p className="vp-hint">Uploading…</p>}
          {companyInfoMissing && (
            <p className="vp-hint">Select a Company Info site first.</p>
          )}
          {value && (
            <button
              type="button"
              className="vp-btn vp-btn-ghost vp-btn-sm"
              onClick={() => onChange('')}
              disabled={disabled || uploading}
            >
              Remove image
            </button>
          )}
        </div>
      </div>

      {displayError && (
        <p className="vp-field-message" role="alert">{displayError}</p>
      )}
    </div>
  );
}
