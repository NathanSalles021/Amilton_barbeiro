# Auditoria técnica — dezembro de 2026

Branch `hostinger-seguranca-layout`, ambiente de testes. Os resultados abaixo vêm de testes executados de fato. Quando algo não pôde ser testado, isso está dito no texto.

## Resumo

| Área | Estado |
|---|---|
| Supabase (esquema, RLS, Storage) | Sólido. As regras de negócio ficam no banco: 111 verificações automáticas passam com todas as migrations. |
| Dashboard / CMS | Funciona com o banco real. Roteiro de 20 passos aprovado no Supabase real (dados de teste removidos depois) e no modo demonstração. |
| Agendamento | Funciona do pedido à aprovação ou recusa, no computador e no celular. Uma condição de corrida foi corrigida. |
| Responsividade | 280 verificações (28 páginas × 10 telas), nenhum problema grave. |
| Segurança | Sem segredo exposto, ações administrativas verificadas no servidor e painel bloqueado em produção. Uma falha de XSS foi corrigida. |
| Desempenho | Imagens agora responsivas. Migration de índices preparada, aguardando autorização. |

## Problemas encontrados

### Crítico
Nenhum encontrado.

### Alto
| # | Problema | Arquivo | Causa | Impacto | Situação |
|---|---|---|---|---|---|
| A1 | XSS armazenado no JSON-LD da página inicial | `src/app/page.tsx` | `JSON.stringify` dentro de `<script>` sem escapar `<` | Um texto salvo no painel com `</script>` executaria código para todos os visitantes | **Corrigido**: `<` agora é escapado como `<` |
| A2 | Horários do dia errado no agendamento | `src/app/agendar/wizard.tsx` | Respostas de consultas antigas chegavam depois das novas ao trocar de dia rápido | O cliente podia escolher um horário de outro dia | **Corrigido**: respostas antigas são descartadas |
| A3 | API pública ainda aceita pedidos diretos | migration `0900` | Migration feita para ser aplicada só depois do deploy | Dá para pular o limite de tentativas e o captcha chamando o Supabase direto | **Pendente, por decisão de deploy**: aplicar a 0900 após publicar |

### Médio
| # | Problema | Arquivo | Situação |
|---|---|---|---|
| M1 | Testes do banco exigiam PostgreSQL 16 instalado e não cobriam as migrations 0800–1000 | `supabase/tests/run_tests.sh` | **Corrigido**: `npm run test:regras` (PGlite, 111 verificações, todas as migrations). O script antigo continua para os testes de concorrência real. |
| M2 | Site público sem tela de erro nem de carregamento | `src/app` | **Corrigido**: `error.tsx` em português e telas de carregamento em `/agendar` e `/agendamento/[token]` |
| M3 | Fotos baixadas em tamanho cheio no celular (pesa no LCP) | `src/app/page.tsx`, `gallery.tsx` | **Corrigido**: componente `Photo` (`next/image`) com tamanhos por tela em AVIF/WebP. Topo com prioridade de carregamento. |
| M4 | 18 chaves estrangeiras sem índice; 2 políticas RLS reavaliando `auth.uid()` a cada linha | banco | **Migration pronta** (`20261221001100_performance_indexes`), testada localmente, **não aplicada** no remoto |
| M5 | Proteção contra senhas vazadas desligada no Supabase Auth | painel do Supabase | Pendente: ativar em *Authentication › Settings* quando o login definitivo existir |
| M6 | `src/lib/database.types.ts` desatualizado e sem uso | `src/lib` | Pendente: regenerar ao adotar o cliente tipado (`createClient<Database>`) |
| M7 | Limite de tentativas guardado na memória do processo | `src/lib/security/rate-limit.ts` | Conhecido e documentado: funciona com uma instância (padrão da Hostinger) |

### Baixo
| # | Problema | Situação |
|---|---|---|
| B1 | Faixa "modo demonstração" cobria textos e o botão de envio no celular | **Corrigido**: faixa no topo, dentro do fluxo da página |
| B2 | Confirmações com botão genérico "Confirmar" | **Corrigido**: botão diz a ação (Recusar, Cancelar agendamento, Marcar falta, Remover) |
| B3 | Calendário mensal: dias com 39 × 56 px numa tela de 320 px | Aceito: sete colunas de 44 px não cabem em 320 px; o alvo é maior que o mínimo WCAG 2.5.8 (24 px) |
| B4 | 65 avisos de "políticas permissivas múltiplas" | Pendente: ganho de desempenho marginal no volume de uma barbearia |
| B5 | Convite de equipe pode deixar um usuário no Auth sem perfil se a gravação do perfil falhar | Pendente: raro; o usuário fica sem acesso ao painel |
| B6 | Funções `SECURITY DEFINER` chamáveis por visitantes | Intencional: horários livres e ações pelo link secreto do pedido |

## Verificado e mantido como está

- Chave secreta usada só no servidor; nenhum componente de cliente importa o cliente administrativo.
- Todas as ações administrativas chamam `assertStaff` com a permissão certa, e o banco repete a verificação (RLS e `require_perm`).
- Uploads: tipo conferido pelo conteúdo, limite de tamanho, nome gerado pelo servidor, comprovantes em bucket privado.
- Redirecionamentos (`/auth/callback`, `/admin/acesso-dev`) só aceitam caminhos internos.
- `/api/cron` protegido por segredo com comparação em tempo constante.
- Rota de arquivos da demonstração: só existe no modo demonstração e confere o caminho e a assinatura dos comprovantes.
- Mapa: só aceita link de incorporação `https://www.google.com/maps/embed…`.

## Testes executados

| Teste | Resultado |
|---|---|
| `tsc --noEmit`, `eslint src scripts` | Sem erros |
| `npm run test:regras` (banco, PGlite) | 111 ok, 0 falhas |
| CMS ponta a ponta, desenvolvimento (demonstração) | 20 passos ok |
| CMS ponta a ponta, **Supabase real** (dados de teste removidos depois) | 20 passos ok |
| Agendamento ponta a ponta (pedido → retenção → aprovação → recusa → link do cliente → agenda → filtro) | ok no computador e no celular, em desenvolvimento e em produção |
| Auditoria responsiva (`npm run audit:responsivo`) | 280 verificações, 0 problemas graves |
| Bloqueio do painel em produção | `/admin` bloqueado, `/admin/acesso-dev` 404, mesmo com `ADMIN_DEV_ACCESS=1`, cookie ou cabeçalho forjados |
| Build de produção (com e sem demonstração) | ok |

**Não testado:**
- **Concorrência real** (duas conexões ao mesmo tempo, `run_tests.sh`): esta máquina não tem PostgreSQL 16. A garantia final (restrição `EXCLUDE`) foi testada diretamente.
- **Envio real de WhatsApp:** não há credenciais da Meta configuradas.
- **Captcha Turnstile:** não há chaves configuradas.
- **Playwright:** não está instalado. Os testes de navegador usam o Chrome pelo DevTools Protocol, o mesmo mecanismo.

## Próxima etapa recomendada

1. Autorizar a migration `20261221001100_performance_indexes` (só índices e políticas equivalentes).
2. Publicar na Hostinger, testar um agendamento real e aplicar a `0900`.
3. Implementar o login definitivo do proprietário (fase 2, já preparada no banco).
4. Adotar o cliente tipado do Supabase (`Database`) para pegar erros de coluna na compilação.
5. Cadastrar os dados reais pelo painel: expedientes, endereço, WhatsApp, PIX, fotos e textos.
