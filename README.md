# Barbearia dos Mano — plataforma própria

Site institucional de alta conversão, agendamento online com **aprovação manual obrigatória** e painel administrativo completo para a Barbearia dos Mano.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage, RLS) · Recharts.

---


## Demonstração sem Supabase (rodar no próprio computador)

O sistema tem um **modo demonstração** que funciona sem Supabase e sem internet. Ele usa um PostgreSQL embutido (PGlite), com as mesmas migrations, regras de agenda e permissões. Os dados de exemplo são fictícios: há uma agenda dos últimos 30 dias e dos próximos 6, além de pedidos pendentes e do cupom `BEMVINDO10`.

**Windows (mais fácil):** dê dois cliques em `INICIAR-DEMONSTRACAO.bat`. Na primeira vez, ele instala as dependências e compila o sistema, o que leva alguns minutos. Depois, o site abre sozinho em http://localhost:3000.

**Pelo terminal:**
```bash
npm install
npm run demo:prod     # versão rápida, ideal para apresentar
# ou: npm run demo    # modo desenvolvimento
npm run demo:reset    # volta os dados da demonstração ao estado inicial
```

Logins do painel (`/admin`), todos com a senha `demo1234`:
- `dono@demo.local`: proprietário
- `lucas@demo.local`, `amilton@demo.local`, `geovani@demo.local`: barbeiros

Os dados ficam na pasta `.demo-data/`, que não vai para o Git. No modo demonstração não há envio de e-mail nem de WhatsApp. A "Minha conta" do cliente entra direto com o e-mail informado.

O modo demonstração liga com `DEMO_MODE=1` (os scripts `npm run demo*` já fazem isso) ou, só em desenvolvimento, quando não há Supabase configurado. Com as variáveis do Supabase preenchidas e sem `DEMO_MODE`, o sistema usa o Supabase normalmente.

**Publicação na Hostinger:** veja [HOSTINGER.md](HOSTINGER.md) (plano Business/Cloud com Node.js Web Apps ou VPS), apontando para o Supabase em produção. Em produção o modo demonstração só liga com `DEMO_MODE=1` explícito.

## 1. O que existe

### Área pública
| Rota | O que faz |
|---|---|
| `/` | Landing page: hero com CTAs, sobre/diferenciais, equipe, serviços (preço, duração, profissionais), galeria com ampliação, avaliações reais, localização/mapa/WhatsApp/Instagram/horários, CTA final e barra fixa de agendamento no celular. Seções sem conteúdo ficam ocultas (nada é inventado). |
| `/agendar` | Assistente em 6 passos: serviço → profissional (ou "qualquer profissional disponível") → dia e horário (somente horários realmente livres) → nome e celular → forma de pagamento → revisão. |
| `/agendamento/[token]` | Página privada do pedido (link secreto): status, PIX com botão copiar e envio de comprovante, aceitar horário sugerido, cancelar (dentro do prazo), pedir outro horário após recusa/expiração. |

### Painel (`/admin`)
Dashboard com filtros e gráficos · Solicitações pendentes (aprovar, recusar, sugerir horário, trocar profissional) · Agenda dia/semana/mês com filtros por profissional e status · Detalhe do agendamento (reagendar, cancelar, concluído, não compareceu, pagamento, observações, mensagens) · Novo agendamento manual · Profissionais (perfil, foto, especialidades, serviços, expediente semanal com intervalos, folgas/férias/bloqueios, horários excepcionais) · Clientes (histórico, visitas, último atendimento, preferências) · Serviços (preço, duração, intervalo, imagem, profissionais, excluir só sem dependências) · Folgas e feriados da barbearia · Financeiro (recebido × em aberto, por profissional/serviço/forma, diário e mensal) · Galeria e avaliações · Notificações · Equipe e permissões · Configurações · Histórico de alterações.

### Níveis de acesso
| Papel | Acesso |
|---|---|
| **Proprietário** | Tudo, incluindo equipe/permissões e histórico de alterações. |
| **Administrador** | Somente as permissões marcadas pelo proprietário (agendamentos, clientes, profissionais, serviços, horários, ver financeiro, confirmar pagamentos, relatórios, configurações, conteúdo do site). |
| **Barbeiro** | Própria agenda, próprios atendimentos e clientes relacionados, próprio desempenho; marca concluído/não compareceu; edita o próprio perfil público. Não vê financeiro global nem altera configurações. |

As regras valem **no banco** (RLS + funções que conferem permissão), não só na interface.

