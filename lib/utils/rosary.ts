import prayers from '@/data/prayers.json'
import type { Prayer } from '@/lib/types'

export type RosarySet = 'Joyful' | 'Sorrowful' | 'Glorious' | 'Luminous'

export type Mystery = { title: string; meditation: string; scriptureRef?: string; fruit?: string }

// Meditations are our own; the fruit of each mystery is the traditional one.
const sets: Record<RosarySet, Mystery[]> = {
  Joyful: [
    {
      title: 'The Annunciation',
      meditation:
        'Mary hears the angel and says yes before she understands everything. Ask for the grace to say yes to God today.',
      scriptureRef: 'Lk 1:26-38',
      fruit: 'Humility',
    },
    {
      title: 'The Visitation',
      meditation:
        'Carrying Christ, Mary hurries to serve her cousin, and John leaps for joy. Bring Christ to someone who needs help.',
      scriptureRef: 'Lk 1:39-56',
      fruit: 'Love of neighbor',
    },
    {
      title: 'The Nativity',
      meditation:
        'The Son of God is laid in a manger. God comes close in poverty and in small things.',
      scriptureRef: 'Lk 2:1-20',
      fruit: 'Poverty of spirit',
    },
    {
      title: 'The Presentation',
      meditation:
        'Mary and Joseph keep the law and offer Jesus to the Father; Simeon sees the salvation he waited for.',
      scriptureRef: 'Lk 2:22-38',
      fruit: 'Obedience',
    },
    {
      title: 'The Finding in the Temple',
      meditation:
        'After three days of searching, they find Jesus in his Father’s house. Seek him there when he seems lost.',
      scriptureRef: 'Lk 2:41-52',
      fruit: 'Piety',
    },
  ],
  Sorrowful: [
    {
      title: 'The Agony in the Garden',
      meditation:
        'Jesus prays, “not my will but yours,” while his friends sleep. Stay awake with him one hour.',
      scriptureRef: 'Mt 26:36-46',
      fruit: 'Conformity to God’s will',
    },
    {
      title: 'The Scourging at the Pillar',
      meditation: 'He bears the blows in silence; by his wounds we are healed.',
      scriptureRef: 'Jn 19:1',
      fruit: 'Purity',
    },
    {
      title: 'The Crowning with Thorns',
      meditation:
        'The King of kings is mocked with a crown of thorns. Offer him the pride that wants to be admired.',
      scriptureRef: 'Mt 27:27-31',
      fruit: 'Courage',
    },
    {
      title: 'The Carrying of the Cross',
      meditation:
        'Jesus falls and rises again; Simon helps him carry the cross. Take up today’s cross and follow.',
      scriptureRef: 'Lk 23:26-32',
      fruit: 'Patience',
    },
    {
      title: 'The Crucifixion',
      meditation:
        'Jesus forgives his executioners and gives us his Mother. Love goes all the way to the end.',
      scriptureRef: 'Lk 23:33-49',
      fruit: 'Perseverance',
    },
  ],
  Glorious: [
    {
      title: 'The Resurrection',
      meditation: 'The tomb is empty: death does not have the last word. Live today in that hope.',
      scriptureRef: 'Mt 28:1-10',
      fruit: 'Faith',
    },
    {
      title: 'The Ascension',
      meditation: 'Jesus returns to the Father and sends his disciples out. Our home is with him.',
      scriptureRef: 'Acts 1:6-11',
      fruit: 'Hope',
    },
    {
      title: 'The Descent of the Holy Spirit',
      meditation:
        'With Mary in the upper room, the frightened apostles receive the Spirit and go out to preach.',
      scriptureRef: 'Acts 2:1-13',
      fruit: 'Love of God',
    },
    {
      title: 'The Assumption of Mary',
      meditation:
        'Mary is taken body and soul into heaven: what God promises us, he has done for her.',
      scriptureRef: 'Lk 1:46-55',
      fruit: 'Grace of a happy death',
    },
    {
      title: 'The Coronation of Mary',
      meditation:
        'The Mother of the King is crowned Queen of heaven and earth. She prays for us still.',
      scriptureRef: 'Rev 12:1',
      fruit: 'Trust in Mary’s intercession',
    },
  ],
  Luminous: [
    {
      title: 'The Baptism in the Jordan',
      meditation:
        'The Father calls Jesus his beloved Son. In baptism we too are his beloved children.',
      scriptureRef: 'Mt 3:13-17',
      fruit: 'Openness to the Holy Spirit',
    },
    {
      title: 'The Wedding at Cana',
      meditation:
        'Mary notices what is missing and tells the servants, “Do whatever he tells you.”',
      scriptureRef: 'Jn 2:1-12',
      fruit: 'To Jesus through Mary',
    },
    {
      title: 'The Proclamation of the Kingdom',
      meditation:
        'Jesus calls everyone to repent and believe the good news. Turn back to him today.',
      scriptureRef: 'Mk 1:14-15',
      fruit: 'Repentance',
    },
    {
      title: 'The Transfiguration',
      meditation: 'On the mountain the disciples see his glory and hear, “Listen to him.”',
      scriptureRef: 'Lk 9:28-36',
      fruit: 'Desire for holiness',
    },
    {
      title: 'The Institution of the Eucharist',
      meditation:
        'At the Last Supper Jesus gives himself as food: “This is my body, given for you.”',
      scriptureRef: 'Lk 22:14-20',
      fruit: 'Adoration',
    },
  ],
}

