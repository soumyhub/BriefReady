import { CHECKLIST, MUST_KNOW } from "./fields";
import type { FieldKey, Locale, Point, Question, QuestionKind } from "./types";
import { localReadings } from "./wording";

type Copy = Record<Locale, string>;
const ASK: Record<Exclude<FieldKey, "other">, Copy> = {
  purpose: { en: "What should visitors do on this website?", hi: "लोग इस वेबसाइट पर क्या करें, आप क्या चाहते हैं?", hinglish: "Visitors is website par kya karein, aap kya chahte hain?" },
  pages: { en: "Which pages do you need?", hi: "आपको कौन-कौन से पेज चाहिए?", hinglish: "Aapko kaun-kaun se pages chahiye?" },
  features: { en: "What must the website be able to do?", hi: "वेबसाइट में कौन सी सुविधाएँ ज़रूरी हैं?", hinglish: "Website mein kaun se features zaroori hain?" },
  content: { en: "Who will provide the text and photos?", hi: "टेक्स्ट और फ़ोटो कौन देगा?", hinglish: "Text aur photos kaun dega?" },
  deadline: { en: "What is the exact date you need it by?", hi: "आपको यह किस तारीख़ तक चाहिए?", hinglish: "Aapko ye kis date tak chahiye?" },
  budget: { en: "What is your budget, and in which currency?", hi: "आपका बजट कितना है, और किस मुद्रा में?", hinglish: "Aapka budget kitna hai, aur kis currency mein?" },
  done: { en: "What must be ready for you to call this finished?", hi: "क्या-क्या तैयार होने पर आप काम पूरा मानेंगे?", hinglish: "Kya-kya ready hone par aap kaam complete maanenge?" },
  style: { en: "How should the website look? You can share a website you like.", hi: "वेबसाइट कैसी दिखनी चाहिए? आप अपनी पसंद की कोई वेबसाइट भी बता सकते हैं।", hinglish: "Website kaisi dikhni chahiye? Aap apni pasand ki koi website bhi bata sakte hain." },
  domain: { en: "Do you already have a domain and hosting?", hi: "क्या आपके पास डोमेन और होस्टिंग है?", hinglish: "Kya aapke paas domain aur hosting hai?" },
  changes: { en: "How many rounds of changes do you expect?", hi: "आप कितनी बार बदलाव चाहेंगे?", hinglish: "Aap kitni baar changes chahenge?" },
};

const T = {
  readings: (w: string): Copy => ({ en: `What did you mean by “${w}”?`, hi: `“${w}” से आपका मतलब क्या था?`, hinglish: `“${w}” se aapka matlab kya tha?` }),
  contradiction: (a: string, b: string): Copy => ({ en: `You wrote “${a}” and also “${b}”. Which one is right?`, hi: `आपने “${a}” भी लिखा और “${b}” भी। सही कौन सा है?`, hinglish: `Aapne “${a}” bhi likha aur “${b}” bhi. Sahi kaun sa hai?` }),
  currency: (q: string): Copy => ({ en: `You wrote “${q}”. Which currency is that?`, hi: `आपने “${q}” लिखा। यह किस मुद्रा में है?`, hinglish: `Aapne “${q}” likha. Ye kis currency mein hai?` }),
  confirm: (v: string): Copy => ({ en: `Is this correct: “${v}”?`, hi: `क्या यह सही है: “${v}”?`, hinglish: `Kya ye sahi hai: “${v}”?` }),
  more: (q: string): Copy => ({ en: `You wrote “${q}”. What else do you need?`, hi: `आपने “${q}” लिखा। और क्या-क्या चाहिए?`, hinglish: `Aapne “${q}” likha. Aur kya-kya chahiye?` }),
};

export const MAX_QUESTIONS = 7;

function rank(p: Point) {
  if (p.reason === "contradiction") return 0;
  const must = MUST_KNOW.has(p.fieldKey);
  return must && p.status === "missing" ? 1 : must ? 2 : p.status === "unclear" ? 3 : 4;
}

/** Our code chooses and orders the questions: contradictions, must-know gaps, then the rest. Seven at most, plus one for a word with two meanings. */
export function buildQuestions(points: Point[], locale: Locale, limit = MAX_QUESTIONS): Question[] {
  const seen = new Set<string>();
  return points
    .filter((p) => p.status !== "confirmed")
    .map((p) => ({ p, r: rank(p) }))
    .sort((a, b) => a.r - b.r || CHECKLIST.indexOf(a.p.fieldKey as never) - CHECKLIST.indexOf(b.p.fieldKey as never))
    .flatMap(({ p }) => {
      let kind: QuestionKind = "open";
      let copy: Copy | undefined = p.fieldKey === "other" ? undefined : ASK[p.fieldKey];
      let options: string[] = [];
      if (p.reason === "contradiction") {
        const rows = points.filter((x) => x.fieldKey === p.fieldKey && x.reason === "contradiction");
        kind = "contradiction"; options = rows.map((x) => x.quote!); copy = T.contradiction(options[0], options[1]);
      } else if (p.readings.length === 2) {
        kind = "readings"; options = localReadings(p.readings, p.quote!, locale); copy = T.readings(p.quote!);
      } else if (p.reason === "no_currency") {
        kind = "currency"; copy = T.currency(p.quote!);
      } else if (p.reason === "open_ended") {
        copy = T.more(p.quote!);
      } else if (p.value && ["facts_do_not_match", "negation_differs", "meaning_not_proven", "developer_edit"].includes(p.reason!)) {
        kind = "confirm"; copy = T.confirm(p.value);
      } else if (p.value && p.reason === "not_sure") {
        kind = "confirm"; copy = T.confirm(p.value);
      }
      copy ??= T.confirm(p.value ?? p.quote ?? "");
      // one question for each topic, except extra features
      const key = p.fieldKey === "features" || p.fieldKey === "other" ? p.id : p.fieldKey;
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ pointId: p.id, fieldKey: p.fieldKey, kind, text: copy[locale], options }];
    })
    // A short list, but a vague word with two meanings is always asked, even after seven must-know gaps
    .filter((q, i, all) => i < limit || (q.kind === "readings" && !all.slice(0, i).some((x) => x.kind === "readings")))
    .map((q, i) => ({ id: `q${i + 1}`, priority: i + 1, ...q }));
}
