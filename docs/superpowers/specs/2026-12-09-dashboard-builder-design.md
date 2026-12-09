# HA Dashboard Builder (add-on) — Design

## Intenção
Add-on do Home Assistant com um editor visual para criar dashboards personalizados no estilo glass da casa-mobile: adicionar botões, secções e áreas, e ligar entidades e dispositivos reais, sem escrever YAML.

## Objetivos
- Editor drag-and-drop: dashboards > vistas > secções > cartões/botões.
- Seletor de entidades, dispositivos e áreas lido do HA em tempo real.
- Botões com ação configurável (toggle, serviço, navegação).
- Presets de estilo glass reutilizáveis (cores, blur, raios, ícones).
- Importar um dashboard Lovelace existente (ex.: casa-mobile) como ponto de partida; templates incluídos.
- Pré-visualização móvel no editor.
- Publicar o resultado como dashboard Lovelace nativo.

## Não-objetivos
- Não substituir o runtime do Lovelace nem criar uma SPA própria para o utilizador final (abordagem B, adiada).
- Sem cloud nem contas externas.
- Sem suporte multi-utilizador complexo na v1.

## Anti-objetivos (falha mesmo que "funcione")
- Dashboards publicados que deixam de funcionar com o add-on desligado.
- Editar à mão o YAML gerado e perder alterações sem aviso.
- Sobrescrever a casa-mobile existente sem backup.

## Restrições
- Add-on HA (Docker, ingress, s6). UI Angular (v22) + TypeScript; backend Node.js.
- Comunicação com o HA via WebSocket API (token do supervisor): registos de entidades/dispositivos/áreas e gravação de dashboards.
- Armazenamento local do próprio add-on (SQLite, com migrações versionadas) no /data.
- Só cartões que já usas (Mushroom, card_mod) + cartões nativos.

## Abordagens consideradas
- **A. Editor que gera Lovelace (ESCOLHIDA)**: simples, local, dashboards independentes do add-on. Limitada ao que o Lovelace permite.
- B. SPA própria: liberdade total, mas muito mais trabalho e dependência do add-on.
- C. Híbrido: A primeiro, vista própria depois, se for preciso.

## Arquitetura (decisões minhas, a corrigir)
- Modelo interno em JSON (dashboard > vista > secção > cartão) guardado em SQLite; é a fonte de verdade.
- Gerador: modelo → config Lovelace, gravado em modo storage via `lovelace/dashboards/create` e `lovelace/config/save`. Marcado como gerido pelo add-on.
- Importador: Lovelace → modelo; cartões desconhecidos ficam como bloco "YAML bruto" (sem perda).
- Backup automático da config anterior antes de cada publicação.
- Ingress para a UI; sem portas expostas.

## Fases
1. Esqueleto do add-on + ligação ao HA + lista de entidades/áreas.
2. Modelo, editor de secções/botões, pré-visualização.
3. Gerador Lovelace + publicação + backup.
4. Presets glass + templates + importador.

## Deixado ao implementador
Escolha da biblioteca de drag-and-drop, esquema exato da SQLite, nomes dos presets, ícones.
