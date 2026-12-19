// Applied with fileReplacements in the `production` build configuration (ADR 0004).
export const environment = {
  production: true,
  // C6: production backend URL [NEEDS CLARIFICATION]. Empty on purpose: the app shows a boot error until it is set.
  apiBaseUrl: '',
};
