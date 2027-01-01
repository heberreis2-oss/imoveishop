import type { SafeLogEvent, SafeLogger } from "./types.ts";

export const consoleSafeLogger: SafeLogger = {
  info: (event) => console.info(JSON.stringify(event)),
  warn: (event) => console.warn(JSON.stringify(event)),
  error: (event) => console.error(JSON.stringify(event))
};

export class MemorySafeLogger implements SafeLogger {
  readonly events: Array<{ level: "info" | "warn" | "error"; data: SafeLogEvent }> = [];
  info(data: SafeLogEvent) { this.events.push({ level: "info", data }); }
  warn(data: SafeLogEvent) { this.events.push({ level: "warn", data }); }
  error(data: SafeLogEvent) { this.events.push({ level: "error", data }); }
}
