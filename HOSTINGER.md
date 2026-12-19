# Publicação na Hostinger

O sistema é um app **Next.js com servidor Node.js** (agendamento, painel, login, rotas de API). Por isso ele **não roda** nos planos que só servem arquivos estáticos/PHP (Single e Premium Web Hosting). Use um destes:

| Plano | Como roda | Quando escolher |
|---|---|---|
| **Business Web Hosting** ou **Cloud** (recurso *Node.js Web Apps*) | A Hostinger instala, compila e mantém o app no ar. | Caminho mais simples. Recomendado. |
| **VPS** | Você administra o servidor (Node + PM2 + Nginx). | Mais controle e memória. |

O banco, o login e os arquivos continuam no **Supabase** (seção 4.1 do README). A Hostinger hospeda só o site.

---

## 1. Antes de publicar (vale para os dois planos)

1. **Supabase pronto:** migrations aplicadas e usuário proprietário criado (README, 4.1 e 4.2).
   A migration `20261219000900_lock_public_booking_rpc.sql` só deve ser aplicada **depois** do deploy desta versão (seção 6).
2. **Supabase › Authentication › URL Configuration:**
   - *Site URL*: `https://seudominio.com.br`
   - *Redirect URLs*: `https://seudominio.com.br/auth/callback` (e, se usar, a versão com `www`).
3. **Gere o `CRON_SECRET`** (texto aleatório longo, só letras e números). Por exemplo, no terminal:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
4. **Variáveis de ambiente** (lista completa em `.env.example`):

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` | chave `sb_secret_...` (**secreta**). Obrigatória: o agendamento e os cupons passam pelo servidor |
| `NEXT_PUBLIC_SITE_URL` | `https://seudominio.com.br` (sem barra no final) |
| `CRON_SECRET` | o valor gerado no passo 3 |
| `INTERNAL_CRON_MINUTES` | `10` (rotina automática a cada 10 min; ver seção 4) |
| `DEMO_MODE` | `0` |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` | captcha invisível (opcional, recomendado; seção 6) |
| `FORCE_HTTPS` | `1` (redireciona http → https) |
| `WHATSAPP_*` | opcional (README, seção 5) |

> **Importante:** as variáveis `NEXT_PUBLIC_*` são gravadas no código durante a compilação (build). Cadastre todas **antes** do primeiro deploy. Se alterar alguma depois, faça um novo deploy.

> Em produção o modo demonstração **não liga sozinho**. Se faltar alguma variável do Supabase, o site exibe um aviso de configuração, sem abrir um painel com senhas de demonstração.

---

## 2. Business / Cloud: Node.js Web Apps (recomendado)

1. hPanel › **Websites › Adicionar site › Node.js Web App** (ou *Implantar app Node.js*).
2. Escolha a origem do código:
   - **GitHub (recomendado):** conecte a conta e selecione este repositório, branch `main`. Cada `git push` pode publicar de novo automaticamente.
   - **Upload de .zip:** rode `npm run pacote:hostinger` no computador. Isso gera `hostinger-deploy.zip` só com os arquivos do Git (sem `node_modules`, `.next`, `.env.local` nem `.demo-data`). Faça commit das alterações antes, porque o pacote é gerado a partir do último commit.
3. **Configurações de build** (a Hostinger detecta Next.js; confira):
   - Framework: **Next.js**
   - Versão do Node.js: **22.x** (ou 20.x)
   - Comando de instalação: `npm ci`  ·  Build: `npm run build`  ·  Início: `npm start`
   - Diretório raiz: `/` (raiz do repositório)
4. **Variáveis de ambiente:** cadastre todas da tabela da seção 1.
5. Clique em **Implantar**. O primeiro build leva alguns minutos.
6. Aponte o **domínio** para o app e ative o **SSL** (hPanel faz isso automaticamente para domínios da própria Hostinger).
7. Teste: abra o site, faça um agendamento de teste e entre em `/admin/login`.

A porta é definida pela Hostinger (variável `PORT`), e o `next start` já a usa. Não é preciso `.htaccess`.

---

## 3. VPS

Exemplo com Ubuntu 24.04. Troque `seudominio.com.br` pelo seu domínio.

```bash
# 1) Node.js 22, Git, Nginx, PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git nginx
sudo npm install -g pm2

# 2) Código
sudo mkdir -p /var/www && cd /var/www
sudo git clone https://github.com/NathanSalles021/Amilton_barbeiro.git barbearia
sudo chown -R $USER: barbearia && cd barbearia

# 3) Variáveis: copie o modelo e preencha (seção 1)
cp .env.example .env.production && nano .env.production

