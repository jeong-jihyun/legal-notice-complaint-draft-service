"use client";

import Icon from "../Icon";
import { sensitiveWarning } from "@/lib/draft";

export function Field({
  id, label, required, hint, error, children,
}: { id: string; label: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className={`field${error ? " has-error" : ""}`} data-field={id}>
      <label htmlFor={id} className="label">
        {label}
        {required ? <span className="req">필수</span> : <span className="opt">선택</span>}
      </label>
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {children}
      {error && (
        <p className="error-text" id={`${id}-err`} role="alert">
          <Icon name="alert" size={16} /> {error}
        </p>
      )}
    </div>
  );
}

export function SensitiveNote({ value }: { value: string }) {
  const w = sensitiveWarning(value);
  if (!w) return null;
  return (
    <p className="warn-text" role="status">
      <Icon name="shield" size={16} /> {w}
    </p>
  );
}

type InputProps = {
  id: string; value: string; onChange: (v: string) => void; placeholder?: string;
  type?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]; autoComplete?: string; error?: string; hint?: string;
};

export function TextInput({ id, value, onChange, placeholder, type = "text", inputMode, autoComplete, error, hint }: InputProps) {
  return (
    <input
      id={id} className="input" type={type} value={value} placeholder={placeholder}
      inputMode={inputMode} autoComplete={autoComplete}
      aria-invalid={error ? true : undefined}
      aria-describedby={[hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function TextArea({ id, value, onChange, placeholder, error, hint, rows = 4 }: InputProps & { rows?: number }) {
  return (
    <textarea
      id={id} className="input textarea" rows={rows} value={value} placeholder={placeholder}
      aria-invalid={error ? true : undefined}
      aria-describedby={[hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