/**
 * The usual weekly cycle. With a season given, Sundays follow the custom of
 * praying the Joyful mysteries in Advent and Christmas and the Sorrowful in Lent.
 * The Octave of Christmas (Dec 25 – Jan 1) is Joyful every day.
 */
export function rosarySetForDate(d: Date, season?: string): RosarySet {
  const month = d.getMonth() + 1
  if ((month === 12 && d.getDate() >= 25) || (month === 1 && d.getDate() === 1)) return 'Joyful'
  const day = d.getDay() // 0 Sun - 6 Sat
  switch (day) {
    case 0:
      if (season === 'Advent' || season === 'Christmas') return 'Joyful'
      if (season === 'Lent') return 'Sorrowful'
      return 'Glorious'
    case 1:
      return 'Joyful'
    case 2:
      return 'Sorrowful'
    case 3:
      return 'Glorious'
    case 4:
      return 'Luminous'
    case 5:
      return 'Sorrowful'
    case 6:
    default:
      return 'Joyful'
  }
}

export function rosaryForDate(d: Date, season?: string) {
  const set = rosarySetForDate(d, season)
  return { set, items: sets[set] }
}

// Backward-compatible alias used by pages and API
export function mysteriesForDate(d: Date, season?: string) {
  return rosaryForDate(d, season)
}

export const ROSARY_SETS: RosarySet[] = ['Joyful', 'Luminous', 'Sorrowful', 'Glorious']

/** "joyful" in a URL → "Joyful"; null for anything else. */
export function rosarySetFromSlug(slug: string): RosarySet | null {
  return ROSARY_SETS.find((s) => s.toLowerCase() === slug) ?? null
}

/** The public-domain prayers of the Rosary (data/prayers.json). */
export const ROSARY_PRAYERS = prayers.rosary satisfies Record<string, Prayer>

const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth']

export type RosaryStep = {
  id: string
  title: string
  mystery?: Mystery
  /** The prayers of the step, in order. */
  prayers: Prayer[]
  /** Hail Marys counted on the beads in this step (3 to open, 10 in a decade). */
  beads: number
  /** What the beads are offered for, if anything. */
  beadsNote?: string
}

/**
 * The Rosary as seven steps: the opening prayers, the five decades, and the closing.
 * Each decade is an Our Father, ten Hail Marys, the Glory Be and the Fatima Prayer.
 */
export function rosarySteps(set: RosarySet): RosaryStep[] {
  const p = ROSARY_PRAYERS
  return [
    {
      id: 'opening',
      title: 'Opening prayers',
      prayers: [p.signOfTheCross, p.creed, p.ourFather, p.hailMary, p.gloryBe],
      beads: 3,
      beadsNote: 'Three Hail Marys, for an increase of faith, hope and charity.',
    },
    ...sets[set].map((mystery, i) => ({
      id: `decade-${i + 1}`,
      title: `${ORDINAL[i]} ${set} Mystery: ${mystery.title}`,
      mystery,
      prayers: [p.ourFather, p.hailMary, p.gloryBe, p.fatima],
      beads: 10,
    })),
    {
      id: 'closing',
      title: 'Closing prayers',
      prayers: [p.hailHolyQueen, p.closing, p.signOfTheCross],
      beads: 0,
    },
  ]
}
