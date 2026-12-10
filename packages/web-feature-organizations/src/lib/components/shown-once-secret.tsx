import type { ReactNode } from 'react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  CopyButton,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@skeleton/web-components';
import { TriangleAlertIcon } from 'lucide-react';

type ShownOnceWarningProps = {
  title: string;
  children: ReactNode;
};

/**
 * The banner above a secret the API returns once: what it is, and why it must be copied now. An
 * instruction to act on now, not an error: the `warning` alert the recovery codes use, not the destructive red.
 */
export const ShownOnceWarning = ({ title, children }: ShownOnceWarningProps) => (
  <Alert variant="warning">
    <TriangleAlertIcon />
    <AlertTitle>{title}</AlertTitle>
    <AlertDescription>{children}</AlertDescription>
  </Alert>
);

type SecretFieldProps = {
  value: string;
  /** Shown above the field; without it, `ariaLabel` names the field. */
  label?: string;
  ariaLabel?: string;
  toastMessage: string;
};

/** A read-only value with its copy button. */
export const SecretField = ({
  value,
  label,
  ariaLabel,
  toastMessage,
}: SecretFieldProps) => {
  const field = (
    <InputGroup>
      <InputGroupInput
        readOnly
        value={value}
        aria-label={label ? undefined : ariaLabel}
        className="code"
      />
      <InputGroupAddon align="inline-end">
        <CopyButton value={value} toastMessage={toastMessage} />
      </InputGroupAddon>
    </InputGroup>
  );

  if (!label) {
    return field;
  }
  return (
    <div className="flex flex-col gap-2">
      <span className="label">{label}</span>
      {field}
    </div>
  );
};