---

## 2. Regras de negócio implementadas

- **Todo pedido público entra como `PENDENTE DE APROVAÇÃO`.** Nenhum caminho público confirma agendamento.
- **Disponibilidade real** (função `check_availability`): duração do serviço, intervalo após o serviço, expediente semanal com várias faixas por dia, horários excepcionais por data, folgas/férias/feriados/bloqueios (do profissional ou da barbearia toda), antecedência mínima e janela máxima, fuso `America/Sao_Paulo`.
- **Sem sobreposição, garantido pelo PostgreSQL:** restrição `EXCLUDE` em `(profissional, intervalo)` para tudo que ocupa horário, mais trava por profissional (`pg_advisory_xact_lock`) em pedidos, aprovações e reagendamentos.
- **Retenção configurável:** um pedido pendente pode segurar o horário por N minutos (padrão 120). Com `0`, vários pedidos podem disputar o mesmo horário e só o primeiro aprovado fica. Pedidos não analisados expiram após N horas (padrão 24) ou quando o horário passa.
- **Aprovação transacional:** `approve_appointment` trava o pedido, revalida a disponibilidade e só então confirma, registrando **quem aprovou e quando**. Se o horário não estiver mais livre, a aprovação é bloqueada com mensagem clara.
- **Sugestão de horário:** o cliente aceita pelo link; o pedido muda de horário e **continua pendente** até a aprovação final.
- **Pagamentos:** forma escolhida ≠ pagamento recebido. Status: pendente, em análise (comprovante enviado), confirmado, recusado, cancelado. Confirmação sempre manual e só para atendimento aprovado. **Receita = apenas pagamentos confirmados.**
- **Anti-abuso:** limite de pedidos pendentes por telefone (padrão 2).
- **Auditoria:** gatilhos registram toda inclusão/alteração/exclusão relevante com autor e horário.

---

## 3. Dados reais já carregados (`supabase/seed.sql`)

Extraídos do sistema atual (inBarber), dez/2026:

| Serviço | Preço | Duração |
|---|---|---|
| Corte & Barba | R$ 60,00 | 50 min |
| Corte | R$ 45,00 | 40 min |
| Pezinho | R$ 15,00 | 10 min |
| Corte e cavanhaque | R$ 50,00 | 45 min |
| Corte e pigmentação | R$ 60,00 | 50 min |
| Nevou | R$ 140,00 | 20 min |
| Reflexo | R$ 120,00 | 30 min |
| Luzes | R$ 130,00 | 30 min |
| Colometria | R$ 145,00 | 15 min |

Profissionais: **Lucas, Amilton, Geovani**. Intervalo entre horários oferecidos: 10 min. Instagram: `@amiltonbarbeiro_`.

> Todos os profissionais começam habilitados para todos os serviços. **Revise** em Painel › Profissionais.

### Informações que ainda faltam (preencher no painel)
Expediente de cada profissional · endereço, mapa e WhatsApp · horário de funcionamento para exibição · chave PIX e nome do recebedor · logotipo · foto principal e do espaço · fotos dos barbeiros e dos serviços · fotos da galeria · avaliações reais (ou link do Google) · textos de história/diferenciais · domínio.

---

## 4. Publicação (passo a passo)

### 4.1 Supabase
O projeto **Barbeiro** (`prurzhavleemvgwhppcl`) já está com as migrações 0100–0600 e os dados iniciais aplicados.
Para um projeto novo:
1. Crie um projeto em <https://supabase.com> (região São Paulo).
2. Aplique as migrações **na ordem** (`supabase/migrations/*.sql`):
   - com a CLI: `npx supabase link --project-ref SEU_REF` e `npx supabase db push`; ou
   - no **SQL Editor**, executando cada arquivo em ordem.
3. Execute `supabase/seed.sql` (idempotente: só insere quando as tabelas estão vazias).
4. **Authentication › URL Configuration:** *Site URL* = seu domínio; *Redirect URLs* = `https://seudominio/auth/callback` e `http://localhost:3000/auth/callback`.
5. **Authentication › Providers › Email:** mantenha e-mail ativo. A área do cliente (`/minha-conta`) usa link de acesso por e-mail, então **"Allow new users to sign up" precisa ficar ligado**. Isso não dá acesso ao painel: só entra em `/admin` quem tem registro ativo em `profiles`.
6. Opcional: ative a extensão `pg_cron` e execute `supabase/cron.sql` (manutenção a cada 10 min).
7. Tipos TypeScript do banco: `src/lib/database.types.ts` (regenerar com `npx supabase gen types typescript --project-id SEU_REF`).

