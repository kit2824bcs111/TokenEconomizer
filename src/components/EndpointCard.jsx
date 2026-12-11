import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import StatusBadge from "@/components/StatusBadge";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  createProxyApiKey,
  getUpstreamCredentialStatus,
  listProxyApiKeys,
  removeUpstreamCredential,
  revokeProxyApiKey,
  saveUpstreamCredential,
} from "@/lib/server-fns";
import { inputClass } from "./Field";

export default function EndpointCard() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [keys, setKeys] = useState([]);
  const [newKey, setNewKey] = useState("");
  const [providerKey, setProviderKey] = useState("");
  const [credentialConfigured, setCredentialConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const listKeys = useServerFn(listProxyApiKeys);
  const issueKey = useServerFn(createProxyApiKey);
  const revokeKey = useServerFn(revokeProxyApiKey);
  const getCredentialStatus = useServerFn(getUpstreamCredentialStatus);
  const saveCredential = useServerFn(saveUpstreamCredential);
  const removeCredential = useServerFn(removeUpstreamCredential);

  useEffect(() => {
    setOrigin(window.location.origin);
    Promise.all([listKeys(), getCredentialStatus()])
      .then(([keyList, credential]) => {
        setKeys(keyList);
        setCredentialConfigured(credential.configured);
      })
      .catch((loadError) => setError(loadError?.message || "Could not load proxy credentials."))
      .finally(() => setLoading(false));
  }, []);

  const base = origin ? `${origin}/api/proxy/v1` : "";
  const endpoint = origin ? `${base}/chat/completions` : "Resolving endpoint…";

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      if (label === "endpoint") {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      } else {
        toast.success("Proxy key copied.");
      }
    } catch {
      toast.error(`Could not copy the ${label}.`);
    }
  };

  const copy = () => copyValue(endpoint, "endpoint");

  const onIssueKey = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await issueKey();
      setKeys((current) => [result.record, ...current]);
      setNewKey(result.key);
    } catch (issueError) {
      setError(issueError?.message || "Could not create a proxy key.");
    } finally {
      setBusy(false);
    }
  };

  const onRevokeKey = async (key) => {
    setBusy(true);
    setError("");
    try {
      const revoked = await revokeKey({ data: { keyId: key.id } });
      setKeys((current) => current.map((item) => (item.id === revoked.id ? revoked : item)));
    } catch (revokeError) {
      setError(revokeError?.message || "Could not revoke the proxy key.");
    } finally {
      setBusy(false);
    }
  };

  const onSaveCredential = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveCredential({ data: { apiKey: providerKey } });
      setProviderKey("");
      setCredentialConfigured(true);
      toast.success("Upstream API key encrypted and saved.");
    } catch (saveError) {
      setError(saveError?.message || "Could not save the upstream API key.");
    } finally {
      setBusy(false);
    }
  };

  const onRemoveCredential = async () => {
    setBusy(true);
    setError("");
    try {
      await removeCredential();
      setCredentialConfigured(false);
      toast.success("Upstream API key removed.");
    } catch (removeError) {
      setError(removeError?.message || "Could not remove the upstream API key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">Proxy endpoint</h2>
        <span className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">OpenAI-compatible</span>
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-lg border border-border/70 bg-black/40 px-3 py-2">
        <code className="num min-w-0 flex-1 truncate text-sm text-foreground">{endpoint}</code>
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>

      <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-black/25 p-3 font-mono text-xs leading-relaxed text-muted-foreground">
{`OPENAI_BASE_URL=${base || "https://<your-app-host>/api/proxy/v1"}
OPENAI_API_KEY=<one-time TokenEconomizer proxy key>`}
      </pre>

      <div className="mt-4 border-t border-border/60 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Proxy API keys</h3>
            <p className="mt-1 text-xs text-muted-foreground">Keys authenticate coding agents and are shown only once.</p>
          </div>
          <Button
            type="button"
            onClick={onIssueKey}
            disabled={busy || loading}
            variant="outline"
            size="sm"
          >
            Create key
          </Button>
        </div>

        {newKey && (
          <div className="mt-3 border border-warning p-3">
            <p className="text-sm text-warning">Shown once. Copy it now.</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="num min-w-0 flex-1 select-all break-all text-sm text-foreground">{newKey}</code>
              <Button type="button" variant="outline" size="sm" onClick={() => copyValue(newKey, "proxy key")}>
                <Copy aria-hidden="true" /> Copy key
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setNewKey("")}>Done</Button>
            </div>
          </div>
        )}

        {keys.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Prefix</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id} className="border-b border-border last:border-0">
                    <td className="num py-2 pr-3">{key.key_prefix}…</td>
                    <td className="py-2 pr-3">
                      <StatusBadge variant={key.revoked_at ? "neutral" : "success"}>
                        {key.revoked_at ? "Revoked" : "Active"}
                      </StatusBadge>
                    </td>
                    <td className="py-2 text-right">
                      {!key.revoked_at && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => setPendingConfirmation({
                            title: "Revoke this proxy key?",
                            description: "Agents using this key will stop working immediately.",
                            confirmLabel: "Revoke key",
                            onConfirm: () => onRevokeKey(key),
                          })}
                          disabled={busy}
                        >
                          Revoke
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <form onSubmit={onSaveCredential} className="mt-4 border-t border-border/60 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Your upstream API key</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {credentialConfigured ? "Saved encrypted for this account." : "Stored encrypted and sent only to the fixed upstream host."}
            </p>
          </div>
          {credentialConfigured && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPendingConfirmation({
                title: "Remove the upstream API key?",
                description: "Proxy requests will stop working until another provider key is saved.",
                confirmLabel: "Remove key",
                onConfirm: onRemoveCredential,
              })}
              disabled={busy}
            >
              Remove
            </Button>
          )}
        </div>
        <div className="mt-2 flex gap-2">
          <Input
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={providerKey}
            onChange={(event) => setProviderKey(event.target.value)}
            placeholder={credentialConfigured ? "Enter a new key to replace it" : "Provider API key"}
          />
          <Button
            type="submit"
            disabled={busy || !providerKey.trim()}
            className="shrink-0"
          >
            Save
          </Button>
        </div>
      </form>

      {error && <Alert variant="destructive" className="mt-3">{error}</Alert>}
      <ConfirmDialog
        open={Boolean(pendingConfirmation)}
        onOpenChange={(open) => !open && setPendingConfirmation(null)}
        title={pendingConfirmation?.title}
        description={pendingConfirmation?.description}
        confirmLabel={pendingConfirmation?.confirmLabel}
        onConfirm={() => {
          const confirm = pendingConfirmation;
          setPendingConfirmation(null);
          confirm?.onConfirm();
        }}
      />
    </div>
  );
}
