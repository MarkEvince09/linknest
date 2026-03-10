import { useEffect, useMemo, useState } from "react";
import PageTemplate from "../PageTemplate";
import {
  createWorkflow,
  deleteWorkflow,
  listWorkflows,
  updateWorkflow,
} from "../../services/api";

const features = [
  {
    title: "Auto Expiry Policies",
    description: "Automatically assign expiration windows to newly created links.",
  },
  {
    title: "Click and Geo Rules",
    description: "Limit clicks and redirect by country with rule-based behavior.",
  },
  {
    title: "UTM Automation",
    description: "Apply campaign UTM parameters at creation time without manual edits.",
  },
];

function describeWorkflow(ruleType, ruleConfig) {
  const config = ruleConfig || {};
  if (ruleType === "auto_expiry") {
    return `Auto expire after ${config.days || "?"} day(s)`;
  }
  if (ruleType === "click_limit") {
    return `Disable after ${config.max_clicks || "?"} clicks`;
  }
  if (ruleType === "geo_redirect") {
    return `Redirect ${config.country || "?"} traffic to ${config.redirect_url || "?"}`;
  }
  if (ruleType === "utm_append") {
    const keys = Object.keys(config.utm_params || {});
    return `Append ${keys.length} UTM parameter(s)`;
  }
  return "Unknown rule";
}

function initialFormState() {
  return {
    id: null,
    name: "",
    rule_type: "auto_expiry",
    is_active: true,
    days: "30",
    max_clicks: "100",
    country: "",
    redirect_url: "",
    utm_source: "",
    utm_medium: "",
    utm_campaign: "",
    utm_term: "",
    utm_content: "",
  };
}

function buildRuleConfig(form) {
  if (form.rule_type === "auto_expiry") {
    return { days: Number(form.days) };
  }
  if (form.rule_type === "click_limit") {
    return { max_clicks: Number(form.max_clicks) };
  }
  if (form.rule_type === "geo_redirect") {
    return {
      country: form.country.trim(),
      redirect_url: form.redirect_url.trim(),
    };
  }

  const utmParams = {};
  if (form.utm_source.trim()) utmParams.utm_source = form.utm_source.trim();
  if (form.utm_medium.trim()) utmParams.utm_medium = form.utm_medium.trim();
  if (form.utm_campaign.trim()) utmParams.utm_campaign = form.utm_campaign.trim();
  if (form.utm_term.trim()) utmParams.utm_term = form.utm_term.trim();
  if (form.utm_content.trim()) utmParams.utm_content = form.utm_content.trim();
  return { utm_params: utmParams };
}

function applyWorkflowToForm(workflow) {
  const config = workflow.rule_config || {};
  const utmParams = config.utm_params || {};
  return {
    id: workflow.id,
    name: workflow.name || "",
    rule_type: workflow.rule_type,
    is_active: Boolean(workflow.is_active),
    days: String(config.days ?? "30"),
    max_clicks: String(config.max_clicks ?? "100"),
    country: config.country || "",
    redirect_url: config.redirect_url || "",
    utm_source: utmParams.utm_source || "",
    utm_medium: utmParams.utm_medium || "",
    utm_campaign: utmParams.utm_campaign || "",
    utm_term: utmParams.utm_term || "",
    utm_content: utmParams.utm_content || "",
  };
}

