import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getProxySettings, saveProxyConfig } from "@/lib/server-fns";
import { DEFAULT_PROXY_CONFIG } from "@/lib/proxyDefaults";
import PageHeader from "@/components/PageHeader";
import Panel from "@/components/Panel";
import EndpointCard from "@/components/EndpointCard";
import ProxySettingsForm from "@/components/ProxySettingsForm";
import DryRunPanel from "@/components/DryRunPanel";

export const Route = createFileRoute("/_app/proxy")({
  head: () => ({
    meta: [
      { title: "Proxy · TokenEconomizer" },
      { name: "description", content: "Upstream, tool budget, loop guard and cache-aware prices for the proxy." },
    ],
  }),
  component: ProxyPage,
});

function ProxyPage() {
  const [config, setConfig] = useState(DEFAULT_PROXY_CONFIG);
  const [upstreamBaseUrl, setUpstreamBaseUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const loadSettings = useServerFn(getProxySettings);
  const save = useServerFn(saveProxyConfig);

  useEffect(() => {
    let active = true;
    loadSettings()
      .then(({ config: storedConfig, upstreamBaseUrl: serverUrl }) => {
        if (!active) return;
        setConfig({ ...DEFAULT_PROXY_CONFIG, ...storedConfig });
        setUpstreamBaseUrl(serverUrl);
      })
      .catch((error) => active && setLoadError(error?.message || "Could not load proxy settings."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [loadSettings]);

  const onChange = (key, value) => setConfig((current) => ({ ...current, [key]: value }));

  const onSave = async () => {
    setSaving(true);
    try {
      await save({ data: config });
      toast.success("Configuration saved");
    } catch (error) {
      toast.error(error?.message || "Could not save the configuration");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Proxy"
        description="One OpenAI-compatible endpoint in front of your model API. The upstream host is fixed by server configuration."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <EndpointCard />
        <Panel label="Pipeline order" meta="Fixed per task">
          <ol className="space-y-2.5">
            {[
              ["Tool mask", "Pruned before the first turn and held for the task, so the prompt cache stays valid."],
              ["Loop guard", "Rule trigger on every response; judge only when it fires; one redirect; abort at 2.5× budget."],
              ["Micro-skill", "Injected last, only when a detector matches the last tool error."],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-3">
                <span className="num mt-0.5 text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <p className="text-[13px] text-foreground">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <Panel label="Configuration" meta={loading ? "Loading" : "Saved to this app"} surface>
        {loadError && <p role="alert" className="mb-3 text-[12px] text-destructive">{loadError}</p>}
        <ProxySettingsForm
          value={config}
          upstreamBaseUrl={upstreamBaseUrl}
          onChange={onChange}
          onSave={onSave}
          saving={saving}
        />
      </Panel>

      <Panel label="Dry pass" meta="No upstream call" surface>
        <DryRunPanel />
      </Panel>
    </div>
  );
}