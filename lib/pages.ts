/** Top-bar and mobile-header text per route, as written in the design. `title: undefined` means the greeting. */
export const PAGES: Record<string, { crumb: string; title?: string; mobile: string }> = {
  "/app": { crumb: "Workspace / Vault", mobile: "Custos" },
  "/app/run": { crumb: "Workspace / Run Agent", title: "Watch Custos guard a live task", mobile: "Run Agent" },
  "/app/activity": { crumb: "Workspace / Activity", title: "Everything your agent tried", mobile: "Activity" },
  "/app/sellers": { crumb: "Workspace / Sellers", title: "Who your agent can pay", mobile: "Sellers" },
  "/app/escrows": { crumb: "Workspace / Escrows", title: "Money held until delivery", mobile: "Escrows" },
  "/app/rules": { crumb: "Workspace / Rules", title: "Agent rules (mandate)", mobile: "Rules" },
  "/app/settings": { crumb: "System / Settings", title: "Settings", mobile: "Settings" },
};
