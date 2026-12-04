# Security Specification — ClickCannabis Central de Treinamentos

## 1. Data Invariants
1. **Unauthenticated Denial**: Nenhum documento em `/admins`, `/portalSettings` ou `/collaboratorRecords` pode ser lido ou gravado sem `request.auth != null` e `request.auth.token.email_verified == true`.
2. **Identity Integrity**:
   - Todo documento `admins/{adminUid}` exige `uid == adminUid` e e-mail verificado pertencente à liderança autorizada (`ADMIN_DIRECTORY`) ou já validado por outro administrador.
   - Todo documento `collaboratorRecords/{personId}` só pode ser criado com `createdByUid == request.auth.uid`, e colaboradoras não-admin só podem criar/atualizar seu próprio registro (`ownerUid == request.auth.uid` e `ownerEmail == request.auth.token.email`), nunca o de outra pessoa.
3. **PII & Performance Isolation**: `collaboratorRecords` contém `ownerEmail`, notas de prova, avaliações de simulação e conversas; portanto, `get` e `list` são restritos estritamente à própria colaboradora (`ownerUid` ou `ownerEmail` verificado) ou administradores (`isBootstrappedAdmin()` / `isAdmin()`).
4. **Immutable & Server-Timestamped Fields**: `personId`, `createdByUid`, `createdAt`, `settingId` e `uid` são imutáveis após a criação; `createdAt == request.time` na criação e `updatedAt == request.time` na criação/atualização.
5. **No Ghost Fields & Bounded Payloads**: Todos os documentos validam `keys().hasAll(...)` + `keys().hasOnly(...)` e todas as atualizações restringem `affectedKeys().hasOnly(...)`, além de limites de tamanho em strings, IDs (`^[a-zA-Z0-9_\-]+$`) e arrays.

## 2. "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on `collaboratorRecords`**: `getDoc(doc(db, 'collaboratorRecords', 'rayssa_silva_dimar'))` sem login → negado.
2. **Unverified email spoofing admin**: Token com `email: 'smary@clickcannabis.com'` e `email_verified: false` tentando ler/gravar `portalSettings/main` → negado.
3. **Cross-collaborator PII/grade read**: Usuária verificada A tentando `getDoc` ou `list` em `collaboratorRecords/greicy_kelly_oliveira_quintela` (pertencente a B) → negado.
4. **Self-promotion to Admin**: Colaboradora comum tentando `setDoc(doc(db, 'admins', myUid), { uid: myUid, email: myEmail, label: 'Fake ADM', ... })` → negado.
5. **Ghost field ("Shadow Update")**: Colaboradora atualizando seu próprio registro com campo extra `{ isAdminOverride: true }` → bloqueado por `keys().hasOnly(...)` e `affectedKeys().hasOnly(...)`.
6. **Non-admin modifying global settings**: Colaboradora comum tentando atualizar `portalSettings/main` (`opsAccessOverrides`, `cfg`, etc.) → negado.
7. **Collaborator altering admin-only subsector/mentor**: Colaboradora atualizando `subsector` ou `mentorName` no seu `collaboratorRecords` → bloqueado por `affectedKeys().hasOnly(...)`.
8. **Spoofing `ownerUid` on create**: Usuário A tentando criar `collaboratorRecords/vitima` com `ownerUid: 'uid-da-vitima'` → negado.
9. **Reassigning `ownerUid` after claim**: Usuário tentando alterar `ownerUid` ou `createdByUid` em `update` já existente → negado por checagem de imutabilidade.
10. **Forged client timestamp**: Payload com `updatedAt` ou `createdAt` diferente de `request.time` → negado.
11. **ID poisoning (path traversal / oversized ID)**: Tentativa de gravação em `collaboratorRecords/../../../etc` ou ID com >128 chars → negado por `isValidId()`.
12. **Array flooding (Denial of Wallet)**: Tentativa de gravar `simRespondedCases` com >80 itens ou `mentorshipChats` com >300 itens → negado por checagem `.size() <= MAX`.
