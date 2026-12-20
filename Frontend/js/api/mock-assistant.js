import { TRANSLATIONS } from '../utils/translations.js';
import { getMockComplaints } from './complaint-api.js';
import { MOCK_FACILITIES } from './facility-api.js';
import { MOCK_NEIGHBORHOODS } from './mock-neighborhoods.js';

// The same rules, in the same order, as the assistant of the backend. They look for English words.
const DAY_MS = 24 * 60 * 60 * 1000;
const RECURRING_COUNT = 5;
const LOW_SCORE = 50;
const CLOSED_STATUSES = ['Resolved', 'Rejected'];

const CRITERIA = {
  safety: { en: 'safety', tr: 'güvenlik' },
  cleanliness: { en: 'cleanliness', tr: 'temizlik' },
  transportation: { en: 'transportation', tr: 'ulaşım' },
  environment: { en: 'environment', tr: 'çevre' },
  facilities: { en: 'facilities', tr: 'tesis' },
  community: { en: 'community satisfaction', tr: 'topluluk memnuniyeti' },
};
const CRITERION_WORDS = ['safety', 'cleanliness', 'transport', 'environment', 'facility', 'community'];

const DISCLAIMER = {
  en: 'Seeded platform records and index values are illustrative, not official measurements.',
  tr: 'Platformdaki örnek kayıtlar ve endeks değerleri temsilidir; resmî ölçüm değildir.',
};

const inTurkish = (category) => TRANSLATIONS[category] ?? category;

function countBy(items, getKey) {
  const counts = new Map();
  items.forEach((item) => counts.set(getKey(item), (counts.get(getKey(item)) ?? 0) + 1));
  return counts;
}

// The entry with the highest count, as [key, count].
const getLargest = (counts) => [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best));

// Complaints sent between two numbers of days ago.
function getComplaintsBetween(complaints, startDays, endDays) {
  const age = ({ created_at: createdAt }) => (Date.now() - new Date(`${createdAt}Z`)) / DAY_MS;
  return complaints.filter((complaint) => age(complaint) <= startDays && age(complaint) > endDays);
}

function describeRecurring(complaints) {
  const recent = getComplaintsBetween(complaints, 7, -1);
  const counts = countBy(recent, ({ neighborhood, category }) => `${neighborhood}|${category}`);
  const [key, count] = counts.size > 0 ? getLargest(counts) : ['', 0];
  if (count < RECURRING_COUNT) {
    return {
      en: 'No category currently meets the recurring issue rule of five reports in one neighborhood within seven days.',
      tr: 'Son yedi gün içinde bir mahallede beş bildirim eşiğini karşılayan yinelenen kategori yok.',
    };
  }
  const [area, category] = key.split('|');
  return {
    en: `${area} has ${count} reports in ${category} in the last seven days, meeting the recurring issue threshold.`,
    tr: `Son yedi günde ${area} için ${inTurkish(category)} kategorisinde ${count} bildirim var; yinelenen sorun eşiği karşılanıyor.`,
  };
}

function describeTrend(complaints) {
  const current = countBy(getComplaintsBetween(complaints, 7, -1), ({ category }) => category);
  const previous = countBy(getComplaintsBetween(complaints, 14, 7), ({ category }) => category);
  if (current.size === 0 || previous.size === 0) {
    return {
      en: 'There is not enough dated complaint history in both comparison periods to identify a reliable increase.',
      tr: 'Güvenilir bir artışı belirlemek için iki karşılaştırma döneminde yeterli tarihli bildirim verisi yok.',
    };
  }
  const before = (category) => previous.get(category) ?? 0;
  const changes = new Map([...current].map(([category, count]) => [category, count - before(category)]));
  const [category, change] = getLargest(changes);
  if (change >= 3 && current.get(category) >= Math.max(1, before(category)) * 1.5) {
    return {
      en: `Alert: ${category} rose by ${change} reports, meeting the platform signal rule of at least three additional reports and a 50% increase.`,
      tr: `Uyarı: ${inTurkish(category)} bildirimleri ${change} arttı; en az üç ek bildirim ve yüzde 50 artış ölçütü karşılandı.`,
    };
  }
  const signed = change >= 0 ? `+${change}` : String(change);
  return {
    en: `No category meets the significant increase rule (at least three more reports and a 50% rise). The largest change is ${category} at ${signed}.`,
    tr: `Hiçbir kategori belirgin artış ölçütünü (en az üç ek bildirim ve yüzde 50 artış) karşılamıyor. En büyük değişim ${inTurkish(category)} kategorisinde: ${signed}.`,
  };
}

