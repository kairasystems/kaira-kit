# Constraints

Last reviewed: YYYY-MM-DD by @owner

## Floor (always enforced, no setup required)
- No new suppression comments: `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`, `eslint-disable`, `biome-ignore`, `# noqa`, `# type: ignore`
- No unimplemented stubs: `throw new Error("Not implemented")`, `raise NotImplementedError`, empty `catch {}`
- No skipped or deleted tests (`it.skip`, `@pytest.mark.skip`, removed assertions) without an approved reason
- No secrets in source
- This file is never weakened to make a change pass

## Enforced with numbers
| Dimension | Rule | Checked by | Runs at |
|---|---|---|---|
| Types | Zero type errors | `tsc --noEmit` / `mypy .` | every edit |
| Lint | Zero lint errors | `npm run lint` / `ruff check` | every edit |
| Floor | No shortcuts to green | `node "<PLUGIN_ROOT>/scripts/floor-guard.mjs"` | task end, PR |
| Coverage | Changed lines >= 80% | `vitest run --coverage` / `pytest --cov` | task end, CI |
| Security: deps | Nothing high or above | `osv-scanner scan source -r .` | CI |

## Measured, not yet enforced (Ratchets)
| Metric | Today | Direction |
|---|---|---|
| Project coverage | 0.0% | must not fall |

## Exceptions
| ID | Rule | Path | Reason | Owner | Expires |
|---|---|---|---|---|---|
