export const HISTORY_KEY = 'faultline-reports-v2';
export const NOTES_KEY = 'faultline-notes-v2';
export const CLASS_KEY = 'faultline-active-class-v2';

export const PRESET_CLASSES = [
  { id: 'bio-9b', name: 'Year 9 Biology · 9B', subject: 'Biology', students: 28, defaultTopic: 'Cellular respiration' },
  { id: 'math-8a', name: 'Grade 8 Maths · 8A', subject: 'Mathematics', students: 25, defaultTopic: 'Units & proportional reasoning' },
  { id: 'phys-10c', name: 'Year 10 Physics · 10C', subject: 'Physics', students: 30, defaultTopic: 'Force & motion' }
];

export const EXAMPLE_GUIDE = `Cellular respiration: glucose + oxygen → carbon dioxide + water + energy.
Award full credit when students identify the reactants and products, and explain that energy is released from glucose. Breathing moves air in and out; it is not the same process as cellular respiration.`;

export const EXAMPLE_ANSWERS = [
  'Oxygen gives the body energy when we breathe it in.',
  'Respiration is breathing in oxygen and breathing out carbon dioxide.',
  'Glucose creates energy that muscles use to move.',
  'The body takes oxygen and turns it into energy.',
  'Glucose and oxygen react to make carbon dioxide and water.',
  'Respiration is how cells release energy from glucose.',
  'Oxygen is the energy source for the cells.',
  'Breathing and respiration are the same thing.',
  'Cells use oxygen to release the energy stored in glucose.',
  'Glucose makes energy for the body to use.'
].join('\n');

export function createSeedReports() {
  const now = Date.now();
  return [
    {
      id: 'seed-bio-1',
      className: 'Year 9 Biology · 9B',
      topic: 'Cellular respiration (Baseline)',
      createdAt: new Date(now - 1000 * 60 * 60 * 24 * 12).toISOString(),
      responsesReviewed: 28,
      intervention: '',
      mode: 'sample',
      questions: [
        { label: 'Explain what happens during cellular respiration', correctCount: 11, flagged: true, flagReason: 'Over half mix up breathing with cellular energy release.' },
        { label: 'Name the reactants in the word equation', correctCount: 18, flagged: false, flagReason: '' },
        { label: 'Identify where energy is stored before reaction', correctCount: 12, flagged: true, flagReason: 'Students attribute energy directly to inhaled oxygen.' }
      ],
      wholeClassReteach: 'Use a two-column contrast table comparing breathing (gas exchange) and cellular respiration (chemical energy transfer inside cells).',
      examPractice: 'A student says oxygen gives the body energy. Explain what is incorrect about this statement and describe the role of oxygen in cellular respiration.',
      patterns: [
        {
          type: 'REVISIT',
          label: 'Oxygen is treated as the source of energy',
          count: 13,
          confidence: 'high',
          reasoning: 'Many answers merge breathing with cellular respiration, assuming oxygen intake itself creates energy.',
          evidence: ['oxygen gives the body energy', 'the body takes oxygen and turns it into energy'],
          teacherMove: 'Contrast breathing and cellular respiration in a two-column sort, then trace where energy comes from.'
        },
        {
          type: 'CHECK',
          label: 'Energy is described as created, not transferred',
          count: 9,
          confidence: 'medium',
          reasoning: 'Several students write that glucose "makes" or "creates" energy instead of releasing stored energy.',
          evidence: ['glucose creates energy for movement'],
          teacherMove: 'Use an energy-transfer bar diagram: label store, pathway, and destination.'
        },
        {
          type: 'EXTEND',
          label: 'Most students can name the reactants',
          count: 18,
          confidence: 'high',
          reasoning: 'The word equation is recalled accurately by most of the class.',
          evidence: ['glucose + oxygen → carbon dioxide + water'],
          teacherMove: 'Annotate the equation with where each substance enters or leaves the cell.'
        }
      ]
    },
    {
      id: 'seed-bio-2',
      className: 'Year 9 Biology · 9B',
      topic: 'Cellular respiration',
      createdAt: new Date(now - 1000 * 60 * 60 * 24 * 3).toISOString(),
      responsesReviewed: 28,
      intervention: 'Two-column card sort separating breathing from cellular respiration',
      mode: 'sample',
      questions: [
        { label: 'Explain what happens during cellular respiration', correctCount: 15, flagged: true, flagReason: 'Several responses still mix up oxygen intake and energy release.' },
        { label: 'Name the reactants in the word equation', correctCount: 21, flagged: false, flagReason: '' },
        { label: 'Identify where energy is stored before reaction', correctCount: 19, flagged: false, flagReason: '' }
      ],
      wholeClassReteach: 'Make the distinction between breathing and cellular respiration explicit. Model where energy is stored and how it is transferred, then ask students to explain the difference in their own words.',
      examPractice: 'A student says oxygen gives the body energy. Explain what is incorrect about this statement and describe the role of oxygen in cellular respiration.',
      patterns: [
        {
          type: 'REVISIT',
          label: 'Oxygen is treated as the source of energy',
          count: 8,
          confidence: 'medium',
          reasoning: 'Fewer answers merge breathing with respiration after the card sort, though 8 students still view oxygen as the fuel.',
          evidence: ['oxygen gives the body energy', 'oxygen is the energy source for cells'],
          teacherMove: 'Pair check: ask students to rewrite one inaccurate sentence using the words "stored" and "released".'
        },
        {
          type: 'CHECK',
          label: 'Energy is described as created, not transferred',
          count: 6,
          confidence: 'medium',
          reasoning: 'Some students say glucose makes energy. The stored energy in glucose and how it transfers needs a clearer link.',
          evidence: ['glucose creates energy for movement'],
          teacherMove: 'Use a simple energy transfer diagram. Have pairs label the store, pathway, and destination.'
        },
        {
          type: 'EXTEND',
          label: 'Most students can name the reactants',
          count: 21,
          confidence: 'high',
          reasoning: 'Most responses identify glucose and oxygen, though fewer connect the word equation to what happens inside cells.',
          evidence: ['glucose + oxygen → carbon dioxide + water'],
          teacherMove: 'Ask students to annotate the equation with where each substance enters or leaves the cell.'
        }
      ]
    }
  ];
}

