// Voie rapide (< 1 s, sans Claude) : détection de frustration sur les phrases du client.
// Score 0–100 qui monte vite et redescend lentement. Un mot ambigu seul ne suffit pas.

interface Rule {
  pattern: RegExp;
  points: number;
  label: string;
}

// Signaux forts : expression claire de colère (un seul suffit presque à déclencher).
const STRONG: Rule[] = [
  { pattern: /פעם (ה)?שלישית|פעם (ה)?רביעית|כבר (ה)?פעם ה/, points: 45, label: "פנייה חוזרת" },
  { pattern: /לא מקובל|לא יאומן|שערורי|חוצפה|בושה/, points: 45, label: "לא מקובל" },
  { pattern: /(לדבר|תעביר|תעבירי)[^.]{0,15}(מנהל|אחראי)|אני רוצה מנהל/, points: 50, label: "דורש מנהל" },
  { pattern: /אף אחד לא (עונה|חוזר|חזר|עזר|מתקשר)|לא חזרו אליי|לא חזרתם/, points: 45, label: "לא חזרו אליו" },
  { pattern: /נמאס לי|נשבר לי|די כבר|מספיק כבר|אין לי כוח/, points: 45, label: "נמאס" },
  { pattern: /אני (אגיש|הולך להגיש) תלונה|תלונה (ל|ב)(רשות|ממונה|משרד)|עורך דין|לתבוע/, points: 50, label: "איום בתלונה" },
  { pattern: /רמאים|גנבים|נוכלים|מטומטמ|אידיוט|חארות|זבל של|פושעים/, points: 60, label: "עלבון" },
  { pattern: /אתם צוחקים עליי|לוקחים אותי בסיבוב|מורחים אותי|מסובבים אותי/, points: 45, label: "תחושת זלזול" },
];

// Signaux moyens : à eux seuls ils ne déclenchent pas l'alerte.
const MEDIUM: Rule[] = [
  { pattern: /כבר אמרתי|אמרתי לך כבר|כמה פעמים/, points: 25, label: "חוזר על עצמו" },
  { pattern: /אף אחד לא עדכן|לא קיבלתי (כלום|שום)/, points: 20, label: "לא עדכנו אותו" },
  { pattern: /מחכה כבר|חיכיתי|שעה בהמתנה|שבועות|חודש שלם/, points: 20, label: "המתנה ארוכה" },
  { pattern: /אני רוצה לבטל|תבטלו|אני עוזב|עובר לחברה אחרת/, points: 20, label: "איום בעזיבה" },
  { pattern: /לא מעניין אותי|זה לא הבעיה שלי|לא אכפת לכם/, points: 25, label: "חוסר סבלנות" },
  { pattern: /תפסיקו|תקשיב(י)? (לי|רגע)|אתה לא מקשיב|את לא מקשיבה/, points: 25, label: "לא מקשיבים לו" },
];

// Signaux faibles / ambigus : ne déclenchent jamais seuls.
const WEAK: Rule[] = [
  { pattern: /יקר|העליתם|עלה לי/, points: 8, label: "מחיר" },
  { pattern: /למה|איך יכול להיות/, points: 6, label: "תסכול" },
  { pattern: /(^|[\s,])לא[\s,].*(^|[\s,])לא([\s,.!?]|$)/, points: 5, label: "שלילה חוזרת" },
];

export const TENSION_ON = 50; // au-dessus → panneau rouge
export const TENSION_OFF = 30; // en dessous → retour au normal (hystérésis)
export const DECAY_PER_SECOND = 1.2;

const normalize = (s: string) => s.replace(/[״"'׳.,?]/g, " ").replace(/\s+/g, " ").trim();

function similarity(a: string, b: string): number {
  const A = new Set(normalize(a).split(" ").filter((w) => w.length > 1));
  const B = new Set(normalize(b).split(" ").filter((w) => w.length > 1));
  if (A.size < 3 || B.size < 3) return 0;
  let inter = 0;
  A.forEach((w) => B.has(w) && inter++);
  return inter / Math.min(A.size, B.size);
}

export interface TensionHit {
  points: number;
  labels: string[];
}

/** Analyse une phrase du client. `previous` = phrases précédentes du client (pour la répétition). */
export function analyzeUtterance(text: string, previous: string[]): TensionHit {
  const labels: string[] = [];
  let points = 0;
  let strongOrMedium = 0;
  for (const r of STRONG) if (r.pattern.test(text)) { points += r.points; labels.push(r.label); strongOrMedium++; }
  for (const r of MEDIUM) if (r.pattern.test(text)) { points += r.points; labels.push(r.label); strongOrMedium++; }
  let weak = 0;
  for (const r of WEAK) if (r.pattern.test(text)) { weak += r.points; labels.push(r.label); }
  // Les signaux faibles ne comptent que s'il y a déjà un vrai signal dans la phrase.
  points += strongOrMedium > 0 ? weak : Math.min(weak, 8);

  const bangs = (text.match(/!/g) || []).length;
  if (bangs >= 2 || /!{2,}/.test(text)) { points += 12; labels.push("!!"); }

  if (previous.slice(-4).some((p) => similarity(p, text) >= 0.6)) { points += 20; labels.push("חזרה על אותה בקשה"); }

  return { points: Math.min(points, 80), labels: Array.from(new Set(labels)) };
}

export function decay(score: number, seconds: number): number {
  return Math.max(0, score - DECAY_PER_SECOND * seconds);
}
