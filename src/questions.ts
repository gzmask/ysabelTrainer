export const questions = [
  {
    lab: 'Pattern lab',
    prompt: 'Which way next?',
    clues: ['Up', 'Right', 'Down'],
    choices: ['Right', 'Up', 'Left', 'Down'],
    correct: 'Left',
    instruction: 'Pick the arrow that keeps the pattern going.',
    explanation: 'Each arrow makes a quarter turn clockwise. After down comes left.',
  },
  {
    lab: 'Number lab',
    prompt: 'Which number comes next?',
    clues: ['2', '5', '9', '14'],
    choices: ['18', '19', '21', '20'],
    correct: '20',
    instruction: 'Look at the jumps between numbers.',
    explanation: 'The jumps grow by one: +3, +4, +5, then +6. So 14 + 6 = 20.',
  },
  {
    lab: 'Word lab',
    prompt: 'Which word belongs?',
    clues: ['Violin', 'Flute', 'Drum'],
    choices: ['Stage', 'Harp', 'Song', 'Band'],
    correct: 'Harp',
    instruction: 'Which choice belongs in the same group as all three words?',
    explanation: 'A harp is a musical instrument, just like a violin, a flute and a drum.',
  },
] as const
