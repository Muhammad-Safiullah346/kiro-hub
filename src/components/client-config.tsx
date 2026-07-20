"use client";

import { useState } from "react";
import { Copy, Check, Eye, EyeOff } from "lucide-react";
import { buildClientSnippets, type ClientSnippet } from "@/lib/client-config";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      data-testid="copy-snippet"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

/**
 * Renders the ready-to-paste client configuration for a deployed gateway.
 * The proxy API key is masked by default with a reveal toggle.
 */
export function ClientConfig({
  url,
  proxyApiKey,
}: {
  url: string;
  proxyApiKey: string;
}) {
  const [reveal, setReveal] = useState(false);
  const snippets: ClientSnippet[] = buildClientSnippets(
    { url, proxyApiKey },
    reveal,
  );

  return (
    <div data-testid="client-config">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="m-0 text-sm text-muted-foreground">
          Paste one of these into your client. Your gateway is at{" "}
          <code className="rounded bg-background px-1.5 py-0.5 text-foreground">
            {url}
          </code>
          .
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-testid="reveal-key"
          onClick={() => setReveal((r) => !r)}
        >
          {reveal ? <EyeOff /> : <Eye />}
          {reveal ? "Hide key" : "Reveal key"}
        </Button>
      </div>

      <div className="grid gap-4">
        {snippets.map((s) => (
          <Card key={s.id}>
            <CardContent className="pt-6">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <strong className="text-sm font-semibold">{s.title}</strong>
                  <p className="m-0 text-xs text-[var(--color-text-subtle)]">
                    {s.description}
                  </p>
                </div>
                <CopyButton text={s.code} />
              </div>
              <pre className="overflow-x-auto rounded-md border border-border bg-background p-4 text-sm">
                <code className="font-mono">{s.code}</code>
              </pre>
            </CardContent>
          </Card>
        ))}
      </div>

      {!reveal ? (
        <p className="mt-3 text-xs text-[var(--color-text-subtle)]">
          The key shows as <code>YOUR_PROXY_API_KEY</code> until you reveal it —
          it&rsquo;s the value you set during deploy.
        </p>
      ) : null}
    </div>
  );
}
