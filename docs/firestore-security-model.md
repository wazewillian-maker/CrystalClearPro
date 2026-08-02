# Modelo de segurança do Cloud Firestore

Este documento registra o modelo encontrado no Next Pool e as decisões da primeira versão de `firestore.rules`. As regras são deliberadamente restritivas e ainda não foram publicadas.

## Identidade e isolamento

- O usuário autenticado é representado por `usuarios/{request.auth.uid}`. O código cria e busca esse documento usando o UID.
- `empresaId` é o identificador de tenant em todos os documentos privados, exceto documentos antigos de `empresas`, cujo tipo não declara o campo. O fluxo de primeiro acesso atual já grava `empresaId` em `empresas`.
- Perfis reais: `dono`, `socio`, `funcionario` e `cliente`.
- Usuário ativo: `status == "ativo"`; o campo legado/opcional `ativo` também é considerado. Um `ativo: false` ou `status != "ativo"` bloqueia acesso.
- `funcionarioId` no usuário aponta para `funcionarios/{id}` e é usado nas atribuições de piscinas, visitas e atendimentos. Ele não é o UID.
- `clienteId` no usuário cliente aponta para `clientes/{id}`.
- Não foram encontradas subcoleções Firestore.

Documentos antigos sem `empresaId` não recebem exceção. Eles ficam inacessíveis pelas regras multiempresa até uma migração administrativa validada. Aceitar ausência de `empresaId` permitiria vazamento entre empresas.

## Coleções encontradas

| Coleção | Campos de vínculo/identidade | Operações encontradas | Decisão de acesso |
| --- | --- | --- | --- |
| `usuarios` | ID = UID, `empresaId`, `perfil`, `status`, `ativo`, `funcionarioId`, `clienteId` | get, list por empresa, set, update | próprio perfil; dono/sócio listam e atualizam campos não privilegiados da própria empresa; create/delete negados |
| `empresas` | ID da empresa; fluxo novo também grava `empresaId` | get, add, update | membro ativo lê a própria; somente dono atualiza; create/delete negados |
| `configuracoesEmpresa` | ID = empresaId, `empresaId` | get/set no primeiro acesso | membros leem; dono/sócio atualizam; create/delete negados |
| `clientes` | `empresaId`, `usuarioId`, status | get, list por empresa, add, update | dono/sócio administram; cliente lê o próprio; funcionário não lê o documento comercial |
| `piscinas` | `empresaId`, `clienteId`, `funcionarioId`, status/ativo | get, listas por empresa/cliente, add, update, delete | dono/sócio administram; funcionário lê atribuídas; cliente lê as próprias; delete só dono |
| `visitas` | `empresaId`, `clienteId`, `piscinaId`, `funcionarioId` | listas, add/set, update, delete | dono/sócio administram; funcionário lê/atualiza visita atribuída com campos limitados; cliente lê próprias; delete só dono |
| `atendimentos` | `empresaId`, `clienteId`, `piscinaId`, `visitaId`, `funcionarioId` | listas e add | dono/sócio leem/criam; funcionário cria somente para visita atribuída; cliente lê próprios; update/delete negados |
| `produtosSolicitados` | `empresaId`, `clienteId`, `piscinaId`, `atendimentoId`, `visitaId` | listas, add, update | dono/sócio administram; funcionário cria pendente e lê se ligado a atendimento próprio; delete só dono |
| `financeiro` | `empresaId`, `clienteId`, `piscinaId` | listas, add, update | exclusivamente dono/sócio da empresa; delete só dono |
| `funcionarios` | `empresaId`, `usuarioId`, função/status | get, listas, add/set/update | dono/sócio leem e atualizam; funcionário lê o próprio; create/delete negados |
| `notificacoes` | `empresaId`, `usuarioId`, `clienteId` | lista por usuário, add, update `lida` | gestor administra; destinatário lê e só marca `lida` |
| `logs` | `empresaId`, `usuarioId` | lista por empresa, add | gestor lê; membro cria apenas em seu UID; imutável |
| `dashboardCache` | ID = `empresaId_data`, `empresaId` | get/set | somente dono/sócio; funcionário é bloqueado porque o resumo contém financeiro |
| `diagnostics` | não há modelo | consulta limitada de diagnóstico | negada |

Não existem coleções persistidas de estoque ou fotos no Firestore. Estoque é atualmente um modelo local; metadados de fotos ficam no cache local/Supabase.

## Matriz de acesso

| Recurso | Dono | Sócio | Funcionário | Cliente |
| --- | --- | --- | --- | --- |
| próprio perfil | leitura | leitura | leitura | leitura |
| usuários da empresa | ler/editar campos operacionais | ler/editar campos operacionais | não | não |
| empresa | ler/editar | ler | não diretamente | não diretamente |
| configurações | ler/editar | ler/editar | ler | ler |
| clientes | administrar | administrar | não | somente próprio |
| piscinas | administrar/excluir | administrar | somente atribuídas, leitura | somente próprias, leitura |
| visitas | administrar/excluir | administrar | atribuídas; update operacional | próprias, leitura |
| atendimentos | ler/criar | ler/criar | próprios; criar para visita atribuída | próprios, leitura |
| produtos solicitados | administrar/excluir | administrar | criar pendente e ler próprios | não |
| financeiro | administrar/excluir | administrar | não | não |
| funcionários | administrar | administrar | próprio, leitura | não |
| logs | ler/criar | ler/criar | criar próprio | criar próprio |
| dashboard cache | ler/gravar | ler/gravar | não | não |

