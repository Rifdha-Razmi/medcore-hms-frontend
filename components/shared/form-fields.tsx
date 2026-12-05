"use client";

import type { ReactNode } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface BaseProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label?: ReactNode;
  description?: ReactNode;
  className?: string;
  required?: boolean;
  disabled?: boolean;
}

const LabelText = ({ label, required }: { label: ReactNode; required?: boolean }) => (
  <>
    {label}
    {required && (
      <span className="text-destructive" aria-hidden>
        *
      </span>
    )}
  </>
);

export function FieldIcon({ children }: { children: ReactNode }) {
  return (
    <span className="text-muted-foreground pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center [&_svg]:size-4">
      {children}
    </span>
  );
}

export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  required,
  disabled,
  type = "text",
  placeholder,
  autoComplete,
  inputClassName,
  suffix,
  icon,
}: BaseProps<T> & {
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputClassName?: string;
  suffix?: ReactNode;
  /** Small leading icon inside the field. */
  icon?: ReactNode;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          {label && (
            <FormLabel>
              <LabelText label={label} required={required} />
            </FormLabel>
          )}
          <div className="relative">
            {icon && <FieldIcon>{icon}</FieldIcon>}
            <FormControl>
              <Input
                {...field}
                value={field.value ?? ""}
                type={type}
                placeholder={placeholder}
                autoComplete={autoComplete}
                disabled={disabled}
                className={cn(suffix && "pr-10", icon && "pl-9", inputClassName)}
              />
            </FormControl>
            {suffix && (
              <div className="absolute inset-y-0 right-0 flex items-center pr-2">{suffix}</div>
            )}
          </div>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Numeric input that stores `number | undefined` in form state. */
export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  required,
  disabled,
  placeholder,
  step = "any",
  unit,
  min,
}: BaseProps<T> & { placeholder?: string; step?: string; unit?: string; min?: number }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          {label && (
            <FormLabel>
              <LabelText label={label} required={required} />
            </FormLabel>
          )}
          <div className="relative">
            <FormControl>
              <Input
                type="number"
                inputMode="decimal"
                step={step}
                min={min}
                placeholder={placeholder}
                disabled={disabled}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value ?? ""}
                onChange={(e) =>
                  field.onChange(e.target.value === "" ? undefined : Number(e.target.value))
                }
                className={cn("tabular-nums", unit && "pr-12")}
              />
            </FormControl>
            {unit && (
              <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs">
                {unit}
              </span>
            )}
          </div>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function TextareaField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  required,
  disabled,
  placeholder,
  rows = 3,
}: BaseProps<T> & { placeholder?: string; rows?: number }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          {label && (
            <FormLabel>
              <LabelText label={label} required={required} />
            </FormLabel>
          )}
          <FormControl>
            <Textarea
              {...field}
              value={field.value ?? ""}
              rows={rows}
              placeholder={placeholder}
              disabled={disabled}
            />
          </FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  description,
  className,
  required,
  disabled,
  placeholder = "Select…",
  options,
  onValueChange,
}: BaseProps<T> & {
  placeholder?: string;
  options: { value: string; label: ReactNode }[];
  onValueChange?: (v: string) => void;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          {label && (
            <FormLabel>
              <LabelText label={label} required={required} />
            </FormLabel>
          )}
          <Select
            value={field.value ?? ""}
            onValueChange={(v) => {
              field.onChange(v);
              onValueChange?.(v);
            }}
            disabled={disabled}
          >
            <FormControl>
              <SelectTrigger onBlur={field.onBlur}>
                <SelectValue placeholder={placeholder} />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
