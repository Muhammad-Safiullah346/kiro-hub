"use client";

import { useState } from "react";
import {
  ADVANCED_FIELDS,
  CREDENTIAL_MODES,
  type CredentialField,
  type CredentialInputs,
  type CredentialModeId,
} from "@/lib/credential-modes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

/** Read a File as UTF-8 text (JSON modes) or base64 (binary SQLite). */
function readFile(
  file: File,
  asBase64: boolean,
): Promise<{ filename: string; contents: string; base64?: boolean }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      if (asBase64) {
        // result is a data URL: strip the "data:...;base64," prefix.
        const result = String(reader.result);
        const comma = result.indexOf(",");
        resolve({
          filename: file.name,
          contents: comma >= 0 ? result.slice(comma + 1) : result,
          base64: true,
        });
      } else {
        resolve({ filename: file.name, contents: String(reader.result) });
      }
    };
    if (asBase64) reader.readAsDataURL(file);
    else reader.readAsText(file);
  });
}

function FieldInput({
  field,
  value,
  onText,
  onFile,
  fileName,
}: {
  field: CredentialField;
  value: string;
  onText: (v: string) => void;
  onFile: (file: File | null) => void;
  fileName?: string;
}) {
  return (
    <div className="mb-4">
      <Label htmlFor={field.name}>
        {field.label}
        {!field.required ? (
          <span className="text-[var(--color-text-subtle)]"> · optional</span>
        ) : null}
      </Label>
      {field.type === "file" ? (
        <>
          <Input
            id={field.name}
            name={field.name}
            type="file"
            accept={field.accept}
            required={field.required}
            data-testid={`field-${field.name}`}
            onChange={(e) => onFile(e.target.files?.[0] ?? null)}
          />
          {fileName ? (
            <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
              Loaded: {fileName}
            </p>
          ) : null}
        </>
      ) : (
        <Input
          id={field.name}
          name={field.name}
          type={field.type}
          required={field.required}
          placeholder={field.placeholder}
          value={value}
          data-testid={`field-${field.name}`}
          onChange={(e) => onText(e.target.value)}
          autoComplete="off"
        />
      )}
      {field.help ? (
        <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
          {field.help}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Dynamic credential form for the selected mode. Collects scalar values and
 * reads any uploaded files in-browser, then hands a CredentialInputs object to
 * the parent on submit. The parent is responsible for sending it to the deploy
 * action — file contents never touch our DB.
 */
export function CredentialForm({
  modeId,
  onSubmit,
  submitting,
}: {
  modeId: CredentialModeId;
  onSubmit: (inputs: CredentialInputs) => void;
  submitting?: boolean;
}) {
  const mode = CREDENTIAL_MODES[modeId];
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<
    Record<string, { filename: string; contents: string; base64?: boolean }>
  >({});
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const sqliteMode = modeId === "cli_sqlite_db";

  async function handleFile(fieldName: string, file: File | null) {
    setError(null);
    if (!file) {
      setFiles((f) => {
        const next = { ...f };
        delete next[fieldName];
        return next;
      });
      return;
    }
    try {
      setReading(true);
      const result = await readFile(file, sqliteMode);
      setFiles((f) => ({ ...f, [fieldName]: result }));
    } catch {
      setError("Could not read that file. Try again.");
    } finally {
      setReading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Light client-side required check; server re-validates authoritatively.
    const missing: string[] = [];
    for (const field of mode.fields) {
      if (!field.required) continue;
      if (field.type === "file") {
        if (!files[field.name]) missing.push(field.label);
      } else if (!values[field.name]?.trim()) {
        missing.push(field.label);
      }
    }
    if (missing.length) {
      setError(`Please complete: ${missing.join(", ")}`);
      return;
    }
    onSubmit({ values, files });
  }

  return (
    <form onSubmit={handleSubmit} data-testid="credential-form">
      <Alert variant="info" className="mb-4 flex-col">
        <div>
          <strong>{mode.label}.</strong> {mode.description}
        </div>
        <span className="text-muted-foreground">
          Where to find it: {mode.sourceHint}
        </span>
      </Alert>

      {mode.warning ? (
        <Alert variant="error" data-testid="mode-warning" className="mb-4">
          {mode.warning}
        </Alert>
      ) : null}

      {mode.fields.map((field) => (
        <FieldInput
          key={field.name}
          field={field}
          value={values[field.name] ?? ""}
          fileName={files[field.name]?.filename}
          onText={(v) => setValues((s) => ({ ...s, [field.name]: v }))}
          onFile={(file) => handleFile(field.name, file)}
        />
      ))}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setShowAdvanced((s) => !s)}
        data-testid="toggle-advanced"
        className="mb-4"
      >
        {showAdvanced ? "Hide" : "Show"} advanced options
      </Button>

      {showAdvanced
        ? ADVANCED_FIELDS.map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              value={values[field.name] ?? ""}
              onText={(v) => setValues((s) => ({ ...s, [field.name]: v }))}
              onFile={() => {}}
            />
          ))
        : null}

      {error ? (
        <Alert variant="error" data-testid="form-error" className="mb-4">
          {error}
        </Alert>
      ) : null}

      <Button
        type="submit"
        disabled={submitting || reading}
        data-testid="credential-submit"
        className="w-full"
      >
        {reading
          ? "Reading file…"
          : submitting
            ? "Deploying…"
            : "Continue to deploy"}
      </Button>
    </form>
  );
}
