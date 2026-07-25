# Sincronização offline-first de fotos

## Configuração

1. Crie um projeto Supabase no plano disponível para o ambiente.
2. Em Authentication > Third-Party Auth, adicione Firebase e informe `crystal-clear-pro-96118`.
3. Garanta nos tokens Firebase os custom claims `role: "authenticated"` e `empresaId`.
4. Execute a migration em `supabase/migrations/202607240001_photo_offline_sync.sql`.
5. Configure as variáveis públicas descritas no `.env.example`.

```env
EXPO_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=SUA-CHAVE-ANON
EXPO_PUBLIC_SUPABASE_PHOTO_BUCKET=pool-photos
```

O bucket `pool-photos` é privado. Nunca coloque `service_role` ou outras chaves secretas no aplicativo.

## Funcionamento

- Web: Blob e fila ficam no IndexedDB.
- Android: arquivo fica em `Paths.document`; metadados e fila ficam no AsyncStorage.
- Ao salvar, o registro começa como `pending`.
- O worker roda ao abrir o app, ao reconectar e a cada 60 segundos.
- `uploading` deixado por encerramento inesperado é retomado na próxima execução.
- O caminho remoto inclui empresa, piscina, tipo e ID, evitando colisões.
- A cópia local é preservada após sincronização para uso offline.

## Teste offline

1. Abra o app conectado e autentique.
2. Desative a rede.
3. Salve uma foto e confirme “Salva no dispositivo · Aguardando internet”.
4. Feche e reabra o app; a foto e a pendência devem permanecer.
5. Reative a rede e aguarde o status “Sincronizada”.

## Teste entre dispositivos

1. Sincronize uma foto no Web.
2. Entre no Android com usuário autorizado da mesma `empresaId`.
3. Abra os detalhes da mesma piscina; o aplicativo consulta `photo_records` com o JWT Firebase e gera uma URL assinada para o arquivo privado.
4. Confirme que a foto remota aparece sem depender do cache do primeiro dispositivo.
