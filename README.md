# HA Dashboard Builder

Add-on para o Home Assistant que permite construir dashboards Lovelace de forma visual (via ingress, no menu lateral).

## Instalação

1. No Home Assistant: **Definições → Add-ons → Loja de add-ons**.
2. Menu (⋮) no canto superior direito → **Repositórios**.
3. Adicionar o URL deste repositório GitHub e clicar em **Adicionar**.
4. Atualizar a página, abrir **HA Dashboard Builder** e clicar em **Instalar** (a imagem é construída localmente; demora alguns minutos).
5. **Iniciar** e ativar "Mostrar na barra lateral".

## Notas

- Arquiteturas suportadas: aarch64, amd64.
- Os dados ficam em `/data/builder.db` (incluídos nas cópias de segurança do add-on).
- Código: `dashboard_builder/server` (Fastify + SQLite) e `dashboard_builder/web` (Angular).
