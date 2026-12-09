# HA Dashboard Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add-on do Home Assistant com editor visual que gera dashboards Lovelace no estilo glass da casa-mobile.

**Architecture:** Backend Node.js (Fastify) liga-se ao HA por WebSocket, guarda o modelo em SQLite e publica Lovelace nativo. Frontend Angular servido por ingress. O modelo JSON é a fonte de verdade; gerador e importador são funções puras.

**Tech Stack:** Angular 22, TypeScript, Node.js, Fastify, better-sqlite3, ws, Vitest, Docker (add-on HA, s6).

**Spec:** `docs/superpowers/specs/2026-12-09-dashboard-builder-design.md`

## Global Constraints
- UI Angular 22 + TypeScript; backend Node.js.
- Ingress apenas, sem portas expostas.
- SQLite em `/data`, com migrações versionadas (nunca `CREATE TABLE IF NOT EXISTS` solto).
- Dashboards publicados em Lovelace modo storage e independentes do add-on.
- Backup da config anterior antes de cada publicação.
- Cartões: nativos + Mushroom + card_mod.
- Sem cloud nem contas externas.

## Review Focus
1. Entidade apagada no HA depois de usada num cartão: o editor marca-a como "em falta" e não rebenta.
2. Importar Lovelace com cartões desconhecidos: ficam como `raw` e fazem round-trip sem perdas.
3. Publicar sem ligação ao HA: erro claro, nenhum dado perdido, modelo intacto.
4. Publicar o mesmo dashboard duas vezes: idempotente e com dois backups.
5. Nome/URL de dashboard repetido ou inválido: rejeitado com mensagem.

## File Structure
```
addon/config.yaml, Dockerfile, run.sh      # definição do add-on (ingress)
server/src/ha/client.ts                    # WebSocket HA
server/src/db/{db.ts,migrations/*.sql}     # SQLite + migrações
server/src/model/{types.ts,validate.ts}    # modelo Dashboard>View>Section>Card
server/src/lovelace/{generate.ts,import.ts,publish.ts,presets.ts}
server/src/api/routes.ts
web/src/app/{entities,editor,preview,dashboards,templates}/
```

### Task 1: Esqueleto do add-on + cliente HA
**Files:** Create `addon/*`, `server/src/ha/client.ts`, `server/src/api/routes.ts`; Test `server/test/ha-client.test.ts`
**Interfaces:**
- Produces: `class HaClient { connect(): Promise<void>; call<T>(type: string, payload?: object): Promise<T>; getEntities(): Promise<HaEntity[]>; getAreas(): Promise<HaArea[]>; getDevices(): Promise<HaDevice[]> }`; rota `GET /api/entities`.
- [ ] Teste: `getEntities` devolve entidades de um servidor WS falso; falha de autenticação rejeita com `HaAuthError`.
- [ ] Executar: `npx vitest run ha-client` → FAIL.
- [ ] Implementar `HaClient` (token do supervisor `SUPERVISOR_TOKEN`, URL `ws://supervisor/core/websocket`).
- [ ] Implementar `addon/config.yaml` com `ingress: true`, `panel_icon`, e Dockerfile.
- [ ] Executar testes → PASS; `docker build addon` OK.
- [ ] Commit.

### Task 2: Modelo e base de dados
**Files:** Create `server/src/model/{types.ts,validate.ts}`, `server/src/db/{db.ts,migrations/001_init.sql}`; Test `server/test/model.test.ts`, `server/test/db.test.ts`
**Interfaces:**
- Produces: tipos `Dashboard{id,slug,title,views:View[]}`, `View{id,title,sections:Section[]}`, `Section{id,title,areaId?,cards:Card[]}`, `Card{id,type:'button'|'entity'|'light'|'climate'|'raw',entityId?,name?,icon?,action?:Action,style?:string,raw?:object}`; `validateDashboard(d): ValidationResult`; `DashboardRepo{list,get,save,delete}`.
- [ ] Testes: slug inválido ou repetido rejeitado; migração corre uma vez e a versão fica em `schema_version`; save+get faz round-trip.
- [ ] Implementar migração 001 e runner de migrações versionado.
- [ ] Testes PASS. Commit.

### Task 3: Gerador Lovelace
**Files:** Create `server/src/lovelace/{generate.ts,presets.ts}`; Test `server/test/generate.test.ts`
**Interfaces:**
- Consumes: tipos da Task 2.
- Produces: `generateLovelace(d: Dashboard, preset: GlassPreset): LovelaceConfig`; `GLASS_PRESETS: Record<string,GlassPreset>`.
- [ ] Testes: botão com ação `toggle` gera `tap_action: {action:'toggle'}`; card `raw` passa sem alterações; preset glass aplica `card_mod` com blur; entidade em falta gera cartão com aviso, sem exceção.
- [ ] Implementar e passar testes. Commit.

### Task 4: Publicação com backup
**Files:** Create `server/src/lovelace/publish.ts`, migração `002_backups.sql`; Test `server/test/publish.test.ts`
**Interfaces:**
- Produces: `publish(ha: HaClient, d: Dashboard): Promise<{backupId:number}>`; rota `POST /api/dashboards/:id/publish`.
- [ ] Testes (HA falso): cria o dashboard se não existir (`lovelace/dashboards/create`); lê e guarda backup antes de `lovelace/config/save`; HA offline → `HaUnavailableError`, sem escrita; segunda publicação cria segundo backup.
- [ ] Implementar, passar testes. Commit.

### Task 5: Importador
**Files:** Create `server/src/lovelace/import.ts`; Test `server/test/import.test.ts`
**Interfaces:** `importLovelace(cfg: LovelaceConfig): Dashboard`; rota `POST /api/import {urlPath}`.
- [ ] Testes: cartões conhecidos mapeados; desconhecidos viram `raw`; `generate(import(cfg))` ≈ `cfg` (round-trip) para a fixture casa-mobile.
- [ ] Implementar, passar. Commit.

### Task 6: Frontend — seletor de entidades e lista de dashboards
**Files:** Create `web/src/app/entities/*`, `web/src/app/dashboards/*`; Test specs ao lado.
- [ ] Testes: pesquisa filtra por nome/área/domínio; criar/apagar dashboard chama a API; erros de validação aparecem no formulário.
- [ ] Implementar com Angular 22 (signals, standalone). Commit.

### Task 7: Frontend — editor e pré-visualização
**Files:** Create `web/src/app/editor/*`, `web/src/app/preview/*`
- [ ] Testes: adicionar, mover e apagar secção/cartão altera o modelo; editar painel de propriedades (entidade, ícone, ação, estilo); entidade em falta mostra badge; pré-visualização móvel reflete o modelo.
- [ ] Implementar drag-and-drop (Angular CDK). Botão "Publicar" com confirmação. Commit.

### Task 8: Templates glass e importação na UI
**Files:** Create `web/src/app/templates/*`, `server/src/templates/*.json`
- [ ] Testes: instanciar template cria dashboard válido; botão "Importar do HA" lista dashboards Lovelace existentes e importa.
- [ ] Implementar 3 templates (sala, quarto, controlo rápido). Commit.

### Task 9: Verificação ponta a ponta
- [ ] Construir a imagem, instalar como add-on local num HA de teste (não no de produção), criar um dashboard, publicar, confirmar no Lovelace e desligar o add-on: o dashboard continua a funcionar.
- [ ] Importar a casa-mobile num dashboard de teste e confirmar que o backup existe.
