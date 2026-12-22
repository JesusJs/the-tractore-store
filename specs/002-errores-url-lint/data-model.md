# Data Model — F2

Sin persistencia nueva. Entidades en memoria, alineadas con `docs/api-contract.md` (`main` del backend).

## ApiError (`shared-catalog`)
| Campo | Tipo | Origen / regla |
|---|---|---|
| `status` | `number` | `HttpErrorResponse.status`; `0` si es fallo de red |
| `code` | `string` | `body.code`; `'UNKNOWN'` si el cuerpo no cumple el contrato (valor propio del front, **no** del backend) |
| `message` | `string` | `body.message`; si no hay cuerpo válido, texto genérico del front |
| `details?` | `Record<string, unknown>` | `body.details` solo si existe y es objeto; el front **no interpreta** sus claves (FR de la spec: no inventar campos) |
| `traceId?` | `string` | `body.traceId`; si falta, cabecera `X-Trace-Id` (puede ser ilegible por CORS, H3) |
| `isApiError` | discriminante | `error instanceof ApiError` |

Invariantes: nunca lanza al construirse; `parseApiError(unknown)` es total (acepta objeto, string JSON, string no JSON, `null`, `ProgressEvent`).

## ApiBaseUrl (`shared-catalog`, valor de `API_BASE_URL`)
| Campo | Tipo | Regla |
|---|---|---|
| `apiBaseUrl` (en cada `environment`) | `string` | URL absoluta `http`/`https`, sin credenciales, no vacía; se normaliza sin `/` final; sin secretos |

Origen: `environment.ts` / `environment.prod.ts` de cada app (build-time, `fileReplacements`). Estados: válida → provider del token; vacía/inválida → `provideApiBaseUrl` lanza al arrancar y `main.ts` muestra el error.

## AlertView (`ts-design-system`, solo inputs de `ds-alert`)
`message: string` · `traceId?: string` · `severity: 'error' | 'warning' | 'info'` (por defecto `'error'`) · evento `dismissed`.

## Availability (estado local de decide)
`{ kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; stock: number }` → botón habilitado solo en `ready` con `stock > 0` y variante elegida.

## Estado de error por página
`error: signal<ApiError | null>`; se reemplaza con cada fallo nuevo y se limpia al cerrar o al reintentar con éxito. El carrito (`CartService._cart`) no se modifica cuando la operación falla.
