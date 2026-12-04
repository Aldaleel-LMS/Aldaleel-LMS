# Promoting the first administrator

Every new account is created as a **student**. Only an administrator can grant
roles through the app, so the very first administrator is promoted once by hand.

1. Create your account normally at `/ar/auth/register` and confirm the email.
2. Open the Supabase dashboard → **SQL Editor** for project `dztwkupcvjkvaqauvrsx`.
3. Run, replacing the email with yours:

```sql
insert into public.user_roles (user_id, role_code)
select id, 'admin' from auth.users where email = 'you@example.com'
on conflict do nothing;
```

4. Sign out and back in. You will land on `/ar/admin`.

The grant is written to `public.audit_logs` (actor is empty because it ran as
the database owner). From then on, admins grant roles in the app, and the
database refuses to remove or deactivate the last active administrator.
