import { api } from "./client";

export const incidentsApi = {
  list: (params = {}) => api.get("/incidents", { params }),
  get: (id) => api.get(`/incidents/${id}`),
  updateStatus: (id, body) => api.patch(`/incidents/${id}/status`, body),
  assign: (id, body) => api.patch(`/incidents/${id}/assign`, body),
  addNote: (id, body) => api.post(`/incidents/${id}/notes`, body),
};
