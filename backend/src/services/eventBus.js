import { EventEmitter } from "node:events";

class PulseEventBus extends EventEmitter {
  emitUserEvent(ownerId, event, data) {
    if (!ownerId) return;
    this.emit(`user:${ownerId.toString()}`, { event, data, timestamp: new Date().toISOString() });
  }

  emitPublicEvent(event, data) {
    this.emit("public", { event, data, timestamp: new Date().toISOString() });
  }
}

export const eventBus = new PulseEventBus();
eventBus.setMaxListeners(200);