## Campos protegidos

- `empresaId` é imutável em updates.
- `clienteId` e `piscinaId` são imutáveis em visitas e atendimentos.
- O funcionário não pode escolher outro `funcionarioId` ao criar atendimento ou concluir visita.
- Perfil, empresa, vínculos operacionais e IDs não podem ser modificados pelo próprio usuário.
- Atualização administrativa de usuário limita-se a `ativo`, `status`, `nome`, `telefone`, `cargo` e `atualizadoEm`; troca de perfil não é permitida nesta fase.
- Sócio não pode alterar o documento de um dono.
- Atendimento concluído é imutável.
- Logs são imutáveis.

## Consultas encontradas

| Arquivo | Coleção e consulta | Situação com as regras | Índice composto |
| --- | --- | --- | --- |
| `clientes-repository.ts` | `clientes where empresaId ==` | compatível para gestor; negada para funcionário | não claramente necessário |
| `piscinas-repository.ts` | `piscinas where empresaId ==` | gestor; incompatível para funcionário/cliente porque falta filtro de atribuição/cliente | não claramente necessário |
| `piscinas-repository.ts` | `piscinas where clienteId ==` | incompatível: falta `empresaId`; cliente também precisa restringir ao próprio ID | não claramente necessário |
| `visitas-repository.ts` | empresa; empresa+funcionário; empresa+data; empresa+funcionário+data; empresa+piscina | compatível conforme perfil e filtros | igualdade pode usar index merging; validar no emulador/produção |
| `atendimentos-repository.ts` | empresa; empresa+piscina; somente piscina | consulta somente por piscina é incompatível e deve sempre receber `empresaId` | não claramente necessário |
| `financeiro-repository.ts` | empresa+mês; somente cliente | segunda consulta incompatível por faltar `empresaId` | não claramente necessário |
| `funcionarios-repository.ts` | empresa; somente `usuarioId` | segunda consulta incompatível por faltar `empresaId`; é usada por administração | não claramente necessário |
| `produtos-repository.ts` | empresa; somente cliente | segunda consulta incompatível por faltar `empresaId` | não claramente necessário |
| `notificacoes-repository.ts` | somente `usuarioId` | destinatário pode consultar o próprio UID; gestores precisam também filtrar empresa | não claramente necessário |
| `logs-repository.ts` | empresa | compatível para gestor | não |
| `dashboard-cache-repository.ts` | get por ID determinístico | compatível para gestor | não |
| `usuarios-repository.ts` | empresa | compatível para gestor | não |
| `first-access-service.ts` | `usuarios where perfil == dono limit 1`, sem autenticação | propositalmente negada | não |

`firestore.indexes.json` começa vazio porque nenhuma consulta usa desigualdade ou ordenação composta e o Firestore pode combinar índices de igualdade. Índices devem ser acrescentados somente após erro reproduzível ou planejamento de consulta confirmado.

## Incompatibilidades funcionais conhecidas

1. O funcionário carrega todos os clientes e todas as piscinas da empresa em `App.tsx` e filtra depois. Regras não são filtros; a consulta inteira será negada. O aplicativo deverá consultar apenas piscinas atribuídas e usar um documento operacional sem telefone/valor para o cliente.
2. O funcionário carrega atendimentos por empresa e filtra localmente. Deve consultar por `empresaId + funcionarioId`.
3. O cliente carrega atendimentos por empresa. Deve consultar por `empresaId + clienteId`.
4. Security Rules não ocultam campos individuais. Como telefone, endereço e dados operacionais estão no mesmo documento `clientes`, não é possível permitir leitura ao funcionário e esconder apenas telefone. Recomenda-se separar `clientesOperacionais/{id}` de `clientesComerciais/{id}`.
5. `valorMensal` fica em `piscinas`. Permitir ao funcionário ler a piscina atribuída também expõe esse valor. É necessária separação de documento para ocultação real.
6. O fluxo administrativo cria um Auth user via REST e depois tenta criar `usuarios`/`funcionarios`. As regras negam essas criações porque não conseguem provar com segurança quem iniciou `accounts:signUp`.

## Primeiro acesso

O fluxo atual cria Auth, `empresas`, `configuracoesEmpresa` e `usuarios/{uid}` diretamente no cliente. Não existe uma condição segura em Rules que diferencie o primeiro dono legítimo de um atacante. Consultar publicamente se existe dono também vaza estado global e não resolve concorrência.

Por isso, as regras negam:

- descoberta pública de dono;
- criação de empresa;
- criação de configuração;
- criação de usuário.

O primeiro acesso deve migrar para backend privilegiado, callable function ou provisionamento administrativo transacional. Não foi criada exceção pública temporária.

## Riscos e decisões pendentes

- Definir se sócio deve acessar financeiro. O código de permissões da interface não concede, mas o requisito desta política concede a dono e sócio.
- Definir se sócio pode atualizar dados da empresa; esta primeira versão reserva isso ao dono.
- Criar documentos operacionais sem campos comerciais para funcionários.
- Adicionar `criadoPorUid`/`autorUid` em atendimentos e solicitações. Hoje a autoria é inferida por `funcionarioId` e pelo documento autenticado.
- Migrar documentos legados sem `empresaId` por processo administrativo auditado.
- Corrigir consultas listadas como incompatíveis antes de publicar as regras.
- Validar índices com volume representativo; não há `orderBy` no repositório atual.
