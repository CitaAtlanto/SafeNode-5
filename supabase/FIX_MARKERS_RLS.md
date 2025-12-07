# Fix RLS Policies pentru Markers

## Problema
Markerii nu puteau fi creați în Supabase deoarece RLS policies verificau rolul din `user_metadata` (care nu este setat corect), în loc să verifice rolul din tabelul `profiles`.

## Soluție

### Pas 1: Rulează scriptul SQL în Supabase

1. Deschide **Supabase Dashboard**
2. Mergi la **SQL Editor**
3. Rulează conținutul din `supabase/fix_markers_rls.sql`:

```sql
-- Drop old policies that check user_metadata.role
DROP POLICY IF EXISTS "Authorities can insert markers" ON public.markers;
DROP POLICY IF EXISTS "Authorities can update markers" ON public.markers;
DROP POLICY IF EXISTS "Authorities can delete markers" ON public.markers;

-- Create new policies that check role from profiles table
CREATE POLICY "Authorities can insert markers" ON public.markers
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

CREATE POLICY "Authorities can update markers" ON public.markers
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority', 'emergency_services')
        )
    );

CREATE POLICY "Authorities can delete markers" ON public.markers
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM public.profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role IN ('admin', 'authority')
        )
    );
```

### Pas 2: Verificare

După ce rulezi scriptul, verifică că policies au fost actualizate:

```sql
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'markers'
ORDER BY policyname;
```

Ar trebui să vezi policies care folosesc `EXISTS (SELECT 1 FROM public.profiles...)` în loc de `auth.jwt() -> 'user_metadata'`.

## Ce s-a schimbat în cod

1. **`createMarker`** acum aruncă erori în loc să returneze markeri demo
2. **`addMarker`** nu mai creează markeri demo - returnează erori dacă Supabase eșuează
3. **RLS policies** verifică acum rolul din tabelul `profiles` în loc de `user_metadata`

## Rezultat

După ce rulezi scriptul SQL:
- ✅ Autoritățile pot crea markeri în Supabase
- ✅ Markerii sunt salvați permanent în baza de date
- ✅ Nu mai sunt markeri demo - totul merge prin Supabase
- ✅ Erorile sunt raportate corect dacă ceva nu funcționează

## Notă importantă

Asigură-te că utilizatorii au rolul setat corect în tabelul `profiles`:
- `admin` - poate crea, actualiza și șterge markeri
- `authority` - poate crea, actualiza și șterge markeri
- `emergency_services` - poate crea și actualiza markeri
- `citizen` - poate crea doar markeri de tip `user_report`

