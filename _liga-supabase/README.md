# שרת הנקודות של ליגת קרב בצירים (Supabase)

מחליף את `_liga-server` (שהיה ב-Netlify).

- פרויקט Supabase: `arik-math` (אזור פרנקפורט, תוכנית חינמית)
- פונקציה: `functions/liga/index.ts` → `https://haiasssdvqyzxrxmiupy.supabase.co/functions/v1/liga/<פעולה>`
- טבלאות: `liga_classes`, `liga_students`, `liga_config` (נעולות למפתח הציבורי, רק הפונקציה ניגשת אליהן)
- מבנה הטבלאות: `schema.sql`
