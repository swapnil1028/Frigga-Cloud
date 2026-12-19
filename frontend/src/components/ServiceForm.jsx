import { useEffect, useState } from "react";
import Modal from "./Modal";
import Input from "./Input";
import Select from "./Select";
import Button from "./Button";
import { servicesApi } from "../api/services";

const DEFAULT_FORM = {
  name: "",
  url: "",
  method: "GET",
  intervalMinutes: 5,
  expectedStatus: 200,
  isPublic: true,
};

export default function ServiceForm({ open, service, onClose, onSaved }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      service
        ? {
            name: service.name,
            url: service.url,
            method: service.method,
            intervalMinutes: service.intervalMinutes,
            expectedStatus: service.expectedStatus,
            isPublic: service.isPublic,
          }
        : DEFAULT_FORM,
    );
    setErrors({});
    setError("");
  }, [open, service]);

  const update = (event) => {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]:
        type === "checkbox"
          ? checked
          : ["intervalMinutes", "expectedStatus"].includes(name)
            ? Number(value)
            : value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErrors({});
    setError("");
    try {
      const saved = service
        ? await servicesApi.update(service.id, form)
        : await servicesApi.create(form);
      onSaved(saved);
      onClose();
    } catch (apiError) {
      setError(apiError.message);
      const fieldErrors = {};
      apiError.details?.forEach((detail) => {
        fieldErrors[detail.field] = detail.message;
      });
      setErrors(fieldErrors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} title={service ? "Edit service" : "Add service"} onClose={onClose}>
      <form onSubmit={submit}>
        {error && <div className="alert-error">{error}</div>}
        <Input
          id="service-name"
          name="name"
          label="Service name"
          placeholder="Production API"
          value={form.name}
          onChange={update}
          error={errors.name}
          required
        />
        <Input
          id="service-url"
          name="url"
          label="Endpoint URL"
          type="url"
          placeholder="https://api.example.com/health"
          value={form.url}
          onChange={update}
          error={errors.url}
          required
        />
        <div className="form-grid">
          <Select
            id="service-method"
            name="method"
            label="HTTP method"
            value={form.method}
            onChange={update}
          >
            <option value="GET">GET</option>
            <option value="HEAD">HEAD</option>
          </Select>
          <Select
            id="service-interval"
            name="intervalMinutes"
            label="Check interval"
            value={form.intervalMinutes}
            onChange={update}
          >
            <option value={1}>Every 1 minute</option>
            <option value={5}>Every 5 minutes</option>
            <option value={10}>Every 10 minutes</option>
            <option value={30}>Every 30 minutes</option>
          </Select>
        </div>
        <Input
          id="service-status"
          name="expectedStatus"
          label="Expected HTTP status"
          type="number"
          min="100"
          max="599"
          value={form.expectedStatus}
          onChange={update}
          error={errors.expectedStatus}
          required
        />
        <label className="checkbox-label">
          <input name="isPublic" type="checkbox" checked={form.isPublic} onChange={update} />
          Display on public status page
        </label>
        <div className="modal-actions">
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={loading}>
            {service ? "Save changes" : "Create service"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
