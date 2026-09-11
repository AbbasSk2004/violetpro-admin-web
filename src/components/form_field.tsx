import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface BaseFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
}

function FieldShell({
  label,
  required,
  error,
  hint,
  htmlFor,
  children,
}: BaseFieldProps & { htmlFor: string; children: ReactNode }) {
  return (
    <div className={`vp-field ${error ? 'vp-field-error' : ''}`}>
      <label className="vp-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="vp-required" aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && !error && <p className="vp-hint">{hint}</p>}
      {error && (
        <p className="vp-field-message" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

type TextInputProps = BaseFieldProps & InputHTMLAttributes<HTMLInputElement> & { type?: 'text' | 'email' | 'password' | 'number' };

export function FormField({ label, required, error, hint, id, ...inputProps }: TextInputProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={fieldId}>
      <input
        id={fieldId}
        className="vp-input"
        aria-invalid={error ? true : undefined}
        {...inputProps}
      />
    </FieldShell>
  );
}

type TextAreaProps = BaseFieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>;

export function TextAreaField({ label, required, error, hint, id, ...props }: TextAreaProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={fieldId}>
      <textarea
        id={fieldId}
        className="vp-input vp-textarea"
        aria-invalid={error ? true : undefined}
        {...props}
      />
    </FieldShell>
  );
}

type SelectProps = BaseFieldProps & SelectHTMLAttributes<HTMLSelectElement>;

export function SelectField({ label, required, error, hint, id, children, ...props }: SelectProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} required={required} error={error} hint={hint} htmlFor={fieldId}>
      <select
        id={fieldId}
        className="vp-input vp-select"
        aria-invalid={error ? true : undefined}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  );
}

interface CheckFieldProps extends BaseFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** Boolean checkbox with label — used for `status` toggles in forms. */
export function CheckField({ label, checked, onChange, disabled, error, hint }: CheckFieldProps) {
  const autoId = useId();
  return (
    <div className={`vp-field ${error ? 'vp-field-error' : ''}`}>
      <label className="vp-check" htmlFor={autoId}>
        <input
          id={autoId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{label}</span>
      </label>
      {hint && !error && <p className="vp-hint">{hint}</p>}
      {error && <p className="vp-field-message" role="alert">{error}</p>}
    </div>
  );
}
