import { apiPath } from "../api/client";
import { useAppStore } from "../store/useAppStore";

export interface MarketTick {
  symbol: string;
  price: number;
  prevPrice?: number;
  priceDelta: number;
  timestamp?: string;
  /** The backend sends real ticks only (is_synthetic false); during NSE hours, and only when a price or volume changed */
  is_synthetic?: boolean;
  provenance?: string;
  change?: number;
  change_pct?: number;
}

export type TickListener = (tick: MarketTick) => void;

/**
 * SSE MarketStreamClient managing real-time tick streaming with exponential backoff
 * reconnection and leak-free disconnect/unmount cleanup.
 */
export class MarketStreamClient {
  private endpoint: string;
  private eventSource: EventSource | null = null;
  private reconnectAttempts = 0;
  private maxReconnectDelay = 30000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private previousPrices: Map<string, number> = new Map();
  private listeners: Set<TickListener> = new Set();
  public isConnected = false;

  constructor(endpoint = apiPath("/stream/ticks")) {
    this.endpoint = endpoint;
  }

  /** Opens the stream unless it is already open or a reconnect is pending, so each new subscriber shares one connection. */
  connect(): void {
    if (this.eventSource || this.reconnectTimer) return;

    try {
      this.eventSource = new EventSource(this.endpoint);

      this.eventSource.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        try {
          useAppStore.getState().setIsResyncing(false);
        } catch {}
      };

      this.eventSource.addEventListener("tick", (e: MessageEvent) => {
        try {
          const tick = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
          this.handleTick(tick);
        } catch {
          // Ignore tick JSON parsing errors
        }
      });

      this.eventSource.addEventListener("ping", () => {
        // Keep-alive ping
      });

      this.eventSource.onerror = () => {
        this.isConnected = false;
        try {
          useAppStore.getState().setIsResyncing(true);
        } catch {}
        if (this.eventSource) {
          this.eventSource.close();
          this.eventSource = null;
        }

        const delay = Math.min(
          1000 * Math.pow(1.5, this.reconnectAttempts),
          this.maxReconnectDelay
        );
        this.reconnectAttempts++;

        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, delay);
      };
    } catch {
      // EventSource instantiation error
    }
  }

  handleTick(tick: Partial<MarketTick> | null): void {
    if (!tick || !tick.symbol || typeof tick.price !== "number") return;
    // The stream carries real ticks only, and nothing but pings out of market hours or on weekends: silence is normal.
    // A simulated or cache-served price must never move a valuation or make a label say live: the connection is up, nothing more
    if (tick.is_synthetic === true || tick.provenance === "stale_cache") {
      try {
        useAppStore.getState().setIsResyncing(false);
      } catch {}
      return;
    }
    try {
      useAppStore.getState().setLastTickTimestamp(Date.now());
      useAppStore.getState().setIsResyncing(false);
    } catch {}
    const sym = tick.symbol;
    const prevPrice = this.previousPrices.get(sym);
    this.previousPrices.set(sym, tick.price);

    const priceDelta = prevPrice !== undefined ? tick.price - prevPrice : 0;
    const enrichedTick: MarketTick = {
      ...tick,
      symbol: sym,
      price: tick.price,
      prevPrice,
      priceDelta,
    };

    for (const listener of this.listeners) {
      listener(enrichedTick);
    }
  }

  subscribe(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.disconnect();
    };
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    this.isConnected = false;
    // With the stream closed nothing is live or resyncing any more
    try {
      useAppStore.getState().setLastTickTimestamp(null);
      useAppStore.getState().setIsResyncing(false);
    } catch {}
  }
}

export const marketStream = new MarketStreamClient();
