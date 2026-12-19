import { useCallback, useEffect, useState } from "react";
import { Bell, Pause, Play, Plus, Send, ShieldCheck, Trash2 } from "lucide-react";
import { channelsApi } from "../api/channels";
import Badge from "../components/Badge";
import Button from "../components/Button";
import Card from "../components/Card";
import ConfirmDialog from "../components/ConfirmDialog";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import Input from "../components/Input";
import Modal from "../components/Modal";
import Select from "../components/Select";
import Skeleton from "../components/Skeleton";
import Toast from "../components/Toast";
import { formatRelativeTime } from "../utils/format";

const DEFAULT_CHANNEL = {
  name: "",
  type: "webhook",
  url: "",
  secret: "",
};

export default function Alerts() {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(DEFAULT_CHANNEL);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState({ message: "", tone: "success" });

  useEffect(() => {
    if (!toast.message) return undefined;
    const t = window.setTimeout(() => setToast({ message: "", tone: "success" }), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setChannels(await channelsApi.list());
    } catch (apiError) {
      setError(apiError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setForm(DEFAULT_CHANNEL);
    setFieldErrors({});
    setSubmitError("");
    setModalOpen(true);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setFieldErrors({});
    setSubmitError("");
    try {
      const created = await channelsApi.create({
        name: form.name,
        type: form.type,
        url: form.url,
        secret: form.secret || null,
      });
      setChannels((prev) => [created, ...prev]);
      setModalOpen(false);
      setToast({ message: `${created.name} alert channel added`, tone: "success" });
    } catch (apiError) {
      setSubmitError(apiError.message);
      const next = {};
      apiError.details?.forEach((d) => {
        next[d.field] = d.message;
      });
      setFieldErrors(next);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (channel) => {
    try {
      const updated = await channelsApi.update(channel.id, { isActive: !channel.isActive });
      setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setToast({
        message: updated.isActive ? "Channel enabled" : "Channel paused",
        tone: "success",
      });
    } catch (apiError) {
      setToast({ message: apiError.message, tone: "danger" });
    }
  };

  const handleTest = async (channel) => {
    setTestingId(channel.id);
    try {
      const res = await channelsApi.test(channel.id);
      if (res?.channel) {
        setChannels((prev) => prev.map((c) => (c.id === res.channel.id ? res.channel : c)));
      }
      setToast({ message: `Test alert delivered to ${channel.name}`, tone: "success" });
    } catch (apiError) {
      setToast({ message: apiError.message, tone: "danger" });
      load();
    } finally {
      setTestingId("");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await channelsApi.remove(deleteTarget.id);
      setChannels((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setToast({ message: `${deleteTarget.name} removed`, tone: "success" });
      setDeleteTarget(null);
    } catch (apiError) {
      setToast({ message: apiError.message, tone: "danger" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-group">
          <h1>Alert Channels</h1>
          <p className="page-subtitle">
            Receive real-time Discord, Slack, or signed JSON webhook alerts when incidents open or
            recover.
          </p>
        </div>
        <Button type="button" onClick={openCreate}>
          <Plus size={16} /> Add channel
        </Button>
      </header>

      {loading ? (
        <div className="channel-grid">
          {[1, 2].map((i) => (
            <Card key={i} className="channel-card">
              <Skeleton height={110} />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : channels.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="No alert channels yet"
            description="Connect a Discord, Slack, or custom HTTPS webhook to receive instant incident alerts."
            action={
              <Button type="button" onClick={openCreate}>
                <Plus size={16} /> Add channel
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="channel-grid">
          {channels.map((channel) => (
            <Card key={channel.id} className="channel-card">
              <div className="service-card-head">
                <div className="service-card-title">
                  <strong>{channel.name}</strong>
                  <span className="service-card-url" title={channel.url}>
                    {channel.url}
                  </span>
                </div>
                <Badge tone={channel.isActive ? "success" : "neutral"} dot>
                  {channel.isActive ? "active" : "paused"}
                </Badge>
              </div>

              <div className="service-card-pills">
                <span className="meta-pill mono">{channel.type}</span>
                {channel.type === "webhook" && (
                  <span className="meta-pill">
                    <ShieldCheck size={11} /> HMAC-SHA256
                  </span>
                )}
                <span className="meta-pill">
                  Last tested{" "}
                  {channel.lastTestedAt ? formatRelativeTime(channel.lastTestedAt) : "never"}
                </span>
              </div>

              {channel.lastError && (
                <div className="alert-error" style={{ marginBottom: 0 }}>
                  {channel.lastError}
                </div>
              )}

              <div className="channel-actions">
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  loading={testingId === channel.id}
                  onClick={() => handleTest(channel)}
                >
                  {testingId !== channel.id && <Send size={13} />} Send test
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  type="button"
                  onClick={() => handleToggle(channel)}
                >
                  {channel.isActive ? <Pause size={13} /> : <Play size={13} />}
                  {channel.isActive ? "Pause" : "Enable"}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  type="button"
                  onClick={() => setDeleteTarget(channel)}
                >
                  <Trash2 size={13} /> Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Add alert channel" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate}>
          {submitError && <div className="alert-error">{submitError}</div>}
          <Input
            id="channel-name"
            name="name"
            label="Channel name"
            placeholder="Engineering Slack"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={fieldErrors.name}
            required
          />
          <Select
            id="channel-type"
            name="type"
            label="Provider type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
          >
            <option value="webhook">Custom Webhook (JSON + HMAC)</option>
            <option value="discord">Discord Webhook</option>
            <option value="slack">Slack Incoming Webhook</option>
          </Select>
          <Input
            id="channel-url"
            name="url"
            label="Webhook URL"
            type="url"
            placeholder="https://hooks.example.com/services/..."
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            error={fieldErrors.url}
            required
          />
          {form.type === "webhook" && (
            <Input
              id="channel-secret"
              name="secret"
              label="Signing secret (optional)"
              type="password"
              placeholder="Used for X-PulseWatch-Signature HMAC header"
              value={form.secret}
              onChange={(e) => setForm({ ...form, secret: e.target.value })}
              error={fieldErrors.secret}
            />
          )}
          <div className="modal-actions">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create channel
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete alert channel"
        message={`Delete ${deleteTarget?.name}? You will no longer receive alerts on this channel.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
        loading={saving}
      />
      <Toast message={toast.message} tone={toast.tone} />
    </div>
  );
}
