"use client";

import * as React from "react";
import { Check, Eye, EyeOff, Search, Upload, X, Calendar as CalendarIcon } from "lucide-react";
import { cn } from "../utils";

// ============================================================================
// Label
// ============================================================================
export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required, children, ...props }, ref) => (
    <label
      ref={ref}
      className={cn(
        "text-sm font-medium leading-none text-[var(--jude-fg)] peer-disabled:cursor-not-allowed peer-disabled:opacity-60",
        className
      )}
      {...props}
    >
      {children}
      {required ? <span className="ml-0.5 text-[var(--jude-danger)]" aria-hidden="true">*</span> : null}
    </label>
  )
);
Label.displayName = "Label";

// ============================================================================
// Input
// ============================================================================
export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  error?: boolean;
  size?: "sm" | "md" | "lg";
}

const inputSizes = {
  sm: "h-8 px-2.5 text-xs",
  md: "h-9 px-3 text-sm",
  lg: "h-11 px-3.5 text-sm",
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, size = "md", type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      aria-invalid={error || undefined}
      className={cn(
        "flex w-full rounded-[var(--jude-radius-md)] border bg-[var(--jude-bg)] text-[var(--jude-fg)] placeholder:text-[var(--jude-fg-muted)] transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jude-ring)] focus-visible:border-[var(--jude-primary)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        error ? "border-[var(--jude-danger)] focus-visible:ring-[var(--jude-danger)]/30" : "border-[var(--jude-border-strong)]",
        inputSizes[size],
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

// ============================================================================
// Textarea
// ============================================================================
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={error || undefined}
      className={cn(
        "flex min-h-[88px] w-full rounded-[var(--jude-radius-md)] border bg-[var(--jude-bg)] px-3 py-2 text-sm text-[var(--jude-fg)] placeholder:text-[var(--jude-fg-muted)] transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jude-ring)] focus-visible:border-[var(--jude-primary)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        error ? "border-[var(--jude-danger)]" : "border-[var(--jude-border-strong)]",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

// ============================================================================
// FormField
// ============================================================================
export interface FormFieldProps {
  id: string;
  label: string;
  description?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function FormField({ id, label, description, error, required, children, className }: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--jude-danger)]">
          {error}
        </p>
      ) : description ? (
        <p className="text-xs text-[var(--jude-fg-muted)]">{description}</p>
      ) : null}
    </div>
  );
}

// ============================================================================
// InputGroup, SearchInput, PasswordInput
// ============================================================================
export interface InputGroupProps {
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function InputGroup({ prefix, suffix, children, className }: InputGroupProps) {
  return (
    <div
      className={cn(
        "flex items-center overflow-hidden rounded-[var(--jude-radius-md)] border border-[var(--jude-border-strong)] bg-[var(--jude-bg)] focus-within:ring-2 focus-within:ring-[var(--jude-ring)] focus-within:border-[var(--jude-primary)]",
        className
      )}
    >
      {prefix ? (
        <span className="flex items-center border-r border-[var(--jude-border)] bg-[var(--jude-bg-subtle)] px-3 py-2 text-xs text-[var(--jude-fg-muted)]">
          {prefix}
        </span>
      ) : null}
      <div className="flex-1 [&>input]:border-0 [&>input]:focus-visible:ring-0">{children}</div>
      {suffix ? (
        <span className="flex items-center border-l border-[var(--jude-border)] bg-[var(--jude-bg-subtle)] px-3 py-2 text-xs text-[var(--jude-fg-muted)]">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

export interface SearchInputProps extends Omit<InputProps, "type"> {
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onClear, ...props }, ref) => (
    <div className={cn("relative flex items-center", className)}>
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--jude-fg-muted)]" aria-hidden="true" />
      <Input ref={ref} type="search" value={value} className="pl-9 pr-8" {...props} />
      {value && onClear ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2.5 rounded p-0.5 text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  )
);
SearchInput.displayName = "SearchInput";

export const PasswordInput = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    return (
      <div className={cn("relative flex items-center", className)}>
        <Input ref={ref} type={visible ? "text" : "password"} className="pr-10" {...props} />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-2.5 rounded p-1 text-[var(--jude-fg-muted)] hover:text-[var(--jude-fg)] cursor-pointer"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  }
);
PasswordInput.displayName = "PasswordInput";

// ============================================================================
// Checkbox
// ============================================================================
export interface CheckboxProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Checkbox({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  description,
  disabled,
  id,
  className,
}: CheckboxProps) {
  const [internal, setInternal] = React.useState(defaultChecked);
  const isChecked = checked !== undefined ? checked : internal;
  const generatedId = React.useId();
  const inputId = id ?? generatedId;

  const toggle = () => {
    if (disabled) return;
    const next = !isChecked;
    if (checked === undefined) setInternal(next);
    onCheckedChange?.(next);
  };

  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <button
        id={inputId}
        type="button"
        role="checkbox"
        aria-checked={isChecked}
        disabled={disabled}
        onClick={toggle}
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[var(--jude-radius-xs)] border transition-colors cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jude-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          isChecked
            ? "border-[var(--jude-primary)] bg-[var(--jude-primary)] text-[var(--jude-primary-fg)]"
            : "border-[var(--jude-border-strong)] bg-[var(--jude-bg)]"
        )}
      >
        {isChecked ? <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" /> : null}
      </button>
      {(label || description) && (
        <div className="leading-tight">
          {label ? (
            <label htmlFor={inputId} className="text-sm font-medium text-[var(--jude-fg)] cursor-pointer">
              {label}
            </label>
          ) : null}
          {description ? <p className="mt-0.5 text-xs text-[var(--jude-fg-muted)]">{description}</p> : null}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Switch
// ============================================================================
export interface SwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  label,
  disabled,
  id,
  className,
}: SwitchProps) {
  const [internal, setInternal] = React.useState(defaultChecked);
  const isOn = checked !== undefined ? checked : internal;
  const generatedId = React.useId();
  const switchId = id ?? generatedId;

  const toggle = () => {
    if (disabled) return;
    const next = !isOn;
    if (checked === undefined) setInternal(next);
    onCheckedChange?.(next);
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={isOn}
        disabled={disabled}
        onClick={toggle}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jude-ring)]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          isOn ? "bg-[var(--jude-primary)]" : "bg-[var(--jude-border-strong)]"
        )}
      >
        <span
          className={cn(
            "pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
            isOn ? "translate-x-4.5" : "translate-x-0.5"
          )}
        />
      </button>
      {label ? (
        <label htmlFor={switchId} className="text-sm font-medium text-[var(--jude-fg)] cursor-pointer">
          {label}
        </label>
      ) : null}
    </div>
  );
}