export function createSeedNotes() {
  const now = Date.now();
  return [
    {
      id: 'seed-note-1',
      title: '9B warm-up idea for tomorrow',
      body: '<p>Start with two quick statements on the board: <strong>"Breathing releases energy"</strong> vs <strong>"Cells release energy from glucose."</strong> Give pairs 90 seconds to pick the stronger one and defend why.</p>',
      color: 'sage',
      updatedAt: new Date(now - 1000 * 60 * 60 * 5).toISOString()
    },
    {
      id: 'seed-note-2',
      title: 'Units comparison card sort (8A)',
      body: '<p>Include <em>250 g vs 0.4 kg</em> and <em>500 mL vs 1.2 L</em>. Watch for students who pick the bigger raw number without checking the unit label first.</p>',
      color: 'cream',
      updatedAt: new Date(now - 1000 * 60 * 60 * 28).toISOString()
    },
    {
      id: 'seed-note-3',
      title: 'Follow-up exit ticket wording',
      body: '<p>Add a sentence starter: <mark style="background-color: #d7ead0">I know this method applies because…</mark> to reduce skipped justifications.</p>',
      color: 'sky',
      updatedAt: new Date(now - 1000 * 60 * 60 * 60).toISOString()
    }
  ];
}

export function buildLocalReport({ className, topic, answers, intervention, students, demo }) {
  const lines = (answers || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const count = students ? Number(students) : Math.max(18, Math.min(36, lines.length >= 8 ? lines.length : 28));
  const lowerTopic = (topic || '').toLowerCase();
  const isBiology = lowerTopic.includes('respir') || lowerTopic.includes('bio') || lowerTopic.includes('cell') || demo;

  if (isBiology) {
    return {
      responsesReviewed: count,
      intervention: intervention || '',
      mode: 'sample',
      questions: [
        { label: 'Explain what happens during cellular respiration', correctCount: Math.round(count * 0.54), flagged: true, flagReason: 'Several responses mix up oxygen intake and energy release.' },
        { label: 'Name the reactants in the word equation', correctCount: Math.round(count * 0.78), flagged: false, flagReason: '' },
        { label: 'Describe how energy is transferred inside cells', correctCount: Math.round(count * 0.64), flagged: false, flagReason: '' }
      ],
      wholeClassReteach: 'Make the distinction between breathing and cellular respiration explicit. Model where energy is stored and how it is transferred, then ask students to explain the difference in their own words.',
      examPractice: 'A student says oxygen gives the body energy. Explain what is incorrect about this statement and describe the role of oxygen in cellular respiration.',
      patterns: [
        {
          type: 'REVISIT',
          label: 'Oxygen is treated as the source of energy',
          count: Math.max(1, Math.round(count * 0.29)),
          confidence: 'medium',
          reasoning: 'Several answers merge breathing with cellular respiration, suggesting students see oxygen intake as the process that releases energy.',
          evidence: lines.slice(0, 1).length ? [lines[0].replace(/^"|"$/g, '')] : ['oxygen gives the body energy'],
          teacherMove: 'Contrast breathing and cellular respiration in a two-column sort, then ask students to trace where the energy comes from.'
        },
        {
          type: 'CHECK',
          label: 'Energy is described as created, not transferred',
          count: Math.max(1, Math.round(count * 0.21)),
          confidence: 'medium',
          reasoning: 'Some students say glucose makes energy. The stored energy in glucose and how it transfers during respiration needs a clearer link.',
          evidence: lines.slice(2, 3).length ? [lines[2].replace(/^"|"$/g, '')] : ['glucose creates energy for movement'],
          teacherMove: 'Use a simple energy transfer diagram. Have pairs label the store, pathway, and destination.'
        },
        {
          type: 'EXTEND',
          label: 'Most students can name the reactants',
          count: Math.max(1, Math.round(count * 0.75)),
          confidence: 'high',
          reasoning: 'Most responses identify glucose and oxygen, though fewer connect the word equation to what happens inside cells.',
          evidence: ['glucose + oxygen → carbon dioxide + water'],
          teacherMove: 'Ask students to annotate the equation with where each substance enters or leaves the cell.'
        }
      ]
    };
  }

  return {
    responsesReviewed: count,
    intervention: intervention || '',
    mode: 'sample',
    questions: [
      { label: 'State the core rule and give one example', correctCount: Math.round(count * 0.88), flagged: false, flagReason: '' },
      { label: 'Apply the rule to a two-step problem', correctCount: Math.round(count * 0.71), flagged: false, flagReason: '' },
      { label: 'Explain why the result changes when the unit changes', correctCount: Math.round(count * 0.42), flagged: true, flagReason: 'Over half compare raw numbers while ignoring units or context.' },
      { label: 'Spot the error in a worked solution', correctCount: Math.round(count * 0.35), flagged: true, flagReason: 'Final-step justification is frequently omitted.' }
    ],
    wholeClassReteach: `Spend ten minutes on one worked example for ${topic || 'this topic'} where the same number appears in two different contexts or units. Ask students to predict before calculating, then reveal.`,
    examPractice: 'A recipe uses 250 g of flour. A second uses 0.4 kg. Which uses more? Explain your reasoning in two sentences.',
    patterns: [
      {
        type: 'REVISIT',
        label: 'Size equals value',
        count: Math.max(1, Math.round(count * 0.36)),
        confidence: 'high',
        reasoning: 'Students compare raw numbers and ignore the unit, so a larger figure is assumed to mean a larger amount.',
        evidence: lines.slice(0, 1).length ? [lines[0].replace(/^"|"$/g, '')] : ['500 is more than 5 so it must be more.'],
        teacherMove: 'Small group: sort cards pairing quantities with units and say which is larger and why.'
      },
      {
        type: 'CHECK',
        label: 'Skipped justification',
        count: Math.max(1, Math.round(count * 0.24)),
        confidence: 'medium',
        reasoning: 'The calculation is correct but the answer never explains why the method applies.',
        evidence: ['I just did the usual steps.', 'Answer is 12.'],
        teacherMove: 'Give a sentence starter, "I used this method because…", on the next exit ticket.'
      },
      {
        type: 'EXTEND',
        label: 'Sign and procedural accuracy in early steps',
        count: Math.max(1, Math.round(count * 0.76)),
        confidence: 'high',
        reasoning: 'Most students set up the initial equation correctly before making a slip on the final line.',
        evidence: ['…so x = 4 (working shows x = −4)'],
        teacherMove: 'Pair check: swap work and underline the final line only.'
      }
    ]
  };
}

export function formatDate(value) {
  if (!value) return 'Just now';
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? 'Recent'
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

export function notePlainText(value = '') {
  if (!value) return '';
  try {
    const parser = new DOMParser();
    return parser.parseFromString(value, 'text/html').body.textContent || '';
  } catch {
    return value.replace(/<[^>]+>/g, '');
  }
}

export function severityLabel(pattern, total) {
  if (pattern.type === 'EXTEND') return 'Strength';
  const share = total ? pattern.count / total : 0;
  if (share >= 0.5) return 'Whole class';
  if (share >= 0.25) return 'Recurring group';
  return 'Small group';
}