# 4) Instalar, compilar e iniciar
npm ci && npm run build
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup   # rode o comando que o pm2 startup mostrar
```

**Nginx** (`/etc/nginx/sites-available/barbearia`):
```nginx
server {
  server_name seudominio.com.br www.seudominio.com.br;
  client_max_body_size 20m;   # upload de comprovantes e fotos (igual ao limite do next.config.ts)
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;   # IP real do visitante (limite de tentativas)
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/barbearia /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt-get install -y certbot python3-certbot-nginx && sudo certbot --nginx -d seudominio.com.br -d www.seudominio.com.br
```

**Atualizar depois:** `cd /var/www/barbearia && git pull && npm ci && npm run build && pm2 reload barbearia-dos-mano`

---

## 4. Rotina automática (lembretes, expiração de pedidos, envio de WhatsApp)

A rota `/api/cron` precisa rodar periodicamente. Escolha **um** dos métodos:

- **A) Agendador interno (padrão):** `INTERNAL_CRON_MINUTES=10` e `CRON_SECRET` preenchidos. O próprio servidor executa a rotina a cada 10 minutos. Nada mais a configurar.
- **B) Cron Job do hPanel ou da VPS:** deixe `INTERNAL_CRON_MINUTES=0` e crie um cron a cada 10 minutos com:
  ```
  curl -fsS "https://seudominio.com.br/api/cron?key=SEU_CRON_SECRET" > /dev/null
  ```
  (no hPanel: *Avançado › Cron Jobs › Personalizado*). Também aceita o cabeçalho `Authorization: Bearer SEU_CRON_SECRET`.

Opcional e complementar: o `supabase/cron.sql` (pg_cron) faz a parte do banco (expiração e lembretes) dentro do Supabase. O envio pela API do WhatsApp continua dependendo da rota `/api/cron`.

Para testar manualmente: abra `https://seudominio.com.br/api/cron?key=SEU_CRON_SECRET`; a resposta deve trazer `"ok": true`.

---

## 5. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "Muitas tentativas" para todos os visitantes ao mesmo tempo | O IP real não está chegando (todos parecem o mesmo IP). Na VPS, confira `X-Forwarded-For`/`X-Real-IP` no Nginx. |
| Captcha não aparece / "não foi possível confirmar que você não é um robô" | Domínio não cadastrado no widget do Turnstile, ou chaves trocadas. Lembre de refazer o build após mudar `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. |
| Loop de redirecionamento | A hospedagem não envia `X-Forwarded-Proto: https`. Defina `FORCE_HTTPS=0` (o HTTPS da Hostinger continua valendo). |
| Agendamento retorna "chave secreta do Supabase" | `SUPABASE_SECRET_KEY` não cadastrada. |

### Outros

| Sintoma | Causa provável |
|---|---|
| Site mostra aviso de configuração do Supabase | Faltou `NEXT_PUBLIC_SUPABASE_URL`/`..._PUBLISHABLE_KEY` no build. Cadastre e faça novo deploy. |
| Link de convite/senha abre `localhost` | `NEXT_PUBLIC_SITE_URL` vazio ou errado, ou *Site URL* do Supabase não atualizado. |
| Após o login por e-mail, "redirect não permitido" | Falta `https://seudominio.com.br/auth/callback` nas *Redirect URLs* do Supabase. |
| Upload de comprovante falha | `SUPABASE_SECRET_KEY` ausente. Na VPS, confira também o `client_max_body_size` do Nginx. |
| `/api/cron` responde 401 | `CRON_SECRET` diferente do usado na chamada. |
| Build falha por memória | No plano compartilhado, tente de novo ou use a VPS. Na VPS, crie swap de 2 GB. |

---

## 6. Segurança

Já vem configurado no código:

- **Chaves:** a chave secreta do Supabase (`SUPABASE_SECRET_KEY`) só existe no servidor. Ela nunca tem prefixo `NEXT_PUBLIC_`, não vai para o navegador e não está no Git (`.env*` é ignorado). Cadastre-a só no painel da hospedagem.
- **RLS:** todas as tabelas têm RLS com políticas. As funções administrativas conferem a permissão de quem chama. Para revisar, use o verificador do Supabase: *Advisors › Security Advisor*. Os avisos "SECURITY DEFINER executável por anon/authenticated" que sobram são intencionais: horários livres, ações pelo link secreto do pedido e funções auxiliares das políticas.
- **Limite de tentativas** (por IP): login do painel (5 por e-mail a cada 15 min, 20 por IP), "esqueci a senha" e link da "Minha conta" (3 a cada 15 min), agendamento (5 por hora), cupom (10 a cada 10 min), horários (60/min) e comprovante (10 por hora). Os valores ficam em `src/lib/security/rate-limit.ts`. O contador fica na memória do processo, então use **uma instância** só (padrão da Hostinger e do `ecosystem.config.cjs`).
- **Pedido só pelo servidor:** depois da migration `0900`, a chave pública não consegue mais criar pedidos nem testar cupons direto na API do Supabase. Assim, o limite e o captcha não podem ser contornados.
- **Captcha invisível (Cloudflare Turnstile):** é opcional. Crie um widget em *dash.cloudflare.com › Turnstile* com o seu domínio e preencha `NEXT_PUBLIC_TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY`. Ele protege o agendamento, o login, "esqueci a senha" e a "Minha conta".
- **Cabeçalhos:** `Content-Security-Policy`, `Strict-Transport-Security` (HSTS, 2 anos), `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`, configurados em `next.config.ts`. Se adicionar um serviço externo (outro mapa, analytics, chat), libere o domínio na CSP.
- **HTTPS obrigatório:** visitas por `http://` são redirecionadas (308) para `https://`. Ative o SSL do domínio no hPanel antes de publicar.
- **Comprovantes:** só JPG, PNG, WEBP ou PDF, até 5 MB. O tipo é conferido pelo **conteúdo** do arquivo, não pela extensão. O nome é gerado pelo servidor e o arquivo vai para o bucket **privado** `receipts`, que a equipe abre por link temporário de 10 minutos.

**Ordem do deploy desta versão:**
1. Aplicar `supabase/migrations/20261219000800_security_hardening.sql` (compatível com a versão antiga).
2. Publicar o site com `SUPABASE_SECRET_KEY` cadastrada e testar um agendamento.
3. Aplicar `supabase/migrations/20261219000900_lock_public_booking_rpc.sql` (SQL Editor do Supabase).
