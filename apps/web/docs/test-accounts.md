# Test Accounts

> These accounts are seeded by `packages/database/prisma/seed.ts`.
> Run `pnpm db:seed` (or `pnpm --filter @nhscp/database db:seed`) to populate them.
>
> **Important**: `UserProfile` rows are seeded by the script, but matching
> Supabase `auth.users` rows must be created separately for login to work.
> Use the Supabase dashboard (Authentication > Users > Add user) or the CLI:
> ```
> supabase auth admin create-user --email <email> --password <password>
> ```
> The Supabase user's UUID must match the `id` value noted below.

---

## RT75-2025 Programme

The RT75-2025 reference data (suppliers, products, facilities, contract lines)
is fully seeded. No dedicated test user is seeded for RT75-2025 yet — use a
SUPER_ADMIN account (created manually in Supabase) to access it.

| Email | Password | Role | Access |
|-------|----------|------|--------|
| *(create manually)* | *(your choice)* | SUPER_ADMIN | All programmes |

---

## NACOSA ARV Programme

| Email | Password | Role | Access |
|-------|----------|------|--------|
| nacosa.pm@test.nhscp.co.za | NhscpTest2025! | PROVINCIAL_MANAGER | NACOSA ARV only |

Supabase auth user UUID (must match): `a1b2c3d4-e5f6-7890-abcd-ef0000000001`

---

## Multi-tenancy Isolation Test

This is the core test that validates programme-level data isolation.

1. **Log in as `nacosa.pm@test.nhscp.co.za`**
   - The programme picker (`/select-programme`) should show **only** "NACOSA ARV Programme"
   - RT75-2025 must not appear in the list

2. **Select NACOSA ARV** and proceed to the dashboard
   - All data on the dashboard, orders, deliveries, and stock pages must be
     scoped to NACOSA ARV
   - Any RT75-2025 records must be invisible

3. **Log out and log in as a SUPER_ADMIN**
   - The programme picker should show **both** RT75-2025 and NACOSA ARV
   - Switching between them should update all scoped data

4. **Negative test**: attempt to access `/api/programmes/<rt75-id>/...` while
   authenticated as the NACOSA PM — the API must return `403 Forbidden`

---

## Adding More Test Users

Follow this pattern in `packages/database/prisma/seed.ts`:

```ts
// 1. Define a fixed UUID for the user
const MY_USER_ID = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'

// 2. Upsert the UserProfile
await prisma.userProfile.upsert({
  where:  { id: MY_USER_ID },
  update: { email: '...', name: '...', role: UserRole.DISTRICT_OFFICER, active: true },
  create: { id: MY_USER_ID, email: '...', name: '...', role: UserRole.DISTRICT_OFFICER, active: true },
})

// 3. Upsert UserProgrammeAccess for each programme this user can access
await prisma.userProgrammeAccess.upsert({
  where:  { userId_programmeId: { userId: MY_USER_ID, programmeId: '<id>' } },
  update: { role: UserRole.DISTRICT_OFFICER },
  create: { userId: MY_USER_ID, programmeId: '<id>', role: UserRole.DISTRICT_OFFICER },
})
```

Then create the matching Supabase auth user with the same UUID and add the
credentials to this file.
