import type { ReactElement } from "react";
import { RegimeProvider } from "../../../src/frontend/context/RegimeContext";

/** Wraps a component the way AppLayout does, so it can read the market regime. */
export const withRegime = (ui: ReactElement) => <RegimeProvider>{ui}</RegimeProvider>;
