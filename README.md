# M.A.R.S.

This monorepo contains the [M.A.R.S. LARP](https://chatgpt.com/space/page_6b05b9afc1048191857fc9185fa79915) player PDA, the public website and organizer CRM, and a local event service.

[Website](https://mars.kyiv.ua/) · [PDA simulator](https://pda.mars.kyiv.ua/) · [Game entry](https://pda.mars.kyiv.ua/play/) · [Contributor setup](CONTRIBUTING.md)

## Where to start

| Task                                                   | Code                                                                                                                                               | Guide                                                                                  |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Run a training session or build the PWA or Android app | [PDA entry](apps/pda/src.tsx), [v5](apps/pda/prototypes/v5/), [UI](apps/pda/ui/), [Android](apps/pda/android/)                                     | [PDA field guide](docs/pda/README.md)                                                  |
| Change game rules, packages or device integration      | [Domain](packages/game-domain/), [contracts](packages/contracts/), [game packages](apps/pda/packages/), [infrastructure](apps/pda/infrastructure/) | [Architecture](docs/architecture/README.md) · [Data contracts](docs/data-contracts.md) |
| Work on public pages, publishing or organizer access   | [Website and CRM](apps/website/), [migration tools](apps/website/migration/)                                                                       | [Worker setup and migration](apps/website/README.md)                                   |
| Test event synchronization and results locally         | [Event service](services/event-server/)                                                                                                            | [SQLite pilot](services/event-server/README.md)                                        |
| Check a change                                         | [Tests](tests/), [contributor tools](tools/contribution/)                                                                                          | [Checks by application](docs/contributor-checks.md)                                    |

The root npm package builds [the PDA](apps/pda/) and tests the event service. Shared rules and wire formats live in `packages/`. The PDA manages game files in `apps/pda/packages/`. The website and CRM share a separate npm package and lockfile. The local event service uses SQLite. The [shared game model](docs/game-domain.md) includes proposals for future integration.

## Local development

Follow [CONTRIBUTING.md](CONTRIBUTING.md) for the Node version and first-time setup. In a fresh clone, run these commands from the repository root.

```sh
npm run setup
npm run doctor
npm run preview:training
```

Stop the preview before running checks. Use synthetic players and games. For artwork requirements see [PDA build](docs/pda/README.md#build).

| From the repository root         | Purpose                                                           |
| -------------------------------- | ----------------------------------------------------------------- |
| `npm run impact`                 | See which applications and checks a change affects                |
| `npm run check:affected`         | Run the selected checks                                           |
| `npm run check:all`              | Check both npm packages                                           |
| `npm test`                       | Build the PDA and run the root tests, including the local service |
| `npm --prefix apps/website test` | Build and test the website and CRM with synthetic data            |

## Releases and private data

The [PDA release guide](docs/release-and-testing.md) covers PWA and Android builds. The [Pages staging build](docs/pda/README.md#pda-staging-site) uses the Cloudflare project `mars-pda`. Website Workers have their own [deployment and recovery procedures](apps/website/README.md).

Keep private event packs, player data, organizer exports, signing keys and credentials out of Git. Review the [quest reveal guidance](https://chatgpt.com/space/page_1fab3ee91a288191bd741df572b28473) before changing player discoveries.
