# Actualizare Schema Alerts - Adăugare broadcast_to_mesh

## Problema
Tabelul `alerts` nu avea coloana `broadcastToMesh` care este folosită în aplicație pentru a determina dacă o alertă trebuie trimisă prin Bluetooth mesh network.

## Soluție

### Pas 1: Rulează scriptul SQL în Supabase

Mergi la **Supabase Dashboard → SQL Editor** și rulează:

```sql
-- Adaugă coloana broadcast_to_mesh în tabelul alerts
ALTER TABLE public.alerts 
ADD COLUMN IF NOT EXISTS broadcast_to_mesh BOOLEAN DEFAULT false;

-- Actualizează alertele existente
UPDATE public.alerts 
SET broadcast_to_mesh = false 
WHERE broadcast_to_mesh IS NULL;
```

SAU rulează direct fișierul: `supabase/add_broadcast_to_mesh.sql`

### Pas 2: Verificare

După ce rulezi scriptul, verifică că coloana a fost adăugată:

```sql
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'alerts' AND column_name = 'broadcast_to_mesh';
```

Ar trebui să vezi:
- `column_name`: `broadcast_to_mesh`
- `data_type`: `boolean`
- `column_default`: `false`

## Ce face această coloană?

- **`broadcast_to_mesh = true`**: Alertă va fi trimisă prin Bluetooth mesh network pentru propagare offline
- **`broadcast_to_mesh = false`**: Alertă va fi trimisă doar prin internet (Supabase)

## Beneficii

1. ✅ Alertele pot fi configurate să se transmită offline prin mesh
2. ✅ Funcționează perfect pentru scenarii de dezastru când internetul este down
3. ✅ Schema este completă și aliniată cu aplicația
4. ✅ Nu mai apare eroarea "Could not find the 'broadcastToMesh' column"

## Notă

După ce rulezi scriptul, aplicația va funcționa perfect - alertele vor putea fi create cu opțiunea de broadcast mesh activată!

