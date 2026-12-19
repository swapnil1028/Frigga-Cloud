import { useEffect, useRef, useState } from "react";

export function useLiveEvents({ isPublic = false, onEvent }) {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_URL || "/api";
    let url = `${baseUrl}/events/public`;

    if (!isPublic) {
      const token = localStorage.getItem("pulsewatch_token");
      if (!token) return undefined;
      url = `${baseUrl}/events?token=${encodeURIComponent(token)}`;
    }

    const source = new EventSource(url);

    source.addEventListener("connected", () => {
      setConnected(true);
    });

    const handleCheck = (event) => {
      try {
        handlerRef.current?.("check.completed", JSON.parse(event.data));
      } catch {
        // ignore malformed event payload
      }
    };

    const handleIncident = (event) => {
      try {
        handlerRef.current?.("incident.updated", JSON.parse(event.data));
      } catch {
        // ignore malformed event payload
      }
    };

    source.addEventListener("check.completed", handleCheck);
    source.addEventListener("incident.updated", handleIncident);
    source.onerror = () => {
      setConnected(false);
    };

    return () => {
      setConnected(false);
      source.close();
    };
  }, [isPublic]);

  return { connected };
}
