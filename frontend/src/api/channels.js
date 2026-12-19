import { api } from "./client";

export const channelsApi = {
  list: () => api.get("/channels"),
  create: (body) => api.post("/channels", body),
  update: (id, body) => api.patch(`/channels/${id}`, body),
  remove: (id) => api.delete(`/channels/${id}`),
  test: (id) => api.post(`/channels/${id}/test`),
};