### 4.2 Primeiro acesso (proprietário)
1. Em **Authentication › Users › Add user**, crie o usuário do proprietário (e-mail + senha, "Auto confirm").
2. No **SQL Editor**:
   ```sql
   insert into public.profiles (id, full_name, email, role)
   select id, 'Nome do Proprietário', email, 'owner' from auth.users where email = 'email@do.proprietario';
   ```
3. Entre em `/admin/login`. Os demais acessos (administradores e barbeiros) são criados em **Equipe e permissões**.

### 4.3 Hostinger
Passo a passo completo em **[HOSTINGER.md](HOSTINGER.md)**. Resumo:
1. Plano com Node.js: **Business/Cloud (Node.js Web Apps)** ou **VPS**. Os planos Single/Premium (só estático/PHP) não rodam o sistema.
2. Cadastre as variáveis de `.env.example` **antes do primeiro build**. `SUPABASE_SECRET_KEY` (ou `SUPABASE_SERVICE_ROLE_KEY`) **nunca** deve ter prefixo `NEXT_PUBLIC_`.
3. Build `npm run build`, início `npm start`, Node 22. Configure o domínio/SSL e atualize `NEXT_PUBLIC_SITE_URL` e a URL no Supabase (4.1, passo 4).
4. Rotina `/api/cron`: agendador interno (`INTERNAL_CRON_MINUTES=10`) ou Cron Job do hPanel chamando `/api/cron?key=CRON_SECRET`.
5. Segurança (limite de tentativas, captcha Turnstile, cabeçalhos/HTTPS, uploads, ordem das migrations 0800/0900): [HOSTINGER.md, seção 6](HOSTINGER.md#6-segurança).

### 4.4 Desenvolvimento local
```bash
npm install
cp .env.example .env.local   # preencha com os dados do projeto Supabase
npm run dev
```

---

## 5. WhatsApp

As mensagens (pedido recebido, aprovado, recusado, sugestão, horário alterado, cancelado, lembrete) são **geradas e enfileiradas** no banco (`notifications`).

- **Sem integração:** o painel mostra cada mensagem com o botão **Abrir no WhatsApp** (abre a conversa com o texto pronto) e **Marcar como enviada**. Nada é marcado como enviado sem ação humana.
- **Com a API oficial (WhatsApp Business Cloud API, Meta):**
  1. Conta no Meta Business verificada e um número dedicado ao WhatsApp Business Platform.
  2. App no Meta for Developers com o produto WhatsApp; gere um **token permanente** (usuário do sistema) e anote o **Phone Number ID**.
  3. Crie e aprove **modelos de mensagem** (categoria *Utilidade*), um por tipo, com corpo contendo um único parâmetro `{{1}}` (o sistema envia o texto completo nele).
  4. Preencha `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` e os `WHATSAPP_TEMPLATE_*`.
  5. O envio é feito na hora da ação e pela rotina `/api/cron`. Falhas ficam registradas e podem ser enviadas manualmente.
  - A Meta cobra por conversa iniciada pela empresa; consulte a tabela de preços vigente.

---

## 6. Testes

### Regras do banco (PostgreSQL 16)
```bash
PGHOST=/caminho/do/socket PGPORT=5432 supabase/tests/run_tests.sh
```
66 verificações, incluindo: dois clientes no mesmo horário (sequencial e **concorrente**), dois administradores aprovando horários conflitantes **ao mesmo tempo**, barbeiro tentando ver agenda de outro, anônimo tentando ler agendamentos/clientes de terceiros, cancelamento, reagendamento, sugestão, solicitações expiradas, bloqueios, feriados, pagamentos pendentes fora da receita e proteções de campos administrativos.

### Ponta a ponta
Validado no navegador (Chrome, viewport de celular e desktop): cliente agenda → proprietário aprova no painel → cliente vê "Horário confirmado"; barbeiro redirecionado ao tentar abrir o financeiro.

---

## 7. Estrutura
```
src/app/                   rotas (site, /agendar, /agendamento/[token], /admin/*, /api/cron)
src/components/            UI, site e painel
src/lib/                   supabase (server/public/admin), auth/permissões, formatação e fuso, notificações
supabase/migrations/       esquema, regras de negócio, RLS, storage, utilitários do painel
supabase/seed.sql          dados reais iniciais
supabase/tests/            testes das regras no banco
```
