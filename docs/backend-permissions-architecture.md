# Arquitetura de dados e permissões — Next Pool

## Fontes de verdade

- `usuarios`, `empresas` e `configuracoesEmpresa`: identidade e tenant; criados somente por Cloud Functions com Admin SDK.
- `clientes` e `piscinas`: dados de gestão/comerciais. `piscinas.valorMensal`, `diaVencimento` e qualquer financeiro permanecem exclusivamente aqui.
- `piscinasOperacionais/{piscinaId}`: projeção segura, gerada pelo trigger `syncOperationalPool`. Não contém valor mensal, vencimento, pagamento, faturamento, CNPJ ou PIX.

O funcionário consulta apenas `piscinasOperacionais` com `empresaId + funcionarioId`; o cliente usa `empresaId + clienteId`. A projeção inclui cliente, endereço, litragem, observações, foto, recorrência e vínculo do funcionário necessários ao atendimento.

## Papéis

- Dono: gestão completa e operações exclusivas de proprietário (empresa/configuração e exclusões críticas).
- Sócio: gestor da própria empresa, incluindo financeiro e equipe; não altera configuração empresarial exclusiva do dono.
- Funcionário: leitura apenas de projeções, visitas e atendimentos atribuídos ao seu `funcionarioId`; sem coleções comerciais ou financeiras.
- Cliente: somente o próprio documento e suas projeções, visitas e atendimentos.

## Provisionamento

`createCompanyOwner` e `createTeamMember` são callable functions com App Check obrigatório. Elas derivam `empresaId` do perfil do chamador (e nunca do payload), criam Firebase Auth com Admin SDK, gravam documentos em batch e definem custom claims. Regras Firestore continuam negando criação de tenants e perfis pelo cliente.

## Migração segura

Documentos comerciais existentes não são alterados. Após o deploy, edições futuras de piscina geram sua projeção automaticamente. Antes de liberar o perfil funcionário, execute uma migração administrativa para emitir uma escrita inócua em cada `piscinas/{id}` existente, ou implemente/rode um job Admin SDK que preencha `piscinasOperacionais`. Só então habilite atribuições de campo para a empresa.