export default function AutomationPage() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(initialFormState());

  const isEditing = useMemo(() => form.id !== null, [form.id]);

  const loadWorkflows = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await listWorkflows();
      setWorkflows(Array.isArray(response) ? response : []);
    } catch (loadError) {
      setError(loadError.message || "Unable to load workflows");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkflows();
  }, []);

  const onChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        rule_type: form.rule_type,
        rule_config: buildRuleConfig(form),
        is_active: Boolean(form.is_active),
      };
      if (!payload.name) {
        throw new Error("Workflow name is required");
      }
      if (form.rule_type === "utm_append" && Object.keys(payload.rule_config.utm_params || {}).length === 0) {
        throw new Error("Add at least one UTM field");
      }

      if (isEditing) {
        await updateWorkflow(form.id, payload);
      } else {
        await createWorkflow(payload);
      }

      setForm(initialFormState());
      await loadWorkflows();
    } catch (submitError) {
      setError(submitError.message || "Unable to save workflow");
    } finally {
      setSaving(false);
    }
  };

  const onEdit = (workflow) => {
    setError("");
    setForm(applyWorkflowToForm(workflow));
  };

  const onDelete = async (workflowId) => {
    setError("");
    try {
      await deleteWorkflow(workflowId);
      if (form.id === workflowId) {
        setForm(initialFormState());
      }
      await loadWorkflows();
    } catch (deleteError) {
      setError(deleteError.message || "Unable to delete workflow");
    }
  };

  const onToggleActive = async (workflow) => {
    setError("");
    try {
      await updateWorkflow(workflow.id, { is_active: !workflow.is_active });
      await loadWorkflows();
    } catch (updateError) {
      setError(updateError.message || "Unable to update workflow");
    }
  };

  const onCancelEdit = () => {
    setForm(initialFormState());
    setError("");
  };

  const ruleFields = (
    <>
      {form.rule_type === "auto_expiry" ? (
        <div>
          <label htmlFor="wf-days" className="block text-xs font-black uppercase tracking-wide text-white/80">
            Days Until Expiry
          </label>
          <input
            id="wf-days"
            type="number"
            min="1"
            max="3650"
            value={form.days}
            onChange={(event) => onChange("days", event.target.value)}
            className="mt-1 w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-brandOrange"
          />
        </div>
      ) : null}

      {form.rule_type === "click_limit" ? (
        <div>
          <label htmlFor="wf-click-limit" className="block text-xs font-black uppercase tracking-wide text-white/80">
            Max Clicks
          </label>
          <input
            id="wf-click-limit"
            type="number"
            min="1"
            value={form.max_clicks}
            onChange={(event) => onChange("max_clicks", event.target.value)}
            className="mt-1 w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-brandOrange"
          />
        </div>
      ) : null}

      {form.rule_type === "geo_redirect" ? (
        <>
          <div>
            <label htmlFor="wf-country" className="block text-xs font-black uppercase tracking-wide text-white/80">
              Country
            </label>
            <input
              id="wf-country"
              type="text"
              value={form.country}
              onChange={(event) => onChange("country", event.target.value)}
              placeholder="India"
              className="mt-1 w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
            />
          </div>
          <div>
            <label htmlFor="wf-geo-url" className="block text-xs font-black uppercase tracking-wide text-white/80">
              Redirect URL
            </label>
            <input
              id="wf-geo-url"
              type="url"
              value={form.redirect_url}
              onChange={(event) => onChange("redirect_url", event.target.value)}
              placeholder="https://country-specific.example.com"
              className="mt-1 w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
            />
          </div>
        </>
      ) : null}

      {form.rule_type === "utm_append" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={form.utm_source}
            onChange={(event) => onChange("utm_source", event.target.value)}
            placeholder="utm_source"
            className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
          />
          <input
            type="text"
            value={form.utm_medium}
            onChange={(event) => onChange("utm_medium", event.target.value)}
            placeholder="utm_medium"
            className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
          />
          <input
            type="text"
            value={form.utm_campaign}
            onChange={(event) => onChange("utm_campaign", event.target.value)}
            placeholder="utm_campaign"
            className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
          />
          <input
            type="text"
            value={form.utm_term}
            onChange={(event) => onChange("utm_term", event.target.value)}
            placeholder="utm_term"
            className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
          />
          <input
            type="text"
            value={form.utm_content}
            onChange={(event) => onChange("utm_content", event.target.value)}
            placeholder="utm_content"
            className="w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange sm:col-span-2"
          />
        </div>
      ) : null}
    </>
  );

  const customSection = (
    <section className="bg-black px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="rounded-xl border border-white/10 bg-white/5 p-5">
          <h2 className="text-xl font-black uppercase">{isEditing ? "Edit Workflow" : "Create Workflow"}</h2>
          <p className="mt-2 text-sm text-white/80">
            Rules are applied to link creation and redirect behavior for your account.
          </p>

          <form onSubmit={onSubmit} className="mt-4 grid gap-3">
            <div>
              <label htmlFor="wf-name" className="block text-xs font-black uppercase tracking-wide text-white/80">
                Workflow Name
              </label>
              <input
                id="wf-name"
                type="text"
                value={form.name}
                onChange={(event) => onChange("name", event.target.value)}
                placeholder="Auto Expire 30 Days"
                className="mt-1 w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-brandOrange"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="wf-type" className="block text-xs font-black uppercase tracking-wide text-white/80">
                  Rule Type
                </label>
                <select
                  id="wf-type"
                  value={form.rule_type}
                  onChange={(event) => onChange("rule_type", event.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/20 bg-black/50 px-4 py-3 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-brandOrange"
                >
                  <option value="auto_expiry">auto_expiry</option>
                  <option value="click_limit">click_limit</option>
                  <option value="geo_redirect">geo_redirect</option>
                  <option value="utm_append">utm_append</option>
                </select>
              </div>
              <div className="flex items-end">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-black/40 px-4 py-3 text-sm font-semibold text-white">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(event) => onChange("is_active", event.target.checked)}
                  />
                  Active
                </label>
              </div>
            </div>

            {ruleFields}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-xs font-black uppercase text-black disabled:opacity-60"
              >
                {saving ? "Saving..." : isEditing ? "Update Workflow" : "Create Workflow"}
              </button>
              {isEditing ? (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="inline-flex rounded-full border border-white/20 bg-white/10 px-6 py-3 text-xs font-black uppercase text-white"
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 p-5">
          <h3 className="text-lg font-black uppercase">Active Workflows</h3>
          {loading ? (
            <p className="mt-3 text-sm text-white/70">Loading workflows...</p>
          ) : workflows.length === 0 ? (
            <p className="mt-3 text-sm text-white/70">No workflows configured yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {workflows.map((workflow) => (
                <article key={workflow.id} className="rounded-lg border border-white/10 bg-black/30 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-black uppercase">{workflow.name || `Workflow #${workflow.id}`}</p>
                      <p className="mt-1 text-xs text-white/70">{workflow.rule_type}</p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-black uppercase ${
                        workflow.is_active ? "bg-green-400/20 text-green-200" : "bg-zinc-400/20 text-zinc-200"
                      }`}
                    >
                      {workflow.is_active ? "active" : "inactive"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-white/85">{describeWorkflow(workflow.rule_type, workflow.rule_config)}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(workflow)}
                      className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] font-black uppercase text-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleActive(workflow)}
                      className="inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[10px] font-black uppercase text-white"
                    >
                      {workflow.is_active ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(workflow.id)}
                      className="inline-flex rounded-full border border-red-300/40 bg-red-500/20 px-4 py-2 text-[10px] font-black uppercase text-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <PageTemplate
      title="Workflow Automation"
      description="Create reusable automation rules that run at link creation and redirect time."
      features={features}
      customSection={customSection}
    />
  );
}
