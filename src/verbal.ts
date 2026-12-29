import type { Category, Item } from './model'
import { sentences } from './sentences'
import { groups } from './groups'

// Four relationship families per band. Each pair is the target once and
// also models the relation for the next pair. The other endings are foils.
const pairs = `adult to its young|dog puppy cat kitten horse foal sheep lamb cow calf
animal to its sound|lion roar duck quack bee buzz snake hiss frog croak
opposites|high low full empty wet dry early late narrow wide
thing to its usual color|snow white grass green coal black lemon yellow carrot orange

animal to its home|bee hive rabbit burrow spider web bird nest beaver lodge
body part to what you wear on it|hand glove foot sock head hat neck scarf wrist watch
worker to a tool used on the job|painter brush tailor needle chef whisk photographer camera carpenter saw
word to its irregular plural|tooth teeth goose geese child children mouse mice foot feet

part to the whole it belongs to|page book petal flower spoke wheel key keyboard branch tree
material to what it can become|wool sweater clay vase flour bread grapes raisins sand glass
action to the body part that does it|chew teeth blink eyelids smell nose listen ears taste tongue
opposites|expand shrink arrive depart borrow lend accept refuse combine separate

measuring tool to what it measures|ruler length clock time thermometer temperature scale weight compass direction
item to its collection|wolf pack ship fleet fish school player team musician orchestra
thing to where it is stored|arrow quiver sword sheath letter envelope coin purse honey jar
similar meanings|rapid quick enormous huge silent quiet weary tired vacant empty

cause to a likely result|friction heat drought thirst exercise fitness practice improvement rain puddles
creator to creation|poet poem composer symphony novelist novel architect blueprint sculptor statue
specialist to field of study|astronomer stars botanist plants geologist rocks biologist life meteorologist weather
opposites|ancient modern scarce abundant temporary permanent cautious reckless transparent opaque`
  .split('\n')
  .filter(Boolean)

export function wordItem(category: Category, level: number, seed: number): Item {
  const index = (level - 1) * 20 + (seed % 20)
  if (category === 'verbal-analogy') {
    const [rule, pool] = pairs[Math.floor(index / 5)].split('|')
    const words = pool.split(' ')
    const offset = index % 5
    const [a, b, c, d, ...others] = [...words.slice(2 * offset), ...words.slice(0, 2 * offset)]
    return {
      prompt: 'Complete the word pair',
      clues: [`${a} → ${b}`, `${c} → ?`],
      choices: [d, others[1], others[3], others[5]],
      rule,
      hints: ['Say the first pair in a sentence.', 'Think about this connection: ' + rule + '.'],
      explanation: `${a} → ${b} and ${c} → ${d} share the same link: ${rule}.`,
    }
  }
  if (category === 'sentence-completion') {
    const [sentence, pool, reason] = sentences[index].split('|')
    const choices = pool.split(' ')
    return {
      prompt: 'Fill the gap',
      clues: [sentence],
      choices,
      rule: reason,
      hints: ['Read the whole sentence, even after the gap.', reason + '.'],
      explanation: `“${choices[0]}” fits. ${reason}.`,
    }
  }
  const [rule, pool] = groups[index].split('|')
  const words = pool.split(' ')
  return {
    prompt: 'Which word belongs?',
    clues: words.slice(0, 3),
    choices: words.slice(3),
    rule,
    hints: [
      'Name a group that includes all three examples.',
      `Look for another example of this group: ${rule}.`,
    ],
    explanation: `${words.slice(0, 3).join(', ')} and ${words[3]} belong together: ${rule}.`,
  }
}
