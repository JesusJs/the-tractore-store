// The boot-error helper is loaded dynamically on purpose: a static import of shared-catalog here would
// consume the shared module before Module Federation initialises its scope
// ("Shared module is not available for eager consumption").
import('./bootstrap').catch((err) =>
  import('./boot-error')
    .then((m) => m.showBootError(err))
    .catch(() => console.error(err))
);