function describeUnresolved(complaints) {
  const open = complaints.filter(({ status }) => !CLOSED_STATUSES.includes(status));
  if (open.length === 0) {
    return {
      en: 'There are no unresolved reports in the current dataset.',
      tr: 'Mevcut veri kümesinde sonuçlanmamış bildirim yok.',
    };
  }
  const [area, count] = getLargest(countBy(open, ({ neighborhood }) => neighborhood));
  return {
    en: `${area} currently has the most unresolved reports: ${count}.`,
    tr: `Sonuçlanmamış bildirim sayısı şu anda en yüksek olan mahalle ${area}: ${count} bildirim.`,
  };
}

function describeFacilities(question) {
  const words = question.split(/\s+/);
  const isAboutKind = question.includes('park') || question.includes('library');
  const names = MOCK_NEIGHBORHOODS.filter(({ id }) =>
    MOCK_FACILITIES.some(
      (facility) =>
        facility.neighborhood_id === id &&
        (!isAboutKind || words.some((word) => facility.kind.toLowerCase().includes(word))),
    ),
  ).map(({ name }) => name);
  if (names.length === 0) {
    return {
      en: 'I could not match that service to the current facility listings.',
      tr: 'Bu hizmeti mevcut tesis kayıtlarıyla eşleştiremedim.',
    };
  }
  const list = names.join(', ');
  return {
    en: `Current illustrative facility listings include ${list}. Verify service availability with the relevant district municipality.`,
    tr: `Mevcut temsilî tesis kayıtları şunları içeriyor: ${list}. Hizmet durumunu ilgili ilçe belediyesinden doğrulayın.`,
  };
}

function describeImprovements(question) {
  const scores = MOCK_NEIGHBORHOODS.flatMap(({ name, scores: values }) =>
    Object.entries(CRITERIA).map(([key, label]) => ({ name, label, value: values[key] })),
  );
  const low = scores.filter(({ value }) => value < LOW_SCORE);
  if (low.length > 0) {
    const list = (language) => low.map(({ name, label, value }) => `${name}: ${label[language]} (${value})`).join('; ');
    return {
      en: `Investigation candidates from the illustrative index: ${list('en')}.`,
      tr: `Temsilî endekse göre incelenebilecek alanlar: ${list('tr')}.`,
    };
  }
  if (question.includes('improve') || question.includes('recommend')) {
    const { name, label, value } = scores.reduce((weakest, item) => (item.value < weakest.value ? item : weakest));
    return {
      en: `Consider validating improvement opportunities for ${label.en} in ${name}, the lowest illustrative dimension (${value}/100). This is a starting point for investigation, not a verified assessment.`,
      tr: `En düşük temsilî boyut olan ${name} bölgesindeki ${label.tr} için iyileştirme seçeneklerini doğrulamayı değerlendirin (${value}/100). Bu, doğrulanmış bir değerlendirme değil, inceleme başlangıç noktasıdır.`,
    };
  }
  return {
    en: 'No dimension is below 50 in the current illustrative index, so the score rule does not flag an investigation candidate.',
    tr: 'Mevcut temsilî endekste 50 puanın altında boyut yok; bu nedenle puan kuralı inceleme adayı göstermiyor.',
  };
}

