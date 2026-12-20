<div align="center">

# ✂️ Barbearia dos Mano

**Site institucional, agendamento online com aprovação manual e painel administrativo completo (CMS)**

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_·_Auth_·_Storage-3FCF8E?logo=supabase&logoColor=white)
![Hostinger](https://img.shields.io/badge/Deploy-Hostinger-673DE6?logo=hostinger&logoColor=white)
![Mobile first](https://img.shields.io/badge/Layout-mobile--first-C9A35B)

<img src="docs/img/site-inicio.jpg" alt="Página inicial do site da Barbearia dos Mano" width="900">

</div>

> As capturas de tela deste README foram feitas no **modo demonstração**, com dados fictícios (a faixa laranja "Modo demonstração · dados fictícios" aparece só nesse modo).

---

## 📑 Sumário

1. [Visão geral](#-visão-geral)
2. [Telas](#-telas)
3. [Começar em 1 minuto (modo demonstração)](#-começar-em-1-minuto-modo-demonstração)
4. [Arquitetura](#-arquitetura)
5. [Site público](#-site-público)
6. [Fluxo do agendamento](#-fluxo-do-agendamento)
7. [Painel administrativo](#-painel-administrativo)
8. [Personalização do site (CMS)](#-personalização-do-site-cms)
9. [Imagens e Storage](#-imagens-e-storage)
10. [Acesso ao painel: desenvolvimento × produção](#-acesso-ao-painel-desenvolvimento--produção)
11. [Níveis de acesso](#-níveis-de-acesso)
12. [Regras de negócio](#-regras-de-negócio)
13. [Banco de dados e migrations](#-banco-de-dados-e-migrations)
14. [Variáveis de ambiente](#-variáveis-de-ambiente)
15. [Instalação e publicação](#-instalação-e-publicação)
16. [WhatsApp](#-whatsapp)
17. [Segurança](#-segurança)
18. [Testes e qualidade](#-testes-e-qualidade)
19. [Estrutura de pastas](#-estrutura-de-pastas)
20. [Roteiro: próxima fase](#-roteiro-próxima-fase)

---

## 🔎 Visão geral

| | |
|---|---|
| **Para o cliente** | Página inicial que convence e leva ao agendamento. Escolhe serviço, profissional e horário **realmente livre** em poucos toques, acompanha o pedido por um link privado e paga por PIX (com envio de comprovante) ou na barbearia. |
| **Para a barbearia** | Painel para aprovar pedidos, ver a agenda, cuidar de profissionais, serviços, folgas, cupons, clientes e finanças, e **editar o site inteiro sem programador**: textos, imagens, botões, seções, contatos e redes sociais. |
| **Garantias** | Nenhum pedido é confirmado sozinho. O banco impede dois clientes no mesmo horário, mesmo com cliques simultâneos. Cada pessoa da equipe só vê o que a permissão dela libera, e essa regra vale **no banco** (RLS), não só na tela. |
| **Tecnologia** | Next.js 15 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, Storage, RLS) · sharp (otimização de imagens) · Recharts. |

---

## 🖼️ Telas

### Site público

<table>
  <tr>
    <td width="50%"><img src="docs/img/site-servicos.jpg" alt="Serviços e preços"><br><sub><b>Serviços e preços</b>: vêm do banco; o que o dono muda no painel aparece aqui.</sub></td>
    <td width="50%"><img src="docs/img/site-equipe.jpg" alt="Equipe"><br><sub><b>Equipe</b>: foto, especialidades, serviços e atalho para agendar com cada profissional.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/img/agendar-desktop.jpg" alt="Agendamento em 6 passos"><br><sub><b>Agendamento em 6 passos</b>: serviço → profissional → horário → dados → pagamento → revisão.</sub></td>
  </tr>
</table>

### No celular (mobile-first)

<table>
  <tr>
    <td align="center"><img src="docs/img/celular-inicio.jpg" alt="Início no celular" width="200"><br><sub>Início com botão fixo "Agendar"</sub></td>
    <td align="center"><img src="docs/img/celular-agendar.jpg" alt="Agendar no celular" width="200"><br><sub>Agendamento</sub></td>
    <td align="center"><img src="docs/img/celular-dashboard.jpg" alt="Painel no celular" width="200"><br><sub>Painel com barra inferior</sub></td>
    <td align="center"><img src="docs/img/celular-menu.jpg" alt="Menu do painel no celular" width="200"><br><sub>Menu completo do painel</sub></td>
  </tr>
</table>

### Painel administrativo

<table>
  <tr>
    <td width="50%"><img src="docs/img/painel-dashboard.jpg" alt="Dashboard"><br><sub><b>Dashboard</b>: atalhos, contadores reais, receita confirmada e gráficos.</sub></td>
    <td width="50%"><img src="docs/img/painel-solicitacoes.jpg" alt="Solicitações"><br><sub><b>Solicitações</b>: aprovar, recusar, sugerir outro horário ou trocar o profissional.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/painel-agenda.jpg" alt="Agenda semanal"><br><sub><b>Agenda</b>: dia, semana ou mês, com filtro por profissional e status.</sub></td>
    <td><img src="docs/img/painel-personalizacao.jpg" alt="Personalização do site"><br><sub><b>Personalização do site</b>: textos, botões, imagens e seções da página inicial.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/painel-servicos.jpg" alt="Serviços"><br><sub><b>Serviços</b>: foto, preço, duração, ativo/inativo e ordem de exibição.</sub></td>
    <td><img src="docs/img/painel-profissionais.jpg" alt="Profissionais"><br><sub><b>Profissionais</b>: perfil, horários, folgas e aviso quando ainda não aparece no agendamento.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/painel-galeria.jpg" alt="Galeria"><br><sub><b>Galeria</b>: envio com prévia, rascunho ou publicado, título e descrição.</sub></td>
    <td><img src="docs/img/painel-confirmacao.jpg" alt="Confirmação antes de desativar"><br><sub><b>Confirmação</b> antes de excluir ou desativar qualquer coisa.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/painel-financeiro.jpg" alt="Financeiro"><br><sub><b>Financeiro</b>: recebido × em aberto, por profissional, serviço e forma de pagamento.</sub></td>
    <td><img src="docs/img/painel-login.jpg" alt="Login do painel"><br><sub><b>Login da equipe</b> (na demonstração, os acessos de teste aparecem na tela).</sub></td>
  </tr>
</table>

---

## 🚀 Começar em 1 minuto (modo demonstração)

O **modo demonstração** roda sem Supabase e sem internet. Ele usa um PostgreSQL embutido ([PGlite](https://pglite.dev)) com **as mesmas migrations, regras de agenda e permissões** do sistema real. Os dados são fictícios: agenda dos últimos 30 dias e dos próximos 6, pedidos pendentes e o cupom `BEMVINDO10`.

**Windows (mais fácil):** dê dois cliques em `INICIAR-DEMONSTRACAO.bat`. Na primeira vez ele instala e compila (alguns minutos) e depois abre http://localhost:3000.

**Pelo terminal:**

```bash
npm install
npm run demo:prod     # versão otimizada, ideal para apresentar
# ou
npm run demo          # modo desenvolvimento (recarrega ao editar o código)

npm run demo:reset    # apaga os dados da demonstração (são recriados ao abrir o site)
```

| Login (senha `demo1234`) | Papel |
|---|---|
| `dono@demo.local` | Proprietário (acesso total) |
| `lucas@demo.local`, `amilton@demo.local`, `geovani@demo.local` | Barbeiros |

- Os dados ficam em `.demo-data/` (fora do Git). As imagens enviadas na demonstração ficam em `.demo-data/storage/`.
- Na demonstração não há envio de e-mail nem de WhatsApp; a "Minha conta" do cliente entra direto com o e-mail informado.
- Liga com `DEMO_MODE=1` (os scripts `npm run demo*` já fazem isso). Em produção **nunca** liga sozinho.

---

## 🏗️ Arquitetura

```mermaid
flowchart LR
    subgraph Navegador
        C["Cliente<br/>site e /agendar"]
        E["Equipe<br/>/admin"]
    end

    subgraph Servidor["Servidor Next.js (Hostinger · Node 22)"]
        MW["Middleware<br/>sessão, HTTPS, bloqueio do /admin"]
        RSC["Páginas (Server Components)"]
        SA["Server Actions<br/>validação, limite de tentativas,<br/>captcha, otimização de imagem"]
        CRON["/api/cron<br/>lembretes e expiração"]
    end

    subgraph Supabase
        AUTH["Auth<br/>sessões da equipe e clientes"]
        DB[("PostgreSQL<br/>RLS + funções + gatilhos")]
        ST[("Storage<br/>media · receipts")]
    end

    WA["WhatsApp Cloud API<br/>(opcional)"]

    C --> MW --> RSC
    E --> MW
    RSC --> DB
    SA --> DB
    SA --> ST
    SA --> AUTH
    CRON --> DB
    CRON --> WA
    C -. "imagens públicas" .-> ST
```

- **Tudo que grava passa pelo servidor** (Server Actions). A chave secreta do Supabase nunca chega ao navegador.
- **As regras moram no banco:** disponibilidade, aprovação, permissões e auditoria são funções e políticas do PostgreSQL. Mesmo que alguém chame a API do Supabase diretamente, as regras continuam valendo.
- **Páginas públicas com cache curto** (revalidação de 1 minuto) e revalidação imediata quando o painel salva algo.

---

## 🌐 Site público

| Rota | O que faz |
|---|---|
| `/` | Página inicial: topo com chamada e botões, faixa de destaques, diferenciais, sobre, equipe (com fotos de trabalho), serviços com preço e duração, números, galeria com ampliação, avaliações reais, contato (mapa, WhatsApp, Instagram, Facebook, TikTok, horários), chamada final e barra fixa "Agendar" no celular. **Seções sem conteúdo ficam ocultas**: nada é inventado. |
| `/agendar` | Assistente em 6 passos: serviço → profissional (ou "qualquer disponível") → dia e horário (só horários realmente livres) → nome e celular → forma de pagamento e cupom → revisão. |
| `/agendamento/[token]` | Página privada do pedido (link secreto): status, PIX com botão copiar, envio de comprovante, aceitar horário sugerido, cancelar dentro do prazo, pedir outro horário. |
| `/minha-conta` | Área do cliente por link de acesso no e-mail: histórico e pedidos em andamento. |

Tudo que aparece no site vem do banco e é editável no painel. Nenhum dado fictício é exibido como real (o modo demonstração avisa na tela).

---

## 🗓️ Fluxo do agendamento

```mermaid
sequenceDiagram
    autonumber
    actor Cliente
    participant Site as Site (/agendar)
    participant Srv as Servidor Next.js
    participant DB as PostgreSQL
    actor Equipe as Equipe (/admin)

    Cliente->>Site: escolhe serviço, profissional e dia
    Site->>Srv: pede horários livres
    Srv->>DB: check_availability()
    DB-->>Site: somente horários realmente livres
    Cliente->>Site: confirma dados e pagamento
    Site->>Srv: cria pedido (limite de tentativas + captcha)
    Srv->>DB: request_appointment_server() com trava por profissional
    DB-->>Cliente: link privado · status PENDENTE
    Equipe->>Srv: Aprovar
    Srv->>DB: approve_appointment(): trava, revalida e confirma
    DB-->>Equipe: confirmado (registra quem aprovou e quando)
    Srv-->>Cliente: mensagem "horário confirmado" (WhatsApp)
```

### Ciclo de vida do pedido

```mermaid
stateDiagram-v2
    [*] --> Pendente: cliente agenda
    Pendente --> Confirmado: equipe aprova
    Pendente --> Recusado: equipe recusa
    Pendente --> Pendente: cliente aceita horário sugerido
    Pendente --> Expirado: prazo de análise venceu
    Pendente --> Cancelado: cliente cancela
    Confirmado --> Concluído: atendimento feito
    Confirmado --> Faltou: cliente não compareceu
    Confirmado --> Cancelado: cancelado dentro do prazo
    Confirmado --> Confirmado: reagendado pela equipe
    Concluído --> [*]
    Recusado --> [*]
    Expirado --> [*]
    Cancelado --> [*]
    Faltou --> [*]
```

---

## 🧭 Painel administrativo

```mermaid
mindmap
  root((Painel /admin))
    Operação
      Dashboard com atalhos e números reais
      Solicitações: aprovar, recusar, sugerir
      Agenda dia, semana e mês
      Novo agendamento manual
      Clientes e histórico
      Notificações e WhatsApp
    Catálogo
      Serviços: foto, preço, duração, ordem
      Profissionais: perfil, fotos, serviços
      Expediente, folgas, férias, exceções
      Folgas e feriados da barbearia
      Cupons
    Site
      Personalização da página inicial
      Galeria e avaliações
      Informações, contatos e redes
    Gestão
      Financeiro
      Equipe e permissões
      Histórico de alterações
```

| Área | Destaques |
|---|---|
| **Dashboard** | Atalhos (aprovar pedidos, agenda, personalizar site, serviços, profissionais, galeria, informações) conforme a permissão de cada pessoa. Contadores de profissionais e serviços ativos, fotos publicadas, agendamentos do dia, pendentes, confirmados, concluídos, cancelamentos e faltas. Receita do dia e do mês (só pagamentos **confirmados**), gráficos e, para o proprietário, as **atividades recentes**. |
| **Solicitações** | Pedidos do site aguardando análise: aprovar (mantendo ou trocando o profissional), recusar com motivo, sugerir outro horário, alterar horário. |
| **Agenda** | Visões dia/semana/mês, filtro por profissional e status, detalhe com reagendar, cancelar, concluir, falta, pagamento, observações e mensagens. |
| **Serviços** | Cadastro com foto (prévia antes de salvar), descrição, preço, duração, intervalo após o serviço e profissionais que fazem. Ativar/desativar com confirmação, setas para ordenar. **Mudar o preço não altera agendamentos já feitos**: o valor fica gravado no pedido. |
| **Profissionais** | Foto de perfil, bio, especialidades, serviços, expediente semanal com intervalos, horários excepcionais, folgas, férias e bloqueios, fotos de trabalho (exibidas no site), ativar/desativar e ordem. **Nunca são apagados**: desativar preserva o histórico. A lista avisa quando falta algo para aparecer no agendamento. |
| **Galeria e avaliações** | Envio de várias fotos com prévia, título, descrição, profissional, rascunho ou publicado, trocar foto, ordem, ativar e excluir. Avaliações reais cadastradas manualmente. |
| **Informações e regras** | Nome, WhatsApp, endereço, mapa, Instagram, Facebook, TikTok, links externos, PIX, antecedência mínima, janela de agendamento, retenção de horário, expiração e limites. |
| **Financeiro** | Recebido × em aberto, por profissional, serviço e forma de pagamento, diário e mensal. |
| **Equipe e permissões** | O proprietário cria administradores e barbeiros e marca as permissões de cada administrador. |
| **Histórico de alterações** | Auditoria automática: quem mudou o quê e quando (gatilhos no banco). |

**Experiência:** barra lateral no computador, menu recolhível no tablet e barra inferior com "Mais" no celular. Cada ação mostra um aviso de sucesso ou erro, e excluir ou desativar abre uma janela de confirmação (que no celular aparece na parte de baixo da tela). Os alvos de toque têm pelo menos 44 px.

---

## 🎨 Personalização do site (CMS)

Em **Painel › Personalização do site** o dono altera a página inicial sem mexer no código. Ao salvar, o site é atualizado na hora.

| Bloco | O que dá para mudar |
|---|---|
| **Topo da página** | Selo acima do título, título principal, subtítulo, texto e link dos dois botões, imagem de fundo. |
| **Seções exibidas** | Liga e desliga cada seção: faixa de destaques, diferenciais, sobre, equipe, serviços, números, galeria, avaliações, chamada final, contato. O menu do site acompanha. |
| **Sobre e diferenciais** | Texto institucional, história, lista de diferenciais e imagem. |
| **Chamada final** | Título, texto e imagem de fundo. |
| **Identidade** | Logotipo e descrição para o Google (SEO). |
| **Horários** | Texto de horário de funcionamento exibido no site. |

**Links aceitos nos botões:** `/agendar`, `#servicos`, `https://…`, `tel:…` e `mailto:…`. Links perigosos, como `javascript:`, são recusados pelo servidor.

```mermaid
flowchart LR
    A["Dono edita no painel"] --> B["Server Action valida<br/>tamanho, links, permissão"]
    B --> C{"Tem imagem?"}
    C -- sim --> D["sharp: gira, reduz,<br/>converte para WebP,<br/>remove metadados"]
    D --> E["Storage: media/home ou logo<br/>e apaga a imagem antiga"]
    C -- não --> F
    E --> F["Grava em shop_settings<br/>gatilho de auditoria"]
    F --> G["Revalida / e /agendar"]
    G --> H["Site atualizado"]
```

---

## 🖼️ Imagens e Storage

| Bucket | Acesso | Conteúdo |
|---|---|---|
| `media` | Público (até 8 MB · JPG, PNG, WEBP, AVIF) | Pastas `logo/`, `home/`, `barbers/`, `services/`, `gallery/` |
| `receipts` | **Privado** | Comprovantes de PIX, abertos pela equipe por link temporário de 10 minutos |

**O que o servidor faz com cada imagem enviada:**

1. Confere o tipo **pelo conteúdo do arquivo**, não pela extensão. Aceita até 12 MB na entrada.
2. Corrige a rotação da câmera e reduz pelo lado maior: logo 800 px, topo 2400 px, profissionais 1400 px, serviços 1200 px, galeria 1800 px.
3. Converte para **WebP** (qualidade 80; 90 no logo) e **remove metadados**, como a localização GPS da foto.
4. Gera um nome aleatório e grava na pasta certa.
5. Ao trocar ou excluir, **apaga o arquivo antigo** para não acumular lixo no Storage.

No navegador, o campo de imagem mostra a **prévia antes de salvar** e já recusa formatos inválidos e arquivos grandes demais.

---

## 🔐 Acesso ao painel: desenvolvimento × produção

Nesta fase o painel pode ser testado **sem login, mas apenas no computador de desenvolvimento**. Em produção ele fica **bloqueado** até a autenticação definitiva do proprietário ser ativada.

```mermaid
flowchart TD
    R["Pedido para /admin"] --> N{"NODE_ENV = development<br/>e ADMIN_DEV_ACCESS = 1?"}
    N -- sim --> H{"Endereço local ou<br/>rede interna?"}
    H -- sim --> DEV["dev-open<br/>/admin/acesso-dev cria uma sessão REAL<br/>do Supabase para a conta técnica"]
    H -- não --> X404["404"]
    N -- não --> D{"Modo demonstração?"}
    D -- sim --> LOGIN["login<br/>e-mail e senha"]
    D -- não --> P{"ADMIN_PANEL_ENABLED = 1?"}
    P -- sim --> LOGIN
    P -- não --> LOCK["locked<br/>'Painel temporariamente bloqueado'"]
```

| Ambiente | Comportamento |
|---|---|
| `npm run dev` com `ADMIN_DEV_ACCESS=1` | Entra direto no painel. O servidor cria uma **sessão real** do Supabase Auth para a conta técnica `acesso-dev@barbeariadosmano.invalid` (proprietário, sem senha, domínio que não recebe e-mail). RLS, permissões e auditoria continuam valendo, e uma faixa azul avisa que é acesso de desenvolvimento. |
| `next build` / `next start` (produção) | `/admin` mostra **"Painel temporariamente bloqueado"**, `/admin/acesso-dev` responde **404**, o login é recusado e a conta técnica é rejeitada, **mesmo que `ADMIN_DEV_ACCESS=1` esteja configurado**. |
| Produção com `ADMIN_PANEL_ENABLED=1` | Libera o login por e-mail e senha da equipe. Só ative quando a autenticação definitiva estiver pronta. |

**Por que é seguro:** a decisão é tomada **só no servidor**, por variáveis sem prefixo `NEXT_PUBLIC_`, que não vão para o navegador. Nenhuma alteração no navegador (cookie, localStorage, URL) libera o painel, e não existe "login falso": o acesso de desenvolvimento usa uma sessão verdadeira do Supabase.

> **Antes de liberar o painel em produção**, apague a conta técnica em *Supabase › Authentication › Users*.

---

## 👥 Níveis de acesso

| Papel | Acesso |
|---|---|
| **Proprietário** | Tudo, incluindo equipe, permissões e histórico de alterações. |
| **Administrador** | Só as permissões marcadas pelo proprietário: agendamentos, clientes, profissionais, serviços, horários, ver financeiro, confirmar pagamentos, relatórios, configurações, conteúdo do site. |
| **Barbeiro** | Própria agenda, próprios atendimentos e clientes relacionados, próprio desempenho. Marca concluído ou falta e edita o próprio perfil público. Não vê o financeiro geral nem altera configurações. |

As regras valem **no banco** (RLS e funções `has_perm` / `require_perm`), não só na interface. A permissão "conteúdo do site" dá acesso à personalização e à galeria, mas o gatilho `settings_guard` impede que ela altere regras de agenda, PIX ou contatos.

---

## 📏 Regras de negócio

- **Todo pedido do site entra como `PENDENTE`.** Nenhum caminho público confirma agendamento.
- **Disponibilidade real** (`check_availability`): duração do serviço, intervalo após o serviço, expediente com várias faixas por dia, exceções por data, folgas, férias, feriados e bloqueios (do profissional ou da barbearia toda), antecedência mínima, janela máxima e fuso `America/Sao_Paulo`.
- **Sem sobreposição, garantido pelo PostgreSQL:** restrição `EXCLUDE` em (profissional, intervalo) para tudo que ocupa horário, mais trava por profissional (`pg_advisory_xact_lock`) em pedidos, aprovações e reagendamentos.
- **Retenção configurável:** um pedido pendente segura o horário por N minutos (padrão 120). Com `0`, vários pedidos podem disputar o mesmo horário e só o primeiro aprovado fica. Pedidos não analisados expiram após N horas (padrão 24) ou quando o horário passa.
- **Aprovação transacional:** `approve_appointment` trava o pedido, revalida a disponibilidade e só então confirma, registrando **quem aprovou e quando**.
- **Sugestão de horário:** o cliente aceita pelo link e o pedido **continua pendente** até a aprovação final.
- **Pagamentos:** a forma escolhida não é o mesmo que pagamento recebido. Os status são pendente, em análise (comprovante enviado), confirmado, recusado e cancelado. A confirmação é sempre manual, e a **receita conta só os pagamentos confirmados**.
- **Preço histórico:** o valor do serviço é copiado para o agendamento. Mudar o preço depois não altera pedidos antigos.
- **Nada some:** profissionais e serviços com histórico são **desativados**, não apagados.
- **Anti-abuso:** limite de pedidos pendentes por telefone (padrão 2), limite de tentativas por IP e captcha opcional.
- **Auditoria:** gatilhos registram inclusão, alteração e exclusão com autor e horário.

---

## 🗄️ Banco de dados e migrations

```mermaid
erDiagram
    profiles ||--o| barbers : "barbeiro vinculado"
    barbers ||--o{ barber_services : faz
    services ||--o{ barber_services : "feito por"
    barbers ||--o{ working_hours : expediente
    barbers ||--o{ schedule_overrides : "exceções"
    barbers ||--o{ schedule_blocks : "folgas e bloqueios"
    customers ||--o{ appointments : agenda
    barbers ||--o{ appointments : atende
    services ||--o{ appointments : "serviço"
    appointments ||--o{ payments : pagamentos
    appointments ||--o{ notifications : mensagens
    barbers ||--o{ gallery_images : "fotos de trabalho"
    profiles ||--o{ audit_log : autor
```

| Migration | Conteúdo |
|---|---|
| `20261213000100_schema` | Tabelas, tipos, restrições (inclusive `EXCLUDE` contra sobreposição) |
| `20261213000200_functions` | Disponibilidade, pedido, aprovação, sugestão, reagendamento, expiração |
| `20261213000300_rls` | Políticas de acesso por papel e permissão |
| `20261213000400_storage` | Buckets `media` (público) e `receipts` (privado) e suas políticas |
| `20261213000500_admin_helpers` | Funções do painel (dashboard, financeiro, equipe) |
| `20261213000600_coupons_customer_access` | Cupons e área do cliente |
| `20261213000700_function_search_path` | `search_path` fixo nas funções (recomendação do Supabase) |
| `20261219000800_security_hardening` | Reforços de segurança (compatível com a versão anterior) |
| `20261219000900_lock_public_booking_rpc` | Pedidos só pelo servidor. ⚠️ **Aplicar depois do deploy** desta versão |
| `20261220001000_cms_site` | Campos de personalização do site, descrição na galeria, preparação da fase 2 (`owner_enrollment`, `profiles.cpf_hmac`). Só adições, nada é apagado |
| `20261221001100_performance_indexes` | Índices nas chaves estrangeiras e políticas RLS equivalentes mais rápidas (recomendações do Supabase). Sem alteração de dados |

**Situação do projeto Supabase `prurzhavleemvgwhppcl`:** 0100 a 0800 e 1000 aplicadas; **0900 pendente** (aplicar após o deploy); **1100 pendente** (aguardando autorização). Ainda não há usuário da equipe cadastrado (veja [primeiro acesso](#primeiro-acesso-do-proprietário)).

### Dados reais já carregados (`supabase/seed.sql`)

Extraídos do sistema anterior (inBarber), dezembro de 2026:

| Serviço | Preço | Duração |
|---|---:|---:|
| Corte & Barba | R$ 60,00 | 50 min |
| Corte | R$ 45,00 | 40 min |
| Pezinho | R$ 15,00 | 10 min |
| Corte e cavanhaque | R$ 50,00 | 45 min |
| Corte e pigmentação | R$ 60,00 | 50 min |
| Nevou | R$ 140,00 | 20 min |
| Reflexo | R$ 120,00 | 30 min |
| Luzes | R$ 130,00 | 30 min |
| Colometria | R$ 145,00 | 15 min |

Profissionais: **Lucas, Amilton, Geovani**. Intervalo entre horários: 10 min. Instagram: `@amiltonbarbeiro_`.

**Falta preencher pelo painel:** expediente de cada profissional, endereço, mapa e WhatsApp, horário de funcionamento, chave PIX, logotipo, imagem do topo, fotos dos barbeiros, serviços e galeria, avaliações reais, textos de história e diferenciais.

---

## ⚙️ Variáveis de ambiente

Modelo completo em [`.env.example`](.env.example). Nunca coloque uma chave secreta com prefixo `NEXT_PUBLIC_`.

| Variável | Onde | Para que serve |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | público | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | público | Chave `sb_publishable_…` |
| `SUPABASE_SECRET_KEY` | 🔒 servidor | Chave `sb_secret_…`, obrigatória (agendamento, uploads, equipe) |
| `NEXT_PUBLIC_SITE_URL` | público | Domínio do site, sem barra no final |
| `CRON_SECRET` | 🔒 servidor | Protege `/api/cron` |
| `INTERNAL_CRON_MINUTES` | servidor | Rotina interna (padrão `10`; `0` para usar Cron do hPanel) |
| `ADMIN_DEV_ACCESS` | servidor | `1` = painel sem senha **só** em `npm run dev` |
| `ADMIN_PANEL_ENABLED` | servidor | `1` = libera o login do painel em produção (padrão: bloqueado) |
| `OWNER_CPF_PEPPER` | 🔒 servidor | Fase 2: segredo do HMAC do CPF do proprietário |
| `DEMO_MODE` | servidor | `1` = modo demonstração (em produção, `0`) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | público / 🔒 | Captcha invisível (opcional) |
| `FORCE_HTTPS` | servidor | `1` = redireciona http → https |
| `WHATSAPP_*` | 🔒 servidor | API oficial do WhatsApp (opcional) |

---

## 📦 Instalação e publicação

### Desenvolvimento local com o Supabase

```bash
npm install
cp .env.example .env.local    # preencha com os dados do projeto Supabase
# opcional, para testar o painel sem senha no seu computador:
# ADMIN_DEV_ACCESS=1
npm run dev                   # http://localhost:3000  ·  painel em /admin
```

### Supabase (projeto novo)

1. Crie um projeto em <https://supabase.com> (região São Paulo).
2. Aplique as migrations **na ordem** (`supabase/migrations/*.sql`), pela CLI (`npx supabase link --project-ref SEU_REF` e `npx supabase db push`) ou executando cada arquivo no **SQL Editor**. Deixe a `0900` para depois do deploy.
3. Execute `supabase/seed.sql` (só insere quando as tabelas estão vazias).
4. **Authentication › URL Configuration:** *Site URL* = seu domínio; *Redirect URLs* = `https://seudominio/auth/callback` e `http://localhost:3000/auth/callback`.
5. **Authentication › Providers › Email:** mantenha o e-mail ativo e **"Allow new users to sign up" ligado** (a área do cliente usa link por e-mail). Isso não dá acesso ao painel: só entra em `/admin` quem tem registro ativo em `profiles`.
6. Opcional: extensão `pg_cron` e `supabase/cron.sql` (manutenção a cada 10 min).
7. Tipos TypeScript do banco: `npx supabase gen types typescript --project-id SEU_REF > src/lib/database.types.ts`.

### Primeiro acesso do proprietário

1. Em **Authentication › Users › Add user**, crie o usuário do proprietário (e-mail, senha e "Auto confirm").
2. No **SQL Editor**:
   ```sql
   insert into public.profiles (id, full_name, email, role)
   select id, 'Nome do Proprietário', email, 'owner' from auth.users where email = 'email@do.proprietario';
   ```
3. Em produção, defina `ADMIN_PANEL_ENABLED=1` e faça um novo deploy. Depois entre em `/admin/login`. Os demais acessos são criados em **Equipe e permissões**.

### Hostinger

Passo a passo completo em **[HOSTINGER.md](HOSTINGER.md)**. Resumo:

```mermaid
flowchart LR
    A["1. Aplicar migrations<br/>até 0800 e 1000"] --> B["2. Cadastrar variáveis<br/>antes do build"]
    B --> C["3. Deploy<br/>npm run build · npm start<br/>Node 22"]
    C --> D["4. Testar um agendamento"]
    D --> E["5. Aplicar migration 0900"]
    E --> F["6. Quando a autenticação<br/>definitiva estiver pronta:<br/>ADMIN_PANEL_ENABLED=1"]
```

- Planos com Node.js: **Business/Cloud (Node.js Web Apps)** ou **VPS**. Os planos Single/Premium (só estático/PHP) não rodam o sistema.
- As variáveis `NEXT_PUBLIC_*` são gravadas no build: cadastre todas **antes** do primeiro deploy.
- Rotina `/api/cron`: agendador interno (`INTERNAL_CRON_MINUTES=10`) ou Cron Job do hPanel chamando `/api/cron?key=CRON_SECRET`.
- `npm run pacote:hostinger` gera um `.zip` do código para envio manual.

---

## 💬 WhatsApp

As mensagens (pedido recebido, aprovado, recusado, sugestão, horário alterado, cancelado, lembrete) são **geradas e enfileiradas** no banco (`notifications`).

- **Sem integração:** o painel mostra cada mensagem com o botão **Abrir no WhatsApp** (abre a conversa com o texto pronto) e **Marcar como enviada**. Nada é marcado como enviado sem ação humana.
- **Com a API oficial (WhatsApp Business Cloud API, Meta):**
  1. Conta no Meta Business verificada e número dedicado ao WhatsApp Business Platform.
  2. App no Meta for Developers com o produto WhatsApp; gere um **token permanente** (usuário do sistema) e anote o **Phone Number ID**.
  3. Crie e aprove **modelos de mensagem** (categoria *Utilidade*), um por tipo, com um único parâmetro `{{1}}` (o sistema envia o texto completo nele).
  4. Preencha `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` e os `WHATSAPP_TEMPLATE_*`.
  5. O envio acontece na hora da ação e pela rotina `/api/cron`. Falhas ficam registradas e podem ser enviadas manualmente.

> A Meta cobra por conversa iniciada pela empresa; consulte a tabela de preços vigente.

---

## 🛡️ Segurança

| Camada | Proteção |
|---|---|
| **Chaves** | `SUPABASE_SECRET_KEY` só no servidor; `.env*` fora do Git. |
| **Banco** | RLS em todas as tabelas, funções que conferem permissão, gatilho que protege campos administrativos, auditoria automática. |
| **Painel** | Bloqueado em produção por padrão; acesso sem senha só em desenvolvimento local; decisão 100% no servidor. |
| **Formulários** | Validação no servidor, limite de tentativas por IP e por e-mail, captcha Turnstile opcional. |
| **Uploads** | Tipo conferido pelo conteúdo, limite de tamanho, nome gerado pelo servidor, metadados removidos, comprovantes em bucket privado. |
| **Links editáveis** | Só `/caminho`, `#âncora`, `https://`, `tel:` e `mailto:`; `javascript:` é recusado. Redes sociais exigem `https` e o domínio correto. |
| **Navegador** | CSP, HSTS (2 anos), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HTTPS obrigatório. |
| **Pedidos** | Depois da migration `0900`, a chave pública não cria pedidos nem testa cupons direto na API do Supabase. |
| **Fase 2 (CPF)** | O CPF nunca é gravado em texto: só o **HMAC-SHA256** com segredo do servidor. Senhas ficam com o Supabase Auth (bcrypt). |

Detalhes em [HOSTINGER.md, seção 6](HOSTINGER.md#6-segurança).

---

## ✅ Testes e qualidade

### Regras do banco, sem instalar nada (PGlite)

```bash
npm run test:regras     # 111 verificações, com TODAS as migrations atuais
npm run verificar       # tipos + lint + regras do banco
```

Cobre: pedido pendente, conflitos (inclusive a restrição `EXCLUDE` forçada), duração e intervalo, expediente, férias e feriados, fuso de Brasília, revalidação ao aprovar, pagamento separado do agendamento, preço histórico, cadastros que não podem ser apagados com histórico, permissões por papel, bloqueio da API pública (0900), proteções do CMS (1000), cupons e área do cliente.

### Concorrência real (PostgreSQL 16)

```bash
PGHOST=/caminho/do/socket PGPORT=5432 supabase/tests/run_tests.sh
```

66 verificações com duas conexões simultâneas, incluindo:
- dois clientes no mesmo horário, em sequência e ao mesmo tempo;
- dois administradores aprovando horários conflitantes ao mesmo tempo;
- barbeiro tentando ver a agenda de outro;
- visitante tentando ler dados de terceiros;
- cancelamento, reagendamento, sugestão, expiração, bloqueios e feriados;
- pagamentos pendentes fora da receita.

### Ponta a ponta do painel (dezembro de 2026)

Executado no navegador, no modo demonstração e **no Supabase real** (os dados de teste foram removidos depois):

| # | Teste | Resultado |
|---|---|:---:|
| 1 | Painel abre sem login em desenvolvimento | ✅ |
| 2 | Criar serviço com foto (prévia + WebP em `services/`) | ✅ |
| 3 | Alterar preço e ver no site | ✅ |
| 4 | Enviar foto para a galeria | ✅ |
| 5 | Trocar imagem principal, título e botão do topo | ✅ |
| 6 | Cadastrar profissional com foto | ✅ |
| 7 | Trocar a foto do profissional (a antiga é apagada) | ✅ |
| 8 | Definir horários do profissional e vê-lo no agendamento | ✅ |
| 9 | Desativar (com confirmação) e reativar serviço | ✅ |
| 10 | Site atualizado logo após salvar; ocultar/exibir seção | ✅ |
| 11 | Dados mantidos após recarregar | ✅ |
| 12 | Celular, tablet e computador | ✅ |
| 13 | Painel bloqueado em produção (`/admin/acesso-dev` → 404) | ✅ |

### Auditoria responsiva automática

```bash
npm run demo:prod                 # em um terminal
npm run audit:responsivo -- --shots
```

Verifica 26 páginas em 10 tamanhos de tela (de 320 px a 1920 px, incluindo tablet e celular deitado): rolagem horizontal, elementos cortados, alvos de toque menores que 44 px, textos menores que 12 px, zoom automático do iPhone e imagens deformadas. Último resultado: **260 verificações, nenhum problema grave**.

### Verificações estáticas

```bash
npx tsc --noEmit      # tipos
npx eslint src scripts
```

---

## 📁 Estrutura de pastas

```
├── docs/img/                     capturas de tela deste README
├── scripts/
│   ├── demo.mjs                  inicia/zera o modo demonstração
│   ├── responsive-audit.mjs      auditoria responsiva (Chrome via DevTools Protocol)
│   └── autorizar-cpf-proprietario.mjs   fase 2: gera o SQL que autoriza o CPF do dono
├── src/
│   ├── app/
│   │   ├── page.tsx              página inicial (lê tudo do banco)
│   │   ├── agendar/              assistente de agendamento
│   │   ├── agendamento/[token]/  página privada do pedido
│   │   ├── minha-conta/          área do cliente
│   │   ├── api/cron/             rotina de lembretes e expiração
│   │   └── admin/
│   │       ├── login/            login (ou aviso de painel bloqueado)
│   │       ├── acesso-dev/       acesso sem senha, só em desenvolvimento
│   │       └── (painel)/         dashboard, solicitações, agenda, serviços,
│   │                             profissionais, site, conteúdo, financeiro…
│   ├── components/
│   │   ├── site/                 seções do site público
│   │   ├── admin/                barra lateral, ordenação, ativar/desativar
│   │   └── ui/                   formulários, confirmação, campo de imagem
│   ├── lib/
│   │   ├── admin/                upload e otimização de imagens, ordenação
│   │   ├── security/             modo de acesso ao painel, limites, CPF (fase 2)
│   │   ├── demo/                 banco embutido do modo demonstração
│   │   ├── supabase/             clientes server/public/admin
│   │   └── auth.ts · types.ts · public-data.ts · format.ts
│   └── middleware.ts             sessão, HTTPS e proteção do /admin
├── supabase/
│   ├── migrations/               esquema, regras, RLS, storage, CMS
│   ├── seed.sql                  dados reais iniciais
│   ├── cron.sql                  manutenção via pg_cron (opcional)
│   └── tests/                    testes das regras no banco
├── HOSTINGER.md                  guia de publicação e segurança
└── INICIAR-DEMONSTRACAO.bat      atalho do modo demonstração no Windows
```

---

## 🧩 Roteiro: próxima fase

**Autenticação definitiva do proprietário.** O banco e as funções do servidor já estão prontos; falta a tela.

```mermaid
sequenceDiagram
    autonumber
    actor Dono
    participant Admin as Responsável técnico
    participant Srv as Servidor
    participant DB as PostgreSQL
    participant Auth as Supabase Auth

    Admin->>Admin: gera OWNER_CPF_PEPPER (só no servidor)
    Admin->>DB: autoriza o CPF (grava só o HMAC em owner_enrollment)
    Dono->>Srv: informa CPF, e-mail e senha na tela de cadastro
    Srv->>Srv: valida dígitos e calcula o HMAC
    Srv->>DB: checkOwnerEnrollment(): autorizado, não usado, sem outro dono?
    DB-->>Srv: allowed
    Srv->>Auth: cria usuário (senha com bcrypt)
    Srv->>DB: perfil owner + marca a autorização como usada
    Note over Srv,DB: O CPF sozinho nunca serve de login
```

- [ ] Tela de cadastro e de login do proprietário.
- [ ] Ativar `ADMIN_PANEL_ENABLED=1` e remover a conta técnica de desenvolvimento.
- [ ] Aplicar a migration `0900` após o deploy.
- [ ] Preencher pelo painel: expedientes, endereço, WhatsApp, PIX, logo, fotos e textos.

O passo a passo técnico está em [HOSTINGER.md, seção 7](HOSTINGER.md#7-painel-administrativo-cms-e-storage).

---

<div align="center">
<sub>Feito para a Barbearia dos Mano · Next.js + Supabase</sub>
</div>
