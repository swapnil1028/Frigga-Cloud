import { api } from "./client";

export const statusApi = {
  get: () => api.get("/status"),
};