function describeScores(question) {
  const words = { cleanliness: 'cleanliness', transportation: 'transport', safety: 'safety', environment: 'environment', facilities: 'facilit' };
  const key = Object.keys(words).find((name) => question.includes(words[name])) ?? 'overall';
  const label = CRITERIA[key] ?? { en: 'overall', tr: 'genel' };
  const getScore = ({ scores, overall }) => scores[key] ?? overall;

  const [first, second] = MOCK_NEIGHBORHOODS.filter(({ name }) => question.includes(name.toLowerCase()));
  if (question.includes('compare') && second) {
    return {
      en: `${first.name} scores ${getScore(first)} and ${second.name} scores ${getScore(second)} for ${label.en} in the current illustrative index.`,
      tr: `Mevcut temsilî endekste ${first.name} için ${label.tr} puanı ${getScore(first)}, ${second.name} için ${label.tr} puanı ${getScore(second)}.`,
    };
  }

  const isLowest = question.includes('lowest') || question.includes('worst');
  const area = MOCK_NEIGHBORHOODS.reduce((best, item) => {
    const difference = getScore(item) - getScore(best);
    return (isLowest ? difference < 0 : difference > 0) ? item : best;
  });
  return {
    en: `${area.name} (${area.district}) has the ${isLowest ? 'lowest' : 'highest'} ${label.en} score in the current illustrative index: ${getScore(area)}/100.`,
    tr: `Mevcut temsilî endekste ${label.tr} puanı en ${isLowest ? 'düşük' : 'yüksek'} olan yer ${area.name} (${area.district}): ${getScore(area)}/100.`,
  };
}

function describeComplaints(complaints) {
  const [category, count] = getLargest(countBy(complaints, (complaint) => complaint.category));
  return {
    en: `The most recorded category is ${category} (${count} report(s)). The seeded records are illustrative, not official reports.`,
    tr: `En çok kaydedilen kategori ${inTurkish(category)} (${count} bildirim). Örnek kayıtlar resmî değil, temsilîdir.`,
  };
}

function describeCoverage() {
  const list = MOCK_NEIGHBORHOODS.map(({ name, district }) => `${name} (${district})`).join(', ');
  return {
    en: `Neighborhoodly currently covers ${list}. Scores and reports are illustrative.`,
    tr: `Neighborhoodly şu mahalleleri kapsıyor: ${list}. Puanlar ve bildirimler temsilîdir.`,
  };
}

function findAnswer(question) {
  const has = (...words) => words.some((word) => question.includes(word));
  const complaints = getMockComplaints();

  if (has('recurring', 'repeat')) {
    return describeRecurring(complaints);
  }
  if (has('trend', 'increasing', 'increase', 'alert')) {
    return describeTrend(complaints);
  }
  if (has('unresolved', 'pending')) {
    return describeUnresolved(complaints);
  }
  if (has('facility', 'facilities', 'park', 'library', 'service')) {
    return describeFacilities(question);
  }
  if (has('recommend', 'investigate', 'improve', 'need attention') || (has(...CRITERION_WORDS) && has('low', 'below 50'))) {
    return describeImprovements(question);
  }
  if (has('highest', 'best', 'score', 'compare', 'lowest', 'better', 'worse')) {
    return describeScores(question);
  }
  if (has('complaint', 'issue')) {
    return describeComplaints(complaints);
  }
  if (has('neighborhood', 'ankara', 'area', 'district')) {
    return describeCoverage();
  }
  return {
    en: "I'm designed to help with Neighborhoodly, including neighborhoods, local services, complaints, community discussions, and area insights. I can't assist with unrelated topics.",
    tr: 'Mahalleler, yerel hizmetler, bildirimler, topluluk sohbetleri ve bölge içgörüleri konusunda Neighborhoodly ile ilgili yardım sunabilirim. İlgisiz konularda yardımcı olamıyorum.',
  };
}

// Returns the answer in both languages.
export function answerMockQuestion(question) {
  const answer = findAnswer(question.trim().toLowerCase());
  return { en: `${answer.en}\n\n${DISCLAIMER.en}`, tr: `${answer.tr}\n\n${DISCLAIMER.tr}` };
}
