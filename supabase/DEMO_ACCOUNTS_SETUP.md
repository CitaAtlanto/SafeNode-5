# Setup Demo Accounts pentru Live Demo

## Scop
Conturile demo trebuie să funcționeze prin Supabase pentru a permite transmiterea informațiilor între telefoane prin Bluetooth Mesh.

## Pași pentru Setup

### Pas 1: Creează conturile demo în Supabase Auth

1. Deschide **Supabase Dashboard** → **Authentication** → **Users**
2. Click pe **"Add user"** sau **"Invite user"**
3. Creează următoarele 3 conturi:

#### Demo Citizen
- **Email**: `demo-citizen@swarmnode.local`
- **Password**: `demo123456`
- **Auto Confirm**: ✅ (bifează pentru a nu necesita verificare email)

#### Demo Authority
- **Email**: `demo-authority@swarmnode.local`
- **Password**: `demo123456`
- **Auto Confirm**: ✅

#### Demo Admin
- **Email**: `demo-admin@swarmnode.local`
- **Password**: `demo123456`
- **Auto Confirm**: ✅

### Pas 2: Rulează scriptul SQL

1. Mergi la **SQL Editor** în Supabase
2. Rulează conținutul din `supabase/create_demo_accounts.sql`

Acest script va:
- Actualiza profilele utilizatorilor cu rolurile corecte
- Asigură că conturile demo au permisiunile necesare

### Pas 3: Verificare

După ce rulezi scriptul, verifică că conturile au fost create corect:

```sql
SELECT 
    p.id,
    p.email,
    p.full_name,
    p.role,
    u.email_confirmed_at IS NOT NULL as email_verified
FROM public.profiles p
JOIN auth.users u ON u.id = p.id
WHERE p.email IN (
    'demo-citizen@swarmnode.local',
    'demo-authority@swarmnode.local',
    'demo-admin@swarmnode.local'
)
ORDER BY p.role;
```

Ar trebui să vezi toate cele 3 conturi cu rolurile corecte.

## Cum funcționează acum

1. Când utilizatorul apasă pe butonul "Demo Login" în aplicație:
   - Aplicația se va autentifica automat în Supabase cu contul demo corespunzător
   - Utilizatorul va avea o sesiune Supabase validă
   - Va putea crea markeri și alerte care se salvează în Supabase
   - Informațiile vor putea fi transmise prin Bluetooth Mesh între telefoane

2. Conturile demo au aceleași permisiuni ca conturile normale:
   - **Citizen**: Poate crea `user_report` markeri
   - **Authority**: Poate crea orice tip de marker și alertă
   - **Admin**: Poate crea, actualiza și șterge markeri/alerts

## Credențiale Demo

| Rol | Email | Password |
|-----|-------|----------|
| Citizen | `demo-citizen@swarmnode.local` | `demo123456` |
| Authority | `demo-authority@swarmnode.local` | `demo123456` |
| Admin | `demo-admin@swarmnode.local` | `demo123456` |

## Notă importantă

- Conturile demo funcționează exact ca conturile normale
- Toate datele create de conturile demo sunt salvate în Supabase
- Markerii și alertele pot fi transmise prin Bluetooth Mesh
- Perfect pentru live demos cu multiple telefoane!

