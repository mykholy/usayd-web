export interface AnalyticsEvent {
  name: string;
  properties?: Record<string, string | number | boolean>;
  timestamp: number;
}

export class PrivacyAnalytics {
  private events: AnalyticsEvent[] = [];
  private maxQueueSize = 100;

  track(name: string, properties?: Record<string, string | number | boolean>) {
    if (properties) {
      for (const [key] of Object.entries(properties)) {
        const lower = key.toLowerCase();
        if (
          lower.includes("email") ||
          lower.includes("password") ||
          lower.includes("token") ||
          lower.includes("name") ||
          lower.includes("phone") ||
          lower.includes("secret") ||
          lower.includes("credential")
        ) {
          throw new Error("PII and sensitive credentials are strictly prohibited in privacy-safe analytics telemetry.");
        }
      }
    }
    const event: AnalyticsEvent = {
      name,
      properties: properties ? Object.freeze({ ...properties }) : undefined,
      timestamp: Date.now(),
    };
    this.events.push(event);
    if (this.events.length > this.maxQueueSize) {
      this.events.shift();
    }
  }

  getEvents(): readonly AnalyticsEvent[] {
    return Object.freeze([...this.events]);
  }

  clear() {
    this.events = [];
  }
}

export const privacyAnalytics = new PrivacyAnalytics();