// ============================================================================
// RadioGroup
// ============================================================================
export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  orientation?: "vertical" | "horizontal";
  className?: string;
}

export function RadioGroup({
  options,
  value,
  defaultValue,
  onValueChange,
  name,
  orientation = "vertical",
  className,
}: RadioGroupProps) {
  const [internal, setInternal] = React.useState(defaultValue ?? options[0]?.value ?? "");
  const current = value !== undefined ? value : internal;
  const groupName = React.useId();

  const select = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  return (
    <div
      role="radiogroup"
      className={cn(
        "flex gap-3",
        orientation === "vertical" ? "flex-col" : "flex-row flex-wrap",
        className
      )}
    >
      {options.map((opt) => {
        const selected = current === opt.value;
        return (
          <label
            key={opt.value}
            className={cn(
              "flex items-start gap-2.5 rounded-[var(--jude-radius-md)] border p-3 transition-colors cursor-pointer",
              selected
                ? "border-[var(--jude-primary)] bg-[var(--jude-primary-soft)]/50"
                : "border-[var(--jude-border)] hover:border-[var(--jude-border-strong)]",
              opt.disabled && "cursor-not-allowed opacity-50"
            )}
          >
            <input
              type="radio"
              name={name ?? groupName}
              value={opt.value}
              checked={selected}
              disabled={opt.disabled}
              onChange={() => select(opt.value)}
              className="mt-0.5 accent-[var(--jude-primary)]"
            />
            <div>
              <div className="text-sm font-medium text-[var(--jude-fg)]">{opt.label}</div>
              {opt.description ? (
                <div className="text-xs text-[var(--jude-fg-muted)]">{opt.description}</div>
              ) : null}
            </div>
          </label>
        );
      })}
    </div>
  );
}

