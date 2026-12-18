import type { DemoSign, DemoState } from './types'

const ago = (days: number, hours = 0) => new Date(Date.now() - days * 86400000 - hours * 3600000).toISOString()

const sign = (
  id: string,
  meaning: string,
  category: string,
  context: string,
  aliases: string[],
  features: Record<string, string[]>,
  days: number,
): DemoSign => ({
  id,
  child_id: 'child-maya',
  meaning,
  category,
  context,
  status: 'active',
  aliases,
  features,
  media: { kind: 'sample', variant: 0 },
  duration: 2,
  created_at: ago(days),
  updated_at: ago(days),
  version: 1,
})

export function seedState(): DemoState {
  const more = sign(
    'sign-more',
    'More',
    'Food',
    'At snack time, when asking for another piece.',
    ['again', 'want more'],
    { body: ['chest'], hand: ['pinch'], movement: ['tap'], orientation: ['palm_in'] },
    6,
  )
  const water = sign(
    'sign-water',
    'Water',
    'Food',
    'When asking for a drink.',
    ['drink', 'thirsty'],
    { body: ['chest'], hand: ['pointing'], movement: ['tap'], orientation: ['palm_down'] },
    5,
  )
  const allDone = sign(
    'sign-all-done',
    'All done',
    'Routine',
    'When a meal, game, or activity is finished.',
    ['finished', 'done'],
    { body: ['arms'], hand: ['open_hand'], movement: ['side_to_side'], orientation: ['palm_out'] },
    4,
  )
  const happy = sign(
    'sign-happy',
    'Happy',
    'Feelings',
    'When smiling and waving hands near the chest.',
    ['glad', 'yay'],
    { body: ['face', 'chest'], hand: ['open_hand'], movement: ['up_down'], orientation: ['palm_in'] },
    3,
  )
  const mum = sign(
    'sign-mum',
    'Mum',
    'People',
    'Used when mother enters the room.',
    ['mama', 'mom'],
    { body: ['face'], hand: ['open_hand'], movement: ['tap'], orientation: ['palm_in'] },
    2,
  )
  const sleep = sign(
    'sign-sleep',
    'Sleep',
    'Routine',
    'At bedtime or naptime.',
    ['bed', 'tired'],
    { body: ['face'], hand: ['open_hand'], movement: ['tap'], orientation: ['palm_in'] },
    1,
  )

  return {
    schema: 1,
    child: { id: 'child-maya', display_name: 'Maya' },
    signs: [more, water, allDone, happy, mum, sleep],
    suggestions: [
      {
        id: 'sug-demo-more',
        sign_id: 'sign-more',
        teacher_id: 'demo-teacher',
        teacher_name: 'Demo Teacher',
        meaning: 'More, please',
        context: 'At snack time, when asking for another piece.',
        note: 'Maya’s family often say “more please” when she taps the table twice.',
        status: 'pending',
        created_at: ago(0, 3),
        reviewed_at: null,
      },
      {
        id: 'sug-demo-mum',
        sign_id: 'sign-mum',
        teacher_id: 'demo-teacher',
        teacher_name: 'Demo Teacher',
        meaning: 'Mummy',
        context: '',
        note: 'I wondered about this wording after seeing it used at pick-up.',
        status: 'rejected',
        created_at: ago(2),
        reviewed_at: ago(1),
      },
    ],
  }
}
