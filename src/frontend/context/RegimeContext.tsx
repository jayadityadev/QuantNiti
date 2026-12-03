import React, { createContext, useContext, useMemo } from "react";
import { ApiError } from "../api/client";
import { getCurrentRegime } from "../api/endpoints";
import type { CurrentRegimeResponse } from "../api/types";
import { useApi } from "../hooks/useApi";

export interface RegimeValue {
  /** null until the first answer arrives, and whenever the API cannot be reached */
  regime: CurrentRegimeResponse | null;
  loading: boolean;
  error: ApiError | null;
  refetch: () => void;
}

const RegimeContext = createContext<RegimeValue | null>(null);

/** Loads the market regime once, so the header, sidebar and Home all show the same answer. */
export const RegimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data, loading, error, refetch } = useApi(getCurrentRegime, []);
  const value = useMemo(() => ({ regime: data, loading, error, refetch }), [data, loading, error, refetch]);
  return <RegimeContext.Provider value={value}>{children}</RegimeContext.Provider>;
};

export function useRegime(): RegimeValue {
  const value = useContext(RegimeContext);
  if (!value) throw new Error("useRegime must be used inside <RegimeProvider>");
  return value;
}