// ============================================================================
// Select & Slider & DatePicker & FileUpload
// ============================================================================
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  options: SelectOption[];
  placeholder?: string;
  error?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ options, placeholder, error, className, ...props }, ref) => (
    <select
      ref={ref}
      aria-invalid={error || undefined}
      className={cn(
        "h-9 w-full rounded-[var(--jude-radius-md)] border bg-[var(--jude-bg)] px-3 text-sm text-[var(--jude-fg)] transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jude-ring)] focus-visible:border-[var(--jude-primary)]",
        "disabled:cursor-not-allowed disabled:opacity-50",
        error ? "border-[var(--jude-danger)]" : "border-[var(--jude-border-strong)]",
        className
      )}
      {...props}
    >
      {placeholder ? (
        <option value="" disabled>
          {placeholder}
        </option>
      ) : null}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  )
);
Select.displayName = "Select";

export interface SliderProps {
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  showValue?: boolean;
  onValueChange?: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

export function Slider({
  value,
  defaultValue = 50,
  min = 0,
  max = 100,
  step = 1,
  label,
  showValue = true,
  onValueChange,
  disabled,
  className,
}: SliderProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const current = value !== undefined ? value : internal;

  return (
    <div className={cn("w-full space-y-2", className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs font-medium text-[var(--jude-fg-secondary)]">
          <span>{label ?? "Value"}</span>
          {showValue ? <span className="font-mono">{current}</span> : null}
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        disabled={disabled}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (value === undefined) setInternal(next);
          onValueChange?.(next);
        }}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[var(--jude-bg-muted)] accent-[var(--jude-primary)] disabled:cursor-not-allowed disabled:opacity-50"
      />
    </div>
  );
}

export interface DatePickerProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
}

export function DatePicker({
  value,
  defaultValue = "",
  onValueChange,
  min,
  max,
  disabled,
  className,
}: DatePickerProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const current = value !== undefined ? value : internal;

  return (
    <div className={cn("relative flex items-center", className)}>
      <CalendarIcon className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--jude-fg-muted)]" aria-hidden="true" />
      <Input
        type="date"
        value={current}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          if (value === undefined) setInternal(e.target.value);
          onValueChange?.(e.target.value);
        }}
        className="pl-9"
      />
    </div>
  );
}

export interface FileUploadProps {
  accept?: string;
  multiple?: boolean;
  maxSizeMb?: number;
  onFilesChange?: (files: File[]) => void;
  className?: string;
}

export function FileUpload({
  accept,
  multiple = true,
  maxSizeMb = 10,
  onFilesChange,
  className,
}: FileUploadProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    setError(null);
    const list = Array.from(incoming);
    const oversized = list.find((f) => f.size > maxSizeMb * 1024 * 1024);
    if (oversized) {
      setError(`${oversized.name} exceeds the ${maxSizeMb}MB limit.`);
      return;
    }
    const next = multiple ? [...files, ...list] : list.slice(0, 1);
    setFiles(next);
    onFilesChange?.(next);
  };

  const removeFile = (index: number) => {
    const next = files.filter((_, i) => i !== index);
    setFiles(next);
    onFilesChange?.(next);
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-[var(--jude-radius-lg)] border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer",
          dragging
            ? "border-[var(--jude-primary)] bg-[var(--jude-primary-soft)]/50"
            : "border-[var(--jude-border-strong)] bg-[var(--jude-bg-subtle)] hover:border-[var(--jude-primary)]"
        )}
      >
        <Upload className="mb-2 h-6 w-6 text-[var(--jude-fg-muted)]" aria-hidden="true" />
        <p className="text-sm font-medium text-[var(--jude-fg)]">
          Drop files here or <span className="text-[var(--jude-primary)]">browse</span>
        </p>
        <p className="mt-1 text-xs text-[var(--jude-fg-muted)]">Max {maxSizeMb}MB per file</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
      </div>
      {error ? <p role="alert" className="text-xs font-medium text-[var(--jude-danger)]">{error}</p> : null}
      {files.length > 0 ? (
        <ul className="space-y-1.5">
          {files.map((file, i) => (
            <li
              key={`${file.name}-${i}`}
              className="flex items-center justify-between rounded-[var(--jude-radius-md)] border border-[var(--jude-border)] bg-[var(--jude-bg-elevated)] px-3 py-2 text-xs"
            >
              <span className="truncate font-medium text-[var(--jude-fg)]">{file.name}</span>
              <div className="flex items-center gap-2">
                <span className="text-[var(--jude-fg-muted)]">{(file.size / 1024).toFixed(1)} KB</span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  aria-label={`Remove ${file.name}`}
                  className="text-[var(--jude-fg-muted)] hover:text-[var(--jude-danger)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
