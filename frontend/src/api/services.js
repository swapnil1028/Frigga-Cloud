import { api } from "./client";

export const servicesApi = {
  list: () => api.get("/services"),
  create: (body) => api.post("/services", body),
  get: (id) => api.get(`/services/${id}`),
  update: (id, body) => api.put(`/services/${id}`, body),
  remove: (id) => api.delete(`/services/${id}`),
  checkNow: (id) => api.post(`/services/${id}/check`),
  checks: (id, range = "24h") => api.get(`/services/${id}/checks`, { params: { range } }),
  uptime: (id, range = "30d") => api.get(`/services/${id}/uptime`, { params: { range } }),
};
