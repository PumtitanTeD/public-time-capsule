import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useId } from 'react'

interface FieldShellProps {
  label: string
  htmlFor?: string
  hint?: string
  error?: string
  required?: boolean
  optionalHint?: string
  children: ReactNode
  className?: string
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  optionalHint,
  children,
  className,
}: FieldShellProps) {
  return (
    <div className={`field ${error ? 'field--invalid' : ''} ${className ?? ''}`}>
      <label
        className={`field__label ${required ? 'field__label--required' : ''}`}
        htmlFor={htmlFor}
        data-required={required ? 'true' : undefined}
      >
        <span>{label}</span>
        {optionalHint ? <span className="field__optional">{optionalHint}</span> : null}
      </label>
      {children}
      {error ? (
        <p className="field__error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="field__hint">{hint}</p>
      ) : null}
    </div>
  )
}

export function TextInput({ id, className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const generated = useId()
  return <input id={id ?? generated} className={`input ${className ?? ''}`} {...rest} />
}

export function TextArea({ id, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const generated = useId()
  return <textarea id={id ?? generated} className={`input textarea ${className ?? ''}`} {...rest} />
}

export function Select({ id, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  const generated = useId()
  return (
    <select id={id ?? generated} className={`input select ${className ?? ''}`} {...rest}>
      {children}
    </select>
  )
}

/** Self-contained labelled input to reduce boilerplate in forms. */
export function LabeledInput({
  label,
  hint,
  error,
  required,
  optionalHint,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string
  required?: boolean
  optionalHint?: string
}) {
  const id = useId()
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      required={required}
      optionalHint={optionalHint}
      className={className}
    >
      <TextInput id={id} aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  )
}

export function LabeledTextArea({
  label,
  hint,
  error,
  required,
  optionalHint,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: string
  error?: string
  required?: boolean
  optionalHint?: string
}) {
  const id = useId()
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      required={required}
      optionalHint={optionalHint}
      className={className}
    >
      <TextArea id={id} aria-invalid={error ? true : undefined} {...rest} />
    </Field>
  )
}

export function LabeledSelect({
  label,
  hint,
  error,
  required,
  optionalHint,
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  hint?: string
  error?: string
  required?: boolean
  optionalHint?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      required={required}
      optionalHint={optionalHint}
      className={className}
    >
      <Select id={id} aria-invalid={error ? true : undefined} {...rest}>
        {children}
      </Select>
    </Field>
  )
}
