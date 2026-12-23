// Tarayıcı girişi: React Router'ın varsayılanı ve kurulum koruması (`HoldUntilHydrated`).
import { startTransition, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";
import HoldUntilHydrated from "./components/HoldUntilHydrated";

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter />
      <HoldUntilHydrated />
    </StrictMode>
  );
});
