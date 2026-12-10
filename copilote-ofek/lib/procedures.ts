// Titres courts des étapes, alignés sur /data/guide/*.md (affichés dans la liste de procédure).
export interface ProcedureDef {
  id: string;
  title: string;
  steps: string[];
}

export const PROCEDURES: ProcedureDef[] = [
  {
    id: "identity_verification",
    title: "אימות זהות",
    steps: ["שם מלא ות״ז", "תאריך לידה", "שאלה נוספת", "אישור אימות במערכת"],
  },
  {
    id: "cancel_policy",
    title: "בקשת ביטול פוליסה",
    steps: [
      "אימות זהות",
      "הכרה בבעיה והבנת הסיבה",
      "בדיקת היסטוריית שיחות",
      "הצעת חלופות שימור",
      "הסבר השלכות הביטול",
      "טופס ביטול ושליחה לחתימה",
      "סיכום ולוח זמנים",
    ],
  },
  {
    id: "reduce_coverage",
    title: "הקטנת סכום ביטוח / פרמיה",
    steps: ["אימות זהות", "בדיקת סכום ופרמיה", "סימולציית שינוי", "הסבר השפעה על המוטבים", "טופס ושליחה לחתימה", "סיכום"],
  },
  {
    id: "health_claim_followup",
    title: "מעקב תביעת בריאות",
    steps: ["אימות זהות", "פתיחת התביעה", "בדיקת סטטוס ומסמכים חסרים", "בדיקת פרטי קשר", "שליחת בקשת מסמכים", "בדיקה דחופה (אם עבר SLA)", "סיכום ולוח זמנים"],
  },
  {
    id: "update_beneficiaries",
    title: "עדכון מוטבים",
    steps: ["אימות זהות", "הצגת המוטבים הנוכחיים", "איסוף פרטי מוטבים (100%)", "הבהרה: רק המבוטח חותם", "טופס ושליחה לחתימה", "סיכום"],
  },
  {
    id: "pension_withdrawal",
    title: "משיכת כספי פנסיה",
    steps: ["אימות זהות", "בדיקת יתרה ומסלול", "בדיקת זכאות", "הקראת גילוי נאות", "טופס משיכה (אם רלוונטי)", "הפניה לייעוץ פנסיוני"],
  },
];

export const PROCEDURE_IDS = PROCEDURES.map((p) => p.id);
export const getProcedure = (id: string | null | undefined) => PROCEDURES.find((p) => p.id === id) ?? null;
