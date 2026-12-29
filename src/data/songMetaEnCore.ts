import type { SongEnglishSourceMap } from './songMetaEnTypes';

/**
 * Pure English metadata for the 95 baseline songs in `songDetails.ts`
 * (9 beginner + 41 classical + 45 pop). Zero CJK characters allowed.
 */
export const SONG_META_EN_CORE: SongEnglishSourceMap = {
  // ===== Beginner & Folk (9) =====
  'jingle-bells': {
    techniqueFocus: ['Hand coordination', 'Repeated notes', 'Alberti bass', 'Dynamics'],
    eraOrStyle: '19th-Century American Song · Holiday Classic',
    year: '1857',
    originalLang: 'English',
    catalogOpus: '1857 First Edition',
    detailedIntro:
      'Jingle Bells is a song by the American composer James Lord Pierpont, published in 1857 under the title The One Horse Open Sleigh.\n\nIn 1965 the Gemini 6 astronauts played it in orbit on a harmonica and sleigh bells.',
    practiceTips: [
      'The chorus opens with two groups of three repeated E notes, then E, G, C, D, E. Sing that phrase first, then play it hands apart.',
      'Take the tempo down to half speed and learn the chorus one hand at a time before joining. Return to full speed only once it feels steady.',
    ],
  },
  'happy-birthday': {
    techniqueFocus: ['Pickup beat', '3/4 waltz feel', 'Octave leaps', 'Pedaling'],
    eraOrStyle: '19th-Century Song · 3/4 Lyrical Arrangement',
    year: '1893',
    originalLang: 'English',
    catalogOpus: 'From "Song Stories for the Kindergarten" (1893)',
    detailedIntro:
      'Happy Birthday began as the melody of Good Morning to All, written by the American sisters Mildred and Patty Hill and published in 1893.\n\nIt was later paired with birthday words and became the most widely sung celebration song.',
    practiceTips: [
      'The piece starts on a pickup. Sing the first two notes, then let the downbeat of the next bar carry the weight.',
      'The third phrase begins with an upward octave leap. Practice landing that high note on its own before playing the whole phrase.',
    ],
  },
  'happy-new-year': {
    techniqueFocus: ['3/4 pulse', 'Double notes', 'Phrasing', 'Dynamic build'],
    eraOrStyle: 'Traditional Festive Song · 3/4 Miniature',
    year: '19th century',
    originalLang: 'English',
    catalogOpus: 'Traditional Triple-Meter Carol',
    detailedIntro:
      'Happy New Year is a traditional greeting song for the new year, in a lilting three-beat meter with a simple, singable tune.\n\nThe piano version plays it twice: first over soft broken chords, then with thirds and sixths in the right hand.',
    practiceTips: [
      'Count strong-weak-weak and play the melody alone first. Then let the left-hand broken chords follow it softly.',
      'In the second pass, play the top and bottom notes of each third or sixth separately, then together. Build from mp toward f.',
    ],
  },
  'ode-to-joy': {
    techniqueFocus: ['Stepwise legato', 'Thumb crossing', 'Dynamic layering', 'Sixths'],
    eraOrStyle: 'Late Classical · Symphony Theme Piano Arrangement',
    year: '1824',
    originalLang: 'German',
    catalogOpus: 'Op. 125 (Symphony No. 9, 4th Mvt.)',
    detailedIntro:
      'The Ode to Joy theme comes from the choral finale of Beethoven\'s Symphony No. 9, Op. 125, which sets a poem by Friedrich Schiller.\n\nThe symphony premiered in 1824, and the theme enters quietly in the low strings before more voices join.',
    practiceTips: [
      'The tune moves almost entirely by step, with a few repeated notes. Sing it first, then play it with the same smooth connection.',
      'The dynamics grow from mp to ff across the repeats. Save your volume so each pass sounds fuller than the last.',
    ],
  },
  'two-tigers': {
    techniqueFocus: ['Hand relay', 'Two-voice canon', 'Listening balance', 'Rhythm'],
    eraOrStyle: 'Traditional French Folk Song · Introductory Canon',
    year: 'c. 1780',
    originalLang: 'French',
    catalogOpus: '18th-Century French Round',
    detailedIntro:
      'Two Tigers uses the tune of Frère Jacques, a traditional French round, with Chinese words added later.\n\nMahler turned the tune into a minor-key funeral march in the third movement of his First Symphony.',
    practiceTips: [
      'In the first eight bars the hands take turns with the melody. Practice each hand alone, then keep the line unbroken at each handover.',
      'The second half is a canon with the second voice entering two bars late. Learn that voice alone before putting the hands together.',
    ],
  },
  greensleeves: {
    techniqueFocus: ['Singing legato', 'Dotted rhythms', 'Accidentals', 'Gentle pedal'],
    eraOrStyle: 'Renaissance · Traditional English Folk Ballad',
    year: 'c. 1580',
    originalLang: 'English',
    catalogOpus: 'Traditional English Air (c. 1580)',
    detailedIntro:
      'Registered in London in 1580, "Greensleeves" is an old English traditional melody also sung as "What Child Is This."\n\nIn swaying triple time, its natural and harmonic minor colors create a wistful Renaissance mood suited to expressive legato.',
    practiceTips: [
      'Use close finger legato in the right hand so long triple-meter phrases sing smoothly.',
      'Bring out the raised leading-tone moments where the tune shifts from natural to harmonic minor.',
    ],
  },
  'carol-of-the-bells': {
    techniqueFocus: ['Four-note ostinato', 'Downbeat accent', 'Dynamic swell', 'Stamina'],
    eraOrStyle: 'Early 20th-Century Eastern European Carol · Polyphonic Miniature',
    year: '1916',
    originalLang: 'Ukrainian',
    catalogOpus: 'Mykola Leontovych Choral Arrangement (1916)',
    detailedIntro:
      'Based on Mykola Leontovych\'s 1916 setting of "Shchedryk" with 1936 English lyrics by Peter Wilhousky, "Carol of the Bells" rings brightly.\n\nA hypnotic four-note F–E–F–D ostinato repeats throughout as layered voices swell from a hush to a festive crest.',
    practiceTips: [
      'Keep the repeating F–E–F–D motif crisp and steady like chimes without rushing ahead.',
      'Build dynamics gradually as new voices enter so the climax keeps plenty of headroom.',
    ],
  },
  'bella-ciao': {
    techniqueFocus: ['March pulse', 'Syncopated chords', 'Dynamic drive', 'Articulation'],
    eraOrStyle: 'Italian Folk Song · Narrative March',
    year: '1943–1945 (Modern Lyric)',
    originalLang: 'Italian',
    catalogOpus: 'Traditional Italian Folk / Partisan Song',
    detailedIntro:
      'Rooted in northern Italian folk song and reborn as a World War II partisan anthem, "Bella Ciao" carries unmistakable drive.\n\nWith a crisp four-beat pulse and firm chordal accompaniment, it builds steadily from a quiet opening into an impassioned chorus.',
    practiceTips: [
      'Articulate the syncopated melody rhythms sharply against the steady left-hand chord pulse.',
      'Hold back dynamically in the opening verse so the full-voiced chorus lands with impact.',
    ],
  },
  'twinkle-variations': {
    techniqueFocus: ['Sixteenth-note runs', 'Alberti & arpeggios', 'Key change (C minor)', 'Style contrast'],
    eraOrStyle: 'Classical · Theme and Variations',
    year: '1781–1782',
    originalLang: 'French',
    catalogOpus: 'K. 265 / 300e (C Major)',
    detailedIntro:
      'Composed in Vienna around 1781, Mozart\'s 12 Variations on "Ah! vous dirai-je, maman" (K. 265) turns a nursery tune into a Classical tour.\n\nFrom a naive theme, Mozart spins sixteenth runs, arpeggios, double thirds, syncopations, a minor-key eighth variation, and a bright finale.',
    practiceTips: [
      'Choose an unhurried tempo for the opening theme so the faster rhythmic subdivisions stay grounded.',
      'Soften your touch for Variation 8 in C minor to highlight its plaintive contrast.',
      'Isolate the double-third and rapid sixteenth-note variations slowly for clean Classical clarity.',
    ],
  },

  // ===== Classical, Romantic, Baroque, Impressionist & Ragtime (41) =====
  'minuet-in-g': {
    techniqueFocus: ['Independent voices', 'Baroque phrasing', 'Minimal pedal', '3/4 elegance'],
    eraOrStyle: 'Baroque · Court Dance Miniature',
    year: '1725',
    originalLang: 'German',
    catalogOpus: 'BWV Anh. 114 (by Christian Petzold)',
    detailedIntro:
      'From the 1725 Anna Magdalena Bach Notebook, the Minuet in G Major (BWV Anh.114) was composed by Christian Petzold.\n\nIts symmetrical A-B binary form pairs two independent, singing lines that sparkle cleanly with almost no pedal.',
    practiceTips: [
      'Practice both hands separately as singing lines so the left hand dialogues as an equal voice.',
      'Use minimal or no pedal, letting crisp finger articulation shape the graceful triple-time dance.',
    ],
  },
  'canon-george-winston': {
    techniqueFocus: ['Open-tenth voicings', 'Progressive C-major variations', 'Deep-bass contrast', 'Repeated-note coda'],
    eraOrStyle: 'Modern New Age · Solo Piano Variations',
    year: '1982',
    originalLang: 'English',
    catalogOpus: 'From George Winston\'s album "December" (1982)',
    detailedIntro:
      'Recorded by American New Age pianist George Winston on his 1982 album "December"—and later popularized across Asia by the 2001 film "My Sassy Girl"—this 93-measure solo piano arrangement reimagines Pachelbel\'s Baroque classic.\n\nUnlike Pachelbel\'s D-major three-voice contrapuntal original, Winston sets the piece in natural C major (C–G–Am–Em–F–C–F–G), trading strict canonic imitation for open-fifth and tenth chordal openings, lush octave voicings, flowing sixteenth-note arpeggios, a hushed deep-bass breakdown at measure 49, and the signature shimmering sixteenth-note repeated-pitch coda.',
    practiceTips: [
      'Let the opening eight bars breathe across wide open-tenth voicings, changing the damper pedal cleanly every two beats.',
      'Drop suddenly to piano at measure 49 when the bass plunges into the low octave so the subsequent climb regains headroom.',
      'Keep the right wrist loose during the repeated-note sixteenth-note coda (measures 85–92) so the rising left-hand arpeggios stay clear.',
    ],
  },
  'canon-in-d': {
    techniqueFocus: ['Ground-bass stability', 'Subdivision shifts', 'Voicing', 'Pedaling'],
    eraOrStyle: 'Baroque · Ground Bass & Canon',
    year: 'c. 1680',
    originalLang: 'German',
    catalogOpus: 'P. 37 / T. 337',
    detailedIntro:
      'Written by Johann Pachelbel around 1680 for three violins and continuo, "Canon in D" grows over an eight-chord ground bass.\n\nTracking D–A–Bm–F♯m–G–D–G–A, the solo piano score rises smoothly from calm half notes into flowing eighths and exuberant sixteenth runs.',
    practiceTips: [
      'Keep the recurring eight-chord bass loop steady and unobtrusive as upper textures thicken.',
      'Anchor one unified pulse across the transitions from half notes into eighth and sixteenth runs.',
    ],
  },
  'mariage-damour': {
    techniqueFocus: ['Expressive rubato', 'Wide arpeggios', 'G-minor flats', 'Clean pedal'],
    eraOrStyle: 'Modern New Age · French Romantic Light Piano',
    year: '1979',
    originalLang: 'French',
    catalogOpus: 'Paul de Senneville (1978) / Richard Clayderman (1979)',
    detailedIntro:
      'Composed by Paul de Senneville in 1978 and premiered and recorded by Richard Clayderman in 1979—not Chopin—"Mariage d\'Amour" radiates French lyricism.\n\nThis classic 1979 Richard Clayderman edition in G minor (1,084 notes, 72 BPM, approx. 02:53) preserves 31 mixed-meter transitions across 4/4, 3/4, 7/8, 6/8, 12/8, and 9/8 bars, spanning the delicate intro, swaying chorus, modulation bridge, and reflective coda.',
    practiceTips: [
      'Keep the swaying left-hand arpeggios fluid and understated beneath the singing right-hand melody.',
      'Breathe naturally through the modulation bridge and clear the pedal cleanly on each chord change.',
    ],
  },
  'mariage-damour-george-davidson': {
    techniqueFocus: ['Expressive turns', 'Wide arpeggios', '5/4 transitions', 'Clean pedal'],
    eraOrStyle: 'Modern New Age · Romantic Extended Piano Arrangement',
    year: '1978',
    originalLang: 'French',
    catalogOpus: 'Paul de Senneville / George Davidson',
    detailedIntro:
      'Originally composed by Paul de Senneville in 1978 and premiered by Richard Clayderman in 1979, "Mariage d\'Amour" is frequently misattributed online as Chopin\'s "Spring Waltz." One of the most widely shared piano recordings is the lyrical extended arrangement performed by George Davidson.\n\nCompared with Clayderman\'s concise 1979 original, this George Davidson edition expands the piece to 83 measures and 1,623 notes at 100 BPM. It adds expressive ornamental turns, sweeping high-register arpeggios, an elongated coda, and flowing 5/4, 3/4, and 7/8 bar transitions while staying in G minor.',
    practiceTips: [
      'Let the 5/4 phrase extensions breathe naturally into the next C3 bass arrival rather than rushing the barline.',
      'Keep the wrist supple on ornamental turns and high-register arpeggios, refreshing the sustain pedal cleanly on each bass root change.',
    ],
  },
  'fur-elise': {
    techniqueFocus: ['Rondo contrast', '3/8 pulse', 'Rapid arpeggios', 'Pedal clarity'],
    eraOrStyle: 'Classical · Piano Bagatelle (Rondo)',
    year: '1810',
    originalLang: 'German',
    catalogOpus: 'WoO 59',
    detailedIntro:
      'Beethoven\'s Für Elise (WoO 59) is a short A-minor piano piece written around 1810 and first published in 1867, long after his death.\n\nIt is a rondo: the rocking E–D♯–E theme keeps returning between two contrasting episodes.',
    practiceTips: [
      'Play the opening E–D♯–E–D♯–E–B–D–C–A very softly, as one sung phrase, then add the left-hand A arpeggio.',
      'In the C episode the left hand hammers a low A; keep it quiet so the right hand can build above it.',
    ],
  },
  'turkish-march': {
    techniqueFocus: ['Crisp grace notes', 'Pearlish sixteenths', 'Light pedal', 'Octave agility'],
    eraOrStyle: 'Classical · Sonata Rondo Finale',
    year: 'c. 1783',
    originalLang: 'German / Italian',
    catalogOpus: 'K. 331 / 300i (3rd Mvt.)',
    detailedIntro:
      'The Turkish March is the finale of Mozart\'s Piano Sonata No. 11 in A major, K. 331, written around 1783.\n\nIts title, Alla Turca, nods to the Ottoman military bands then fashionable in Vienna. A minor theme alternates with brighter A-major episodes over drum-like bass chords.',
    practiceTips: [
      'Fold the quick little notes at the start of the theme into one wrist motion with the note that follows; start slowly.',
      'Keep the left-hand chords short and light while the right hand sings a connected line; listen to both touches.',
    ],
  },
  'moonlight-sonata': {
    techniqueFocus: ['Three-voice balance', 'Whisper triplets', 'Fourth/fifth-finger legato', 'Half-pedaling'],
    eraOrStyle: 'Classical-to-Romantic Transition · Fantasy Sonata',
    year: '1801',
    originalLang: 'German / Italian',
    catalogOpus: 'Op. 27 No. 2 (1st Mvt.)',
    detailedIntro:
      'The first movement of Beethoven\'s Moonlight Sonata, Op. 27 No. 2, dates from 1801 and is marked "Quasi una fantasia".\n\nThe nickname came after his death, when the critic Ludwig Rellstab compared the music to moonlight on Lake Lucerne. Nearly unbroken triplets carry a low, slow melody throughout.',
    practiceTips: [
      'Practise the steady triplet accompaniment alone, very soft and even, before laying the melody on top.',
      'Make the dotted melody notes stand out one level above the triplets; count triplets silently so they do not rush you.',
    ],
  },
  'moonlight-sonata-3rd': {
    techniqueFocus: ['Explosive arpeggios', 'Forearm weight', 'Trills & speed', 'Inner-voice pulse'],
    eraOrStyle: 'Late Classical / Early Romantic · Dramatic Finale',
    year: '1801',
    originalLang: 'German / Italian',
    catalogOpus: 'Op. 27 No. 2 (3rd Mvt.)',
    detailedIntro:
      'The finale of Beethoven\'s Moonlight Sonata, Op. 27 No. 2, is marked Presto agitato.\n\nA rising right-hand arpeggio is followed by two forceful chords, and the music then surges on in C♯ minor. It is the most demanding movement of the sonata.',
    practiceTips: [
      'Rehearse the two heavy chords after the opening arpeggio on their own for weight and evenness, then rejoin the run.',
      'Practise the dense passagework at moderate speed in short spans, from one accent to the next, then link the spans.',
    ],
  },
  'chopin-nocturne': {
    techniqueFocus: ['Bel canto legato', '12/8 accompaniment', 'Expressive rubato', 'Ornamental runs'],
    eraOrStyle: 'Romantic · Salon Piano Nocturne',
    year: '1830–1832',
    originalLang: 'French',
    catalogOpus: 'Op. 9 No. 2',
    detailedIntro:
      'Chopin\'s Nocturne in E♭ major, Op. 9 No. 2, was written between 1830 and 1832 and remains one of his most-played nocturnes.\n\nA gently rocking left hand supports a singing melody that returns with fresh ornaments each time, closing with a cadenza-like flourish.',
    practiceTips: [
      'The left hand has one pulse per bar; get the rocking accompaniment natural alone before adding the melody.',
      'Learn each return of the theme as a plain skeleton first, then add the ornaments back one at a time.',
    ],
  },
  'pathetique-2nd': {
    techniqueFocus: ['Same-hand voicing', 'Ab-major warmth', 'Cantabile line', 'Triplet transition'],
    eraOrStyle: 'Classical · Lyrical Slow Rondo',
    year: '1798',
    originalLang: 'French / Italian',
    catalogOpus: 'Op. 13 (2nd Mvt.)',
    detailedIntro:
      'The second movement of Beethoven\'s Pathétique Sonata, Op. 13, is a slow Adagio cantabile in A♭ major, written in 1798.\n\nCast as a rondo, it sets a singing melody on top of a steady triplet accompaniment in the inner voices.',
    practiceTips: [
      'Sing the right-hand melody aloud first, find where each phrase breathes, then play it as one long line.',
      'Keep the inner triplet accompaniment a notch softer than the melody, and let it always sit underneath.',
    ],
  },
  'beethoven-symphony-5': {
    techniqueFocus: ['Motific punch', 'Full octaves', 'Dynamic extremes', 'Structural drive'],
    eraOrStyle: 'Classical-to-Romantic Transition · Symphony Transcription',
    year: '1804–1808',
    originalLang: 'German',
    catalogOpus: 'Op. 67 (1st Mvt. Piano Arrangement)',
    detailedIntro:
      'Beethoven\'s Symphony No. 5 in C minor, Op. 67, is heard here in a piano version of its first movement, marked Allegro con brio.\n\nThe movement grows from the four-note motif G–G–G–E♭, premiered in Vienna in 1808. His secretary Schindler reported that Beethoven likened it to fate knocking at the door.',
    practiceTips: [
      'Count the long note after the opening four-note motif in full; sing the pause first, then play it.',
      'The rhythm keeps returning, so decide each time whether it starts on the beat or as a pickup to keep the drive.',
    ],
  },
  'danse-villageoise': {
    techniqueFocus: ['D-major sharps', 'Buoyant 3/4 lilt', 'Light staccato', 'Phrase breath'],
    eraOrStyle: 'Classical · Austrian Country Dance',
    year: 'c. 1799',
    originalLang: 'French / German',
    catalogOpus: 'WoO 11 (Seven Ländler)',
    detailedIntro:
      'Danse Villageoise comes from Beethoven\'s Ländler set WoO 11, written around 1799, and is a bright triple-meter dance in D major.\n\nThe Ländler was an Austrian country dance and a forerunner of the Viennese waltz. The stress falls on the first beat of every bar.',
    practiceTips: [
      'Tap three beats first, with the first one strongest, then play with the same clear lift on each downbeat.',
      'Keep the staccato notes short and light and join the legato ones tightly, so the dance steps contrast.',
    ],
  },
  'chopin-nocturne-op9-1': {
    techniqueFocus: ['Polyrhythmic ornaments', 'Five-flat geography', 'Octave cantabile', '6/4 flow'],
    eraOrStyle: 'Romantic · Piano Nocturne',
    year: '1830–1832',
    originalLang: 'French',
    catalogOpus: 'Op. 9 No. 1',
    detailedIntro:
      'Chopin\'s Nocturne in B♭ minor, Op. 9 No. 1, opens his set of nocturnes and was written between 1830 and 1832, marked Larghetto.\n\nA wide, rolling left hand supports a freely ornamented melody. The middle section turns to D♭ major, then the opening returns and the piece closes on a major chord.',
    practiceTips: [
      'Do not rush the quick ornamental runs; slow them until every note is clear, then let them flow with elastic timing.',
      'Listen to the D♭ major middle section alone: the sound should be warmer and brighter than the opening.',
    ],
  },
  'chopin-nocturne-20': {
    techniqueFocus: ['Expressive pacing', 'Cantabile line', 'Syncopated middle', 'Feather-light scales'],
    eraOrStyle: 'Romantic · Lyrical Nocturne',
    year: '1830',
    originalLang: 'French / Italian',
    catalogOpus: 'Op. posth. / B. 49 (WN 37)',
    detailedIntro:
      'Chopin\'s Nocturne in C♯ minor, published after his death and often numbered 20, was written in 1830.\n\nIt is said to have been written for his sister Ludwika to practise, with echoes of his Second Piano Concerto. The film The Pianist also features the piece.',
    practiceTips: [
      'It is marked Lento con gran espressione: fix a tempo where you can count every beat, then relax the phrasing.',
      'Play the fast figures near the end lightly and evenly; split them into beat-sized groups and practise slowly.',
    ],
  },
  'chopin-prelude-4': {
    techniqueFocus: ['Chromatic chord voicing', 'Close-key legato', 'Subtle phrasing', 'Clean pedal shifts'],
    eraOrStyle: 'Romantic · Miniature Prelude',
    year: '1838–1839',
    originalLang: 'French',
    catalogOpus: 'Op. 28 No. 4',
    detailedIntro:
      'The Prelude in E minor is No. 4 of Chopin\'s 24 Preludes, Op. 28, written in 1838–1839 and only 25 bars long.\n\nThe right-hand melody hovers around a few notes while the left-hand chords sink step by step. It is said to have been played on the organ at Chopin\'s funeral.',
    practiceTips: [
      'The melody moves among a few neighbouring notes; sing it alone and find the peak and landing point of each phrase.',
      'Play the descending left-hand chords at one steady volume first, then listen to how the colour shifts with each change.',
    ],
  },
  'chopin-waltz-a-minor': {
    techniqueFocus: ['Waltz accompaniment', 'Graceful rubato', 'E7 arpeggio run', 'Simple polyphony'],
    eraOrStyle: 'Romantic · Salon Waltz',
    year: '1843–1848',
    originalLang: 'French',
    catalogOpus: 'Op. posth. / B. 150',
    detailedIntro:
      'Chopin\'s Waltz in A minor, B. 150, was published only after his death and is dated roughly 1843–1848.\n\nThis short waltz is built on a wistful A-minor melody in three-four time, and it is often a first taste of Chopin\'s waltz style.',
    practiceTips: [
      'The left hand goes bass–chord–chord: weight the first beat, let the other two fall lightly, then add the melody.',
      'Give the sighing descents a little give, easing at the phrase end before returning to the pulse, without dragging.',
    ],
  },
  'chopin-waltz-op64-2': {
    techniqueFocus: ['Character contrast', 'Fluid eighth-note runs', 'Enharmonic modulation', 'Wrist flexibility'],
    eraOrStyle: 'Romantic · Poetic Piano Waltz',
    year: '1847',
    originalLang: 'French',
    catalogOpus: 'Op. 64 No. 2',
    detailedIntro:
      'Chopin\'s Waltz in C♯ minor, Op. 64 No. 2, dates from 1847; the first waltz of the same set is the Minute Waltz.\n\nA reflective theme gives way to a Più mosso whirl of running eighth notes. The middle section moves to D♭ major with a warmer sound before the opening mood returns.',
    practiceTips: [
      'Practise the Più mosso eighth notes one bar at a time with a sense of direction, not equal weight on every note.',
      'In the D♭ major middle, keep the left-hand waltz pulse lighter and steadier so the right-hand tune can sing.',
    ],
  },
  'chopin-ballade-1': {
    techniqueFocus: ['Long-form pacing', '6/4 narrative pulse', 'Virtuosic chords', 'Coda stamina'],
    eraOrStyle: 'Romantic · Narrative Piano Ballade',
    year: '1831–1835',
    originalLang: 'French',
    catalogOpus: 'Op. 23',
    detailedIntro:
      'Chopin\'s Ballade No. 1 in G minor, Op. 23, was written between 1831 and 1835 and is the first of his four ballades.\n\nA slow Largo introduction leads into the main body, where two contrasting themes keep expanding until a Presto con fuoco coda closes the work.',
    practiceTips: [
      'In the Largo introduction, listen to how the harmony hangs, then let the first theme note set the tempo.',
      'Learn the two themes separately, then rehearse the transitions so each tempo change builds gradually.',
      'Practise the leaps of the Presto con fuoco coda slowly until the landing spots are secure, then speed up.',
    ],
  },
  'bach-prelude-1': {
    techniqueFocus: ['Evenness of tone', 'Harmonic listening', 'Legato control', 'Delicate pedal'],
    eraOrStyle: 'Baroque · Polyphonic Prelude',
    year: '1722',
    originalLang: 'German',
    catalogOpus: 'BWV 846',
    detailedIntro:
      'Prelude No. 1 in C major, BWV 846, opens Book I of Bach\'s Well-Tempered Clavier, compiled in 1722.\n\nIts 35 bars are spun almost entirely from one broken-chord pattern, so the harmony underneath is what changes. Gounod later set his Ave Maria melody above it.',
    practiceTips: [
      'The pattern repeats every bar, so first play only each bar\'s bass note and hear how the harmony moves.',
      'Keep the broken chords even in volume and shape the harmony with tiny finger differences, not sudden accents.',
    ],
  },
  'bach-prelude-2': {
    techniqueFocus: ['Finger velocity', 'Two-hand alignment', 'Relaxed wrist', 'Hidden melody lines'],
    eraOrStyle: 'Baroque · Toccata Prelude',
    year: '1722',
    originalLang: 'German',
    catalogOpus: 'BWV 847',
    detailedIntro:
      'Prelude No. 2 in C minor, BWV 847, is the second piece of Bach\'s Well-Tempered Clavier, Book I (1722), a toccata-like rush of sixteenth notes.\n\nBoth hands pass the running figure back and forth. Near the end it turns to Presto, settles into a slow Adagio, and finishes on a bright C major chord.',
    practiceTips: [
      'Practise the sixteenth-note flow bar by bar at a slow tempo, using the first note of each bar as a landing point.',
      'Rehearse the abrupt Presto-to-Adagio contrast on its own, then reconnect it with the fast section before it.',
    ],
  },
  'air-on-the-g-string': {
    techniqueFocus: ['Bow-like legato', 'Walking bass', 'Voice separation', 'Refined pedal'],
    eraOrStyle: 'Baroque · Orchestral Air Transcription',
    year: 'c. 1731',
    originalLang: 'French / German',
    catalogOpus: 'BWV 1068 (2nd Mvt.)',
    detailedIntro:
      'Air on the G String comes from the second movement of Bach\'s Orchestral Suite No. 3, BWV 1068, composed around 1731.\n\nIt got its name in 1871, when the violinist August Wilhelmj arranged it to be played on the violin\'s G string alone. Here a steady walking bass supports a long-breathed melody.',
    practiceTips: [
      'Make the left-hand bass walk like even footsteps; practise it alone until every step has the same volume.',
      'Join the long right-hand line with your ear: sing the full phrase silently first, then place the breaths.',
    ],
  },
  'toccata-and-fugue': {
    techniqueFocus: ['Dramatic pauses', 'Diminished-7th runs', 'Fugal voicing', 'Arm weight'],
    eraOrStyle: 'Baroque · Organ Transcription',
    year: 'c. 1704–1708',
    originalLang: 'German',
    catalogOpus: 'BWV 565',
    detailedIntro:
      'The Toccata and Fugue in D minor, BWV 565, is an organ work credited to Bach and thought to date from about 1704–1708.\n\nIt starts with the three notes A–G–A, runs on through fast scales and arpeggios, and then turns to a fugue. Disney\'s Fantasia used an orchestral version of it.',
    practiceTips: [
      'Count the long silence after the opening A–G–A in full and let the pause be part of the music.',
      'Find each fugue-subject entry: sing the subject alone first, then follow it as it passes between voices.',
    ],
  },
  'bach-g-minor': {
    techniqueFocus: ['High-density runs', 'Modern groove', 'Close-key speed', 'Shallow pedal'],
    eraOrStyle: 'Modern Classical Crossover · Viral Piano Solo',
    year: '2010',
    originalLang: 'English',
    catalogOpus: 'Luo Ni (2010, inspired by BWV 847)',
    detailedIntro:
      'G Minor Bach is a piano piece written in 2010 by the Chinese musician Luo Ni; despite its name, it is not by Bach.\n\nIt draws inspiration from Bach\'s C minor Prelude, BWV 847, and combines Baroque-style running figures with more modern harmony and rhythm.',
    practiceTips: [
      'Practise the left hand alone until it is as steady as a drumbeat, then add the right hand and hear who drives the rhythm.',
      'Split the fast right-hand figures into small groups, slow them down until the volume is even, then join them into phrases.',
    ],
  },
  'mozart-sonata-16': {
    techniqueFocus: ['Alberti balance', 'Clean C/G scales', 'Transparent touch', 'Light pedal'],
    eraOrStyle: 'Classical · Piano Sonata',
    year: '1788',
    originalLang: 'German / Italian',
    catalogOpus: 'K. 545 (1st Mvt.)',
    detailedIntro:
      'Piano Sonata No. 16 in C major, K. 545, was written by Mozart in 1788 and is known as the Sonata facile.\n\nMozart\'s own catalogue calls it a little sonata for beginners. The first movement, Allegro, pairs a clear theme with an even Alberti bass and runs of scales in the right hand.',
    practiceTips: [
      'Keep the Alberti bass even and quiet, like a soft background line that never competes with the right hand.',
      'Practise the right-hand scale runs slowly for evenness and ease the volume where phrases land on the bass.',
    ],
  },
  lacrimosa: {
    techniqueFocus: ['Chromatic crescendo', '12/8 tidal pulse', 'Chordal voicing', 'Resonant pedal'],
    eraOrStyle: 'Classical · Sacred Choral Transcription',
    year: '1791',
    originalLang: 'Latin',
    catalogOpus: 'K. 626 (transposed from D minor to A minor)',
    detailedIntro:
      'Lacrimosa is a movement of Mozart\'s Requiem, K. 626, written in 1791, the year he died, and left unfinished.\n\nIt is said he wrote only the first few bars before his pupil Süssmayr completed it. This piano version is in A minor (the original is D minor), with a rocking accompaniment under a sighing melody.',
    practiceTips: [
      'Play the accompaniment in groups of three, the first note slightly heavier, to get the gentle rocking motion.',
      'Let the sighing descents land softly and release at the end of each phrase instead of adding weight.',
    ],
  },
  'clair-de-lune': {
    techniqueFocus: ['Feather-soft voicing', 'Hazy pedaling', 'Layered arpeggios', 'Rubato phrasing'],
    eraOrStyle: 'Impressionist · Piano Suite Movement',
    year: '1890 (revised 1905)',
    originalLang: 'French',
    catalogOpus: 'Suite bergamasque, L. 75 (3rd Mvt.)',
    detailedIntro:
      'Clair de Lune is the third piece of Debussy\'s Suite bergamasque, begun around 1890 and published in 1905 after revision.\n\nIts title comes from a poem by Verlaine. Soft D♭ major harmony opens the piece, the Un poco mosso middle swells with rippling arpeggios, and the music then returns to quiet and fades.',
    practiceTips: [
      'Press the opening pianissimo with arm weight and set the softest level first, then grow it gradually to the first peak.',
      'Make the middle arpeggios flow like water: practise each group\'s rising and falling halves separately, then join them.',
    ],
  },
  'arabesque-no-1': {
    techniqueFocus: ['3-against-2 polyrhythm', 'E-major black keys', 'Graceful rubato', 'Pedal shimmer'],
    eraOrStyle: 'Early Impressionist · Lyrical Piano Miniature',
    year: '1888–1891',
    originalLang: 'French',
    catalogOpus: 'Deux Arabesques, L. 66 No. 1',
    detailedIntro:
      'Arabesque No. 1 is the first of Debussy\'s Two Arabesques, written between 1888 and 1891 and catalogued as L. 66.\n\nThe word refers to intertwining curves in decorative art. Here triplets in the right hand weave against duplets in the left, giving the music a light, flowing motion.',
    practiceTips: [
      'Tap the duplet pulse with one hand while the other plays the triplets, until three-against-two feels natural.',
      'Let the triplets flow like a breeze; avoid leaning on the first note of each group.',
    ],
  },
  'gymnopedie-no-1': {
    techniqueFocus: ['Spacious pacing', 'Soft chord landings', 'Minimalist voicing', 'Long decay'],
    eraOrStyle: 'French Modernist / Proto-Minimalism · Ambient Piano',
    year: '1888',
    originalLang: 'French',
    catalogOpus: 'Trois Gymnopédies, No. 1',
    detailedIntro:
      'Gymnopédie No. 1 was written by Erik Satie in 1888 and opens a set of three piano pieces of the same name.\n\nIt is marked Lent et douloureux (slow and painful). The left hand rocks between G major-seventh and D major-seventh chords under a sparse, simple melody.',
    practiceTips: [
      'Leave a clear gap between the left-hand bass and chord: let the bass lie lightly, then play the chord even softer.',
      'Listen to each sparse right-hand note as it hangs in the air; sing the line slowly before adding the left hand.',
    ],
  },
  'gnossienne-no-1': {
    techniqueFocus: ['Augmented-second color', 'Grace-note snap', 'Hypnotic left hand', 'Free phrasing'],
    eraOrStyle: 'French Modernist · Avant-Garde Miniature',
    year: '1890',
    originalLang: 'French',
    catalogOpus: 'Trois Gnossiennes, No. 1',
    detailedIntro:
      'Gnossienne No. 1 was written by Erik Satie in 1890 and belongs to his set of three Gnossiennes.\n\nThe score has no barlines or time signature, only a few French instructions in the margin. The melody circles slowly in an exotic-sounding scale whose augmented second stands out.',
    practiceTips: [
      'With no barlines, do not count a fixed metre; follow each phrase\'s rise and fall, and breathe at its end.',
      'Let the left hand alternate bass and chord like steady breathing, and hear the right-hand augmented second without hurrying.',
    ],
  },
  'liebestraum-no-3': {
    techniqueFocus: ['Inner-voice projection', 'Cascading cadenzas', 'Modulatory climax', 'Lush pedaling'],
    eraOrStyle: 'Romantic · Lyrical Virtuoso Nocturne',
    year: '1850',
    originalLang: 'German',
    catalogOpus: 'S. 541 No. 3',
    detailedIntro:
      'Liebestraum No. 3 is Liszt\'s 1850 piano piece based on his own song setting of Ferdinand Freiligrath\'s poem "O lieb, so lang du lieben kannst".\n\nIt opens with a singing melody in the middle register, passes through two cadenzas to a climax, and then ends in calm.',
    practiceTips: [
      'Send the middle-register melody out with arm weight; practise it alone and sing the direction of each long note.',
      'Do not let the cadenzas run away: split them into groups, make them even slowly, then let them flow as one line.',
    ],
  },
  'la-campanella': {
    techniqueFocus: ['Two-octave leaps', 'Repeated-note agility', 'Sparkling trills', 'Light bravura'],
    eraOrStyle: 'Romantic · Transcendental Virtuoso Étude',
    year: '1851',
    originalLang: 'Italian',
    catalogOpus: 'Grandes études de Paganini, S. 141 No. 3',
    detailedIntro:
      'La Campanella is the third of Liszt\'s Grandes études de Paganini, in the version he finalised in 1851.\n\nIts theme comes from the finale of Paganini\'s Violin Concerto No. 2 in B minor. Repeated high notes and wide leaps are its hallmark, sounding like a string of small bells.',
    practiceTips: [
      'Hear both ends of each big leap first, then move from the wrist rather than stretching the arm, until you land without looking.',
      'Keep the high repeated notes light and clean: slow down and play softer first, then recover the bell-like brightness.',
    ],
  },
  'schubert-serenade': {
    techniqueFocus: ['Guitar-like pulse', 'Echo voice balance', 'Triplet rubato', 'Clean pedaling'],
    eraOrStyle: 'Early Romantic · Art Song Transcription',
    year: '1828 (arr. Liszt 1838)',
    originalLang: 'German',
    catalogOpus: 'D. 957 No. 4 / S. 560 No. 7',
    detailedIntro:
      'Ständchen (Serenade) was originally a song from Schubert\'s Schwanengesang of 1828, set to words by Ludwig Rellstab.\n\nIn 1838 Liszt turned it into a piano solo, keeping the melody and the guitar-like accompaniment together on the keyboard.',
    practiceTips: [
      'Sing the top-voice melody alone first, then let the accompaniment sit behind it.',
      'Keep the guitar-like accompaniment light and even; deliberately play it softer so the melody always stays on top.',
    ],
  },
  'ave-maria': {
    techniqueFocus: ['Sustained cantabile', 'Soft sextuplets', 'Even wrist glide', 'Warm pedal'],
    eraOrStyle: 'Early Romantic · Lyrical Song Transcription',
    year: '1825',
    originalLang: 'German / Latin',
    catalogOpus: 'Op. 52 No. 6, D. 839',
    detailedIntro:
      'Ave Maria, D. 839, was written by Schubert in 1825 as "Ellens dritter Gesang", on a German translation of Walter Scott\'s poem The Lady of the Lake.\n\nThe Latin Ave Maria prayer was fitted to it later and became the best-known version. Flowing broken chords carry a slow melody in B♭ major.',
    practiceTips: [
      'Make the broken-chord accompaniment one smooth wave; practise it alone, slowly and very softly.',
      'Fill out the long melody notes with your ear: sing the phrase silently first, then place each breath.',
    ],
  },
  'swan-lake': {
    techniqueFocus: ['B-minor lyricism', 'Harp-like arpeggios', 'Dotted poise', 'Dynamic arc'],
    eraOrStyle: 'Romantic · Russian Ballet Theme Arrangement',
    year: '1875–1876',
    originalLang: 'Russian',
    catalogOpus: 'Op. 20 (Act II Main Theme)',
    detailedIntro:
      'The Swan Lake theme comes from Tchaikovsky\'s ballet of the same name, Op. 20, composed in 1875–1876.\n\nIt belongs to Act II, where the oboe plays the melody over harp arpeggios; this piano version keeps the slow B-minor tune and its rolling accompaniment.',
    practiceTips: [
      'Shape the right hand like an oboe: begin softly and let the volume rise gradually with each phrase.',
      'Play the left hand like harp arpeggios from low to high; practise slowly until each wave has the same level.',
    ],
  },
  'waltz-of-the-flowers': {
    techniqueFocus: ['Grand waltz lift', 'Chord voicing', 'Left-hand leaps', 'D-major sparkle'],
    eraOrStyle: 'Late Romantic · Ballet Waltz Arrangement',
    year: '1892',
    originalLang: 'Russian',
    catalogOpus: 'The Nutcracker, Op. 71',
    detailedIntro:
      'Tchaikovsky wrote the Waltz of the Flowers for Act II of his ballet The Nutcracker, Op. 71 (1892).\n\nIn the orchestral original a harp flourish leads into a D-major waltz theme played by horns. Several themes alternate and return across this long three-beat dance.',
    practiceTips: [
      'The weight falls on the first beat: practise the left-hand bass–chord–chord alone, steady and light, like dance steps.',
      'Imagine horns singing the theme over strings: join the right-hand melody into long lines and keep the left-hand chords light.',
    ],
  },
  'sugar-plum-fairy': {
    techniqueFocus: ['Crisp staccato', 'Pizzicato bass', 'Light runs', 'Minimal pedal'],
    eraOrStyle: 'Late Romantic · Fantasy Ballet Miniature',
    year: '1892',
    originalLang: 'Russian',
    catalogOpus: 'The Nutcracker, Op. 71',
    detailedIntro:
      'Dance of the Sugar Plum Fairy comes from Tchaikovsky\'s ballet The Nutcracker (1892), where the celesta plays the leading role.\n\nTchaikovsky came across the new instrument in Paris in 1891 and quietly arranged to take one back to Russia for this dance. Its glassy tone falls like small beads.',
    practiceTips: [
      'The celesta sounds in points: lift the right-hand fingertips quickly so each note is a small bead, not a joined line.',
      'Keep the left-hand accompaniment softer than the melody; start almost inaudible and add just enough to support the tune.',
    ],
  },
  'hungarian-dance-5': {
    techniqueFocus: ['Tempo contrasts', 'Syncopated snap', 'Tight bass jumps', 'Dynamic drama'],
    eraOrStyle: 'Romantic · Hungarian Folk-Style Dance',
    year: '1869',
    originalLang: 'German',
    catalogOpus: 'WoO 1 No. 5 (solo arr. in G minor)',
    detailedIntro:
      'Brahms\'s Hungarian Dance No. 5 draws on Hungarian Gypsy-style dance tunes and belongs to the first set, published in 1869.\n\nAs a young man he toured with the Hungarian violinist Ede Reményi and was captivated by this music. The tempo keeps shifting between brooding sighs and wild rushes.',
    practiceTips: [
      'Sing each sudden slowing and each snap back to tempo in your head first; practise the sections separately, then the switches.',
      'Stretch the brooding slow phrases and linger at their ends, then return to the fast tempo immediately and cleanly.',
    ],
  },
  'flight-of-the-bumblebee': {
    techniqueFocus: ['Chromatic fingering', 'Close-key agility', 'Relaxed forearm', 'Metric accents'],
    eraOrStyle: 'Late Romantic · Virtuoso Speed Showpiece',
    year: '1899–1900',
    originalLang: 'Russian',
    catalogOpus: 'The Tale of Tsar Saltan, Act III',
    detailedIntro:
      'Flight of the Bumblebee is the orchestral interlude from Act III of Rimsky-Korsakov\'s opera The Tale of Tsar Saltan, written in 1899–1900.\n\nIn the story an enchanted prince turns into a bumblebee and flies off. The music is an almost unbroken stream of chromatic notes, later transcribed for piano by Rachmaninoff and Cziffra among others.',
    practiceTips: [
      'Take the chromatic line one semitone at a time at a slow tempo, until every note is equally light, then speed up.',
      'The stream changes direction at its turns; mark each turn and prepare the wrist just before reaching it.',
    ],
  },
  passacaglia: {
    techniqueFocus: ['Ground-bass focus', 'Variation pacing', 'Texture building', 'Pedal layering'],
    eraOrStyle: 'Baroque Theme / Romantic Variation Arrangement',
    year: '1720 / 1894',
    originalLang: 'English / Italian',
    catalogOpus: 'HWV 432 (arr. Halvorsen; transposed to A minor)',
    detailedIntro:
      'Passacaglia is drawn from the final movement of Handel\'s Harpsichord Suite No. 7 in G minor, HWV 432, and became widely known through Johan Halvorsen\'s version.\n\nHandel\'s suite appeared in 1720; Halvorsen turned the movement into a string duet in 1894. A passacaglia builds variations over a repeating harmonic frame, growing denser as it goes. This piano version is in A minor.',
    practiceTips: [
      'Find the repeating harmonic frame in each cycle: play only bass and chords first, then add the upper figuration layer by layer.',
      'The variations get denser as they go, so hold back in volume to leave room for a final climax bigger than anything before.',
    ],
  },
  'hungarian-sonata': {
    techniqueFocus: ['High-register sparkle', 'Three-flat wrist arcs', 'Dramatic swells', 'Pedal shaping'],
    eraOrStyle: 'Modern New Age · Romantic Light Piano',
    year: '1997',
    originalLang: 'French',
    catalogOpus: 'Paul de Senneville (1997)',
    detailedIntro:
      'Hungarian Sonata is a 1997 piano piece by the French composer Paul de Senneville, who also wrote Mariage d\'amour.\n\nDespite the title it is a free-form romantic miniature in C minor, built on bright arpeggios high up and broken chords in the bass.',
    practiceTips: [
      'Keep the high-register arpeggios bright but not harsh: start at a low volume and let the shine grow gradually.',
      'Practise the left-hand broken chords alone and notice where the harmony changes, then add the right hand.',
    ],
  },
  'the-entertainer': {
    techniqueFocus: ['Relaxed ragtime pulse', 'Stride left-hand jumps', 'Syncopation', 'Dry articulation'],
    eraOrStyle: 'Ragtime · Early American Jazz Precursor',
    year: '1902',
    originalLang: 'English',
    catalogOpus: '1902 Ragtime Two-Step',
    detailedIntro:
      'The Entertainer is a piano piece published in 1902 by Scott Joplin, the King of Ragtime, subtitled A Ragtime Two-Step.\n\nThe 1973 film The Sting used it as its theme and brought it back into fashion. Joplin himself warned that ragtime should never be played fast. A steady left hand supports a syncopated right-hand tune.',
    practiceTips: [
      'Make the left-hand bass–chord alternation as steady as a metronome, then let the right hand pull against it.',
      'Play the right-hand syncopations against the steady left-hand pulse; go slowly by phrase and hear where each one lands.',
    ],
  },
  'maple-leaf-rag': {
    techniqueFocus: ['Ab-major stride leaps', 'Syncopated octaves', 'Sectional contrast', 'Steady groove'],
    eraOrStyle: 'Ragtime · Early American Jazz Classic',
    year: '1899',
    originalLang: 'English',
    catalogOpus: '1899 Classic Ragtime',
    detailedIntro:
      'Maple Leaf Rag is a piano piece by Scott Joplin, published in 1899 and named after the Maple Leaf Club in Sedalia, Missouri.\n\nIt is said to be the first piece of sheet music to sell a million copies, and it set the classic ragtime form AA–BB–A–CC–DD. The left hand leaps between bass notes and chords at a march tempo.',
    practiceTips: [
      'The left hand jumps between bass and high chord on every beat; practise it alone and watch the landing spots.',
      'Practise by sections of the AA–BB–A–CC–DD form, and change dynamics or touch on repeats so they differ.',
    ],
  },

  // ===== Mandopop Classics: Jay Chou (23), JJ Lin (16), Eason Chan (6) =====
  'bu-neng-shuo-de-mi-mi': {
    techniqueFocus: ['Delicate piano intro', 'Chorus layering', 'Syncopated melody', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Campus Ballad Rock',
    year: '2007',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Film OST "Secret" (2007)',
    detailedIntro:
      'Secret is the title song Jay Chou wrote for his own film Secret (2007).\n\nThis 89-bar piano version runs about five minutes. The right hand opens on a repeated C5 before settling to B4, and the left hand rests on G (G2+D3, G3) before dipping to F♯3. Dynamics range from p to f.',
    practiceTips: [
      'Shape the repeated opening C5s with small differences in weight and length; sing the rhythm first, then play it.',
      'The left-hand half-step drop from G3 to F♯3 turns the harmony; play it alone a few times and hear how it moves the right hand.',
    ],
  },
  'shi-jie-mo-ri': {
    techniqueFocus: ['Unhurried pacing', 'Pickup legato', 'Top-voice projection', 'Dynamic arc'],
    eraOrStyle: 'Mandopop · Slow Ballad',
    year: '2001',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'EP "Fantasy Plus" (first sung by SBDW, 1998)',
    detailedIntro:
      'End of the World is a Jay Chou composition on his 2001 EP Fantasy Plus, first recorded by another group in 1998.\n\nThe 72-bar piano version stays near the middle of the keyboard: the right hand moves in small steps around D4, C4+E4 and F♯4, over left-hand triads that start on G2+D3+G3 and move to C3+E3+G3.',
    practiceTips: [
      'Repeat the opening D4 with small differences each time, as if telling a story, before it rises to F♯4.',
      'Play the left-hand G2+D3+G3 triad full but not heavy, and ease the weight back as the right-hand phrase closes.',
    ],
  },
  'dong-feng-po': {
    techniqueFocus: ['Pentatonic phrasing', 'Gentle syncopation', 'Open textures', 'Subtle pedal'],
    eraOrStyle: 'Mandopop · Pentatonic R&B ("Zhongguo Feng")',
    year: '2003',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Yeh Hui-Mei" (2003)',
    detailedIntro:
      'Featured on Jay Chou\'s 2003 album Yeh Hui-Mei with lyrics by Vincent Fang, East Wind Breaks blends Chinese pentatonic lines with R&B warmth.\n\nRight-hand D4–A4–B4–E4 phrases evoke plucked traditional strings over gentle G2–D3–G3 accompaniment across 94 bars.',
    practiceTips: [
      'Play the opening pentatonic D4–A4–B4–E4 figure with light plucked clarity rather than heavy legato.',
      'Refresh the pedal cleanly on each of the 94 bar boundaries as fast ornamental fills enter over G2–D3–G3.',
    ],
  },
  'zui-chang-de-dian-ying': {
    techniqueFocus: ['E-major sharps', 'Long dynamic build', 'Sustained climax', 'Spacious pedal'],
    eraOrStyle: 'Mandopop · Cinematic Slow Ballad',
    year: '2007',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "On the Run" (2007)',
    detailedIntro:
      'Self-written by Jay Chou for his 2007 album On the Run, The Longest Movie builds patiently from a hushed monologue to a sweeping climax.\n\nRepeated E4+G♯4 and D4+G♯4 intervals float above a descending E2–D2–C♯2 bass line across 116 measures.',
    practiceTips: [
      'Bring out the descending inner line (E4–D4–C♯4) under the repeated G♯4 in the opening right-hand chords.',
      'Pace the dynamic arc from pp to mf across 116 bars so the final chorus lift carries full weight.',
    ],
  },
  'ban-dao-tie-he': {
    techniqueFocus: ['Ab-major flats', 'Crisp vs legato contrast', 'R&B syncopation', 'Relaxed wrist'],
    eraOrStyle: 'Mandopop · R&B Narrative Ballad',
    year: '2002',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Eight Dimensions" (2002)',
    detailedIntro:
      'Appearing on Jay Chou\'s 2002 album Eight Dimensions, Peninsula Ironbox blends breezy conversational rhythm with a warm R&B chorus.\n\nRight-hand figures dart between B♭4, G5, and E♭4 over syncopated E♭3–B♭3–D3 left-hand patterns across 85 bars.',
    practiceTips: [
      'Stay light on the wide opening right-hand leaps between B♭4–G5 and E♭4–F5 by rotating cleanly from the wrist.',
      'Keep the 145 pedal changes crisp across 85 measures so syncopated verse rhythms never blur.',
    ],
  },
  'fa-ru-xue': {
    techniqueFocus: ['B-major black keys', 'Crisp vs singing touch', 'Octave bass climax', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Classical Chinese-Style Ballad',
    year: '2005',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "November\'s Chopin" (2005)',
    detailedIntro:
      'Combining Vincent Fang\'s classical imagery with Jay Chou\'s pentatonic lyricism, Hair Like Snow stands out on 2005\'s November\'s Chopin.\n\nCrisp opening chords on C♯4+D♯4+B4 spark a zither-like shimmer before sweeping across 137 measures.',
    practiceTips: [
      'Roll smoothly out of the opening C♯4+D♯4+B4 chord into the bright F♯4–G♯4–B4–D♯5 line.',
      'Keep the 142 pedal changes tidy across 137 bars, preparing left-hand root shifts down to B2 and A♯2 early.',
    ],
  },
  'ye-qu': {
    techniqueFocus: ['Even intro ostinato', 'Syncopated verse', 'Bass-line clarity', 'Nocturnal tone'],
    eraOrStyle: 'Mandopop · Classical-Crossover Hip-Hop Ballad',
    year: '2005',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "November\'s Chopin" (2005)',
    detailedIntro:
      'Opening Jay Chou\'s 2005 album November\'s Chopin, Nocturne pairs a haunting looped accompaniment with poetic rhythmic phrasing.\n\nRepeated A♭5 calls float above sweeping F2–C3–F3–A♭3 and E♭2–C3–E♭3–G3 left-hand arpeggios throughout 81 measures.',
    practiceTips: [
      'Lock in the looping left-hand arpeggios (F2–C3–F3–A♭3, then E♭2–C3–E♭3–G3) evenly as the rhythmic anchor.',
      'Keep the repeated A♭5 notes expressive and feather the quick drop down to E♭4 before rebounding to G5.',
    ],
  },
  'kai-bu-liao-kou': {
    techniqueFocus: ['A-major sharps', 'R&B melodic turns', 'Wrist shifts', 'Dynamic arc'],
    eraOrStyle: 'Mandopop · R&B Slow Ballad',
    year: '2001',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Fantasy" (2001)',
    detailedIntro:
      'With lyrics by Vivian Hsu on Jay Chou\'s 2001 album Fantasy, Can\'t Speak captures shy longing through soaring melodic leaps.\n\nRight-hand phrases lift from C♯4+B4 toward C♯5 over descending A2, E2, and D2 bass octaves across 82 measures.',
    practiceTips: [
      'Keep the inner E4 soft beneath the C♯5–B4–G♯4 melody in the opening right-hand broken figure.',
      'Follow the descending bass octaves cleanly down to A1, refreshing the 149 pedal changes on every chord.',
    ],
  },
  'ge-qian': {
    techniqueFocus: ['F-major Bb control', 'Tidal dynamics', 'Octave support', 'Gentle releases'],
    eraOrStyle: 'Mandopop · Dramatic Slow Ballad',
    year: '2004',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Common Jasmin Orange" (2004)',
    detailedIntro:
      'Released on Jay Chou\'s 2004 album Common Jasmin Orange, Stranded rises from quiet regret to a heart-wrenching vocal summit.\n\nOpening right-hand intervals descend gently from A4+C5 through G4+B♭4 to G4+A4 above broad A2 and B♭2 bass figures.',
    practiceTips: [
      'Bring out the descending soprano line (C5–B♭4–A4) in the opening right-hand sixths and thirds.',
      'Keep the tone warm rather than harsh during the chorus ascents across the 60 measures.',
    ],
  },
  'ming-ming-jiu': {
    techniqueFocus: ['Smooth legato', 'Balanced chorus', 'A-major chords', 'Atmospheric pedal'],
    eraOrStyle: 'Mandopop · Brit-Pop Influenced Ballad',
    year: '2012',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Opus 12" (2012)',
    detailedIntro:
      'Featured on Jay Chou\'s 2012 album Opus 12 with lyrics by Vincent Fang, Obviously pairs cool coastal atmosphere with symmetrical phrasing.\n\nTreble tones step gently from E5 to F♯5 before settling into C♯4+A4 chords over smooth D3 and C♯3 bass shifts.',
    practiceTips: [
      'Shape the opening E5–F♯5–E5 phrase smoothly into the warm C♯4+A4 and F♯4+C♯5 intervals.',
      'Slow down the dense accompaniment runs (nearly seven notes per beat) across 60 Largo bars until completely even.',
    ],
  },
  'qing-tian': {
    techniqueFocus: ['Clean picked intro', 'G-major F#', 'Rock-ballad pulse', 'Gentle ritardando'],
    eraOrStyle: 'Mandopop · Campus Rock Ballad',
    year: '2003',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Yeh Hui-Mei" (2003)',
    detailedIntro:
      'From Jay Chou\'s 2003 album Yeh Hui-Mei, Sunny Day sparks instant recognition with its clean, acoustic-guitar-inspired intro.\n\nRight-hand chimes bounce between E4+G4 and D5 while the left-hand bass steps smoothly down from G3 through F♯3 and E3 to C3.',
    practiceTips: [
      'Keep the inner G4 light in the opening intro so E4, C4, and high D5 ring out like guitar strings.',
      'Voice the descending bass line (G3–F♯3–E3–C3) clearly and refresh the pedal across all 77 measures.',
    ],
  },
  'ai-zai-xi-yuan-qian': {
    techniqueFocus: ['Retro R&B groove', 'Light rhythmic touch', 'Chorus legato', 'Ab-major agility'],
    eraOrStyle: 'Mandopop · Retro R&B Groove',
    year: '2001',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Fantasy" (2001)',
    detailedIntro:
      'One of the standout hits from Jay Chou\'s 2001 Fantasy, Love Before AD pairs Vincent Fang\'s ancient-world lyrics with buoyant R&B groove.\n\nRepeated E♭4 pulses open the right hand over bouncy A♭2–E♭3–A♭3 bass figures across 61 crisp measures.',
    practiceTips: [
      'Give the repeated opening E♭4 notes a subtle rhythmic swing rather than flat mechanical strokes.',
      'Lift the pedal promptly around syncopated chorus jumps across the 61 bars to keep the groove tight.',
    ],
  },
  'tian-tian-de': {
    techniqueFocus: ['Buoyant staccato', 'E-major sharps', 'Short clean pedal', 'Playful accents'],
    eraOrStyle: 'Mandopop · Upbeat Campus Pop',
    year: '2007',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "On the Run" (2007)',
    detailedIntro:
      'Featured on Jay Chou\'s 2007 album On the Run with lyrics by Vincent Fang, Sweet sparkles with breezy campus charm.\n\nBright right-hand arches rise from E4 through B4 to E5 over buoyant E3 and A2+A3 accompaniment across 114 measures.',
    practiceTips: [
      'Pivot lightly across the opening E4–B4–E5–D♯5 leap so the melody lands cleanly on A4+C♯5.',
      'Keep the 174 pedal changes brief over 114 Allegretto bars to preserve a crisp, playful bounce.',
    ],
  },
  'jian-dan-ai': {
    techniqueFocus: ['White-key clarity', 'Syncopated bounce', 'Phrase energy', 'Light pedal'],
    eraOrStyle: 'Mandopop · Breezy Campus Rock',
    year: '2001',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Fantasy" (2001)',
    detailedIntro:
      'With lyrics by Vivian Hsu on Jay Chou\'s 2001 album Fantasy, Simple Love radiates sunny optimism and effortless charm.\n\nClean right-hand intervals skip from G4 to D5 and E4+D5 over open C3–G3 and G2–G3 patterns across 106 measures.',
    practiceTips: [
      'Keep the lower E4 and C4 touches gentle inside the opening G4–D5–C5 melody phrases.',
      'Play the C3–G3 and G2–G3 left-hand pulse lightly across all 106 bars to sustain the breezy feel.',
    ],
  },
  'suan-shen-me-nan-ren': {
    techniqueFocus: ['Db-major ergonomics', 'Verse-to-chorus swell', 'Octave bass', 'Pedal timing'],
    eraOrStyle: 'Mandopop · Emotional Ballad Rock',
    year: '2014',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Aiyo, Not Bad" (2014)',
    detailedIntro:
      'Self-written by Jay Chou for 2014\'s Aiyo, Not Bad, What Kind of Man turns raw regret into a sweeping 125-measure ballad.\n\nRight-hand phrases drift down F5–E♭5–D♭5 into warm E♭4+E♭5 intervals above a steady D♭3+A♭3 pulse.',
    practiceTips: [
      'Voice the upper melody clearly when the right hand opens into E♭4+E♭5 and F4+E♭5 spans.',
      'Use the natural hand arch on black keys over D♭3+A♭3 and clear the pedal cleanly on shifts to E♭2.',
    ],
  },
  'hong-chen-ke-zhan': {
    techniqueFocus: ['Pentatonic flow', 'C-major balance', 'Chorus legato', 'Arpeggio backing'],
    eraOrStyle: 'Mandopop · Wuxia Chinese-Style Ballad',
    year: '2012',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Opus 12" (2012)',
    detailedIntro:
      'Reuniting Jay Chou and Vincent Fang on 2012\'s Opus 12, Mundane Inn evokes a sweeping martial-arts romance in pentatonic colors.\n\nRight-hand lines rise from G4 and A4 to E5 before dipping to D4 over wide F3-to-E2 bass shifts across 101 measures.',
    practiceTips: [
      'Measure the wide right-hand drop from E5 down to D4 before climbing back through E4+G4 to E5.',
      'Anchor low left-hand drops to F2 and E2 smoothly across the 101 bars with timely pedal changes.',
    ],
  },
  'hua-hai': {
    techniqueFocus: ['Long singing lines', 'Relaxed high register', 'Flowing left hand', 'Open pedal'],
    eraOrStyle: 'Mandopop · Healing Slow Ballad',
    year: '2008',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Capricorn" (2008)',
    detailedIntro:
      'Featured on Jay Chou\'s 2008 album Capricorn, Ocean of Flowers pairs island-folk warmth with expansive vocal contours.\n\nA gentle right-hand climb (A4–B4–C♯5–E5) floats above sweeping D2–A2–D3 and E2–B2–E3 broken chords across 81 bars.',
    practiceTips: [
      'Roll your left wrist evenly through the tenth-wide D2–A2–D3 and E2–B2–E3 patterns.',
      'Connect the right-hand dip from E5 down to F♯4 and back up to C♯5 cleanly over 81 flowing measures.',
    ],
  },
  'ju-hua-tai': {
    techniqueFocus: ['Slow stately pacing', 'Space & silence', 'Warm finger-pad tone', 'Gentle swell'],
    eraOrStyle: 'Mandopop · Historical Film Ballad',
    year: '2006',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Still Fantasy" / Film "Curse of the Golden Flower"',
    detailedIntro:
      'Serving as the closing theme to Curse of the Golden Flower on Jay Chou\'s 2006 Still Fantasy, Chrysanthemum Terrace evokes ancient grief.\n\nUnadorned C4–D4 steps bloom into gentle D4+F4 and D4+A4 chords over unhurried bass lines across 85 Adagio bars.',
    practiceTips: [
      'Sing the upper F4–A4–G4–F4 curve smoothly inside the opening right-hand thirds and fifths.',
      'Keep the 142 pedal shifts transparent at Adagio speed whenever the left hand drops to F2 and B2.',
    ],
  },
  'pu-gong-ying-de-yue-ding': {
    techniqueFocus: ['Transparent intro', 'Gentle dynamics', 'Even broken chords', 'Clean pedaling'],
    eraOrStyle: 'Mandopop · Nostalgic Campus Ballad',
    year: '2007',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "On the Run" (2007)',
    detailedIntro:
      'Inspired by Jay Chou\'s own school days on 2007\'s On the Run, Dandelion\'s Promise drifts back to sunlit afternoons.\n\nA clear E4–G4–C5–E5–F5 arch climbs above wide F2–A3–C3–F3 left-hand arpeggios across 69 gentle measures.',
    practiceTips: [
      'Keep the lower E4 soft under D5 before reaching up cleanly to G5 in the opening melody.',
      'Guide the left hand smoothly through its F2-to-A3 tenth span across the 69 bars without stiff fingers.',
    ],
  },
  'shuo-le-zai-jian': {
    techniqueFocus: ['D-major sharps', 'Fragile intro', 'Chorus support', 'Ritardando close'],
    eraOrStyle: 'Mandopop · Film Theme Piano Ballad',
    year: '2010',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "The Era" / Film "Ocean Heaven" (2010)',
    detailedIntro:
      'From Jay Chou\'s 2010 album The Era and the film Ocean Heaven, Said Goodbye unfolds as an intimate piano-led farewell.\n\nRight-hand phrases circle A4, D5, and C♯5 over flowing G2–D3–G3–B3 and F♯2–C♯3 arpeggios across 71 measures.',
    practiceTips: [
      'Taper the opening A4–D5–C♯5–D5–B4 phrases softly like spoken breath rather than even metronome clicks.',
      'Roll cleanly across G2–D3–G3–B3 and F♯2–C♯3 in the left hand, syncing the 129 pedal marks to root shifts.',
    ],
  },
  'shuo-hao-de-xing-fu-ne': {
    techniqueFocus: ['White-key clarity', 'Restrained intro', 'Harmonic minor colors', 'Emotional build'],
    eraOrStyle: 'Mandopop · Piano Heartbreak Ballad',
    year: '2008',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Capricorn" (2008)',
    detailedIntro:
      'Pairing Jay Chou\'s stark piano writing with Vincent Fang\'s lyrics on 2008\'s Capricorn, Where Is the Promised Happiness opens in quiet stillness.\n\nA steady pulse of repeated G4 notes hovers above rising F2+F3, G2+G3, and E2+E3 bass octaves for 121 bars.',
    practiceTips: [
      'Shape subtle dynamic shading across the repeated opening G4s as the left hand moves from F2 to G2 and E2.',
      'Keep the 121 Allegretto measures steady as the chorus builds toward f, avoiding rushing on repeated figures.',
    ],
  },
  'hei-se-you-mo': {
    techniqueFocus: ['Bb-major flats', 'Free R&B phrasing', 'Verse-chorus shift', 'Colorful pedal'],
    eraOrStyle: 'Mandopop · Classic R&B Ballad',
    year: '2000',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Debut Album "Jay" (2000)',
    detailedIntro:
      'From Jay Chou\'s 2000 debut album Jay, Black Humor showcases bold early harmonic turns and soaring R&B lyricism.\n\nRight-hand D4+B♭4+D5 chords unwind into A4–B♭4–G4–B♭4 lines over B♭2+B♭3 and E♭2 bass octaves across 75 measures.',
    practiceTips: [
      'Connect the middle-voice A4–B♭4–G4–B♭4 line smoothly after releasing the opening D4+B♭4+D5 chord.',
      'Keep the 136 pedal changes crisp over 75 Adagio bars when the left hand shifts from B♭2+B♭3 to E♭2.',
    ],
  },
  'long-juan-feng': {
    techniqueFocus: ['A-major sharps', 'Restrained verse tension', 'Ascending drive', 'Flexible wrist'],
    eraOrStyle: 'Mandopop · R&B Rock Ballad',
    year: '2000',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Debut Album "Jay" (2000)',
    detailedIntro:
      'Also from 2000\'s Jay with lyrics by Vivian Hsu, Tornado delivers urgent rhythmic drive and sweeping young energy.\n\nThe right hand winds briskly from E4 through C♯5 and D5 above steady A2+E3 and A3 pulses across 73 measures.',
    practiceTips: [
      'Articulate the winding E4–C♯5–A4–D5–C♯5 opening cleanly before settling lightly onto E4+B4.',
      'Keep the fast accompaniment (over six notes per beat) tight across 73 measures with concise pedal changes.',
    ],
  },
  'yi-qian-nian-yi-hou': {
    techniqueFocus: ['D-major sharps', 'Starry intro touch', 'High-register support', 'Lush arpeggios'],
    eraOrStyle: 'Mandopop · Sci-Fi Slow Ballad',
    year: '2005',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "No. 89757" (2005)',
    detailedIntro:
      'Closing JJ Lin\'s 2005 album No. 89757, A Thousand Years Later frames a futuristic tale of devotion in sweeping lyricism.\n\nRight-hand octaves plunge from D6 to D5 and rebound through F♯4+F♯5 to B5 over flowing D3–F♯2–C♯3 bass lines across 58 bars.',
    practiceTips: [
      'Control the opening octave drop from D6 to D5 smoothly before opening out to F♯4+F♯5 and B5.',
      'Use the D3–A3–F♯2–C♯3 bass motion to pace the dynamic swell from pp to f over 58 measures.',
    ],
  },
  'ni-yao-de-bu-shi-wo': {
    techniqueFocus: ['Intimate verse touch', 'Breath & phrasing', 'Bass thickness', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Heartbreak Slow Ballad',
    year: '2006',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Cao Cao" (2006)',
    detailedIntro:
      'Contrasting the title track of JJ Lin\'s 2006 album Cao Cao, What You Want Isn\'t Me speaks with quiet heartbreak.\n\nTender right-hand intervals—A4+B4, E4+C♯5, C♯4+B4—drift over steady A2–E3–A3–B3 and F♯2–C♯3 arpeggios across 67 bars.',
    practiceTips: [
      'Keep the lower notes soft inside A4+B4, E4+C♯5, and C♯4+B4 so the upper C♯5–B4–C♯5–E5 line sings.',
      'Sync the 66 pedal changes neatly to each bar as the left hand shifts from A2–E3 to F♯2–C♯3.',
    ],
  },
  'xiu-lian-ai-qing': {
    techniqueFocus: ['Eb-major flats', 'Unhurried intro', 'Octave bass build', 'Quiet ending'],
    eraOrStyle: 'Mandopop · Symphonic Piano Ballad',
    year: '2013',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Stories Untold" (2013)',
    detailedIntro:
      'Released on JJ Lin\'s 2013 album Stories Untold, Practice Love turns unspoken memory into a noble piano-driven tribute.\n\nRight-hand phrases curl gently through G4–A♭4–G4 into D4+F4 and D4+G4 above wide E♭2–G3–B♭2 arpeggios across 80 bars.',
    practiceTips: [
      'Keep the lower D4 light inside D4+F4 and D4+G4 so the gentle F4–D4–G4–E♭4 inflection remains clear.',
      'Roll evenly across the E♭2–G3–B♭2 left-hand tenth span and refresh the pedal cleanly on each of the 80 bars.',
    ],
  },
  'dong-jie': {
    techniqueFocus: ['White-key flow', 'R&B phrasing', 'Warm bass waves', 'Clear pedal'],
    eraOrStyle: 'Mandopop · Early R&B Ballad',
    year: '2003',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Debut Album "Music Voyager" (2003)',
    detailedIntro:
      'With lyrics by Eric Lin on JJ Lin\'s 2003 debut Music Voyager, Freeze captures a youthful wish to hold onto a first encounter.\n\nRight-hand lines lift from E4 and G4 up to D5 and E5 above colorful left-hand shifts to A♯2+A♯3 across 144 bars.',
    practiceTips: [
      'Keep the lower D4 soft inside D4+C5 before reaching smoothly up to E5 and back through G4–C5–D5.',
      'Anticipate the left-hand shift from B2–A3 onto A♯2+A♯3, refreshing the 148 pedal marks cleanly across 144 bars.',
    ],
  },
  'xue-bu-hui': {
    techniqueFocus: ['Gb-major black keys', 'Spacious opening', 'Full-arm climax', 'Rich legato'],
    eraOrStyle: 'Mandopop · Symphonic Piano Ballad',
    year: '2011',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Lost N Found" (2011)',
    detailedIntro:
      'Recorded in Prague with orchestra for his 2011 album Lost N Found, JJ Lin\'s Never Learn sweeps from lonely stillness to grand catharsis.\n\nA spare descending motif (B♭4–G♭4–E♭4) opens over wide black-key arpeggios across 58 dramatic measures.',
    practiceTips: [
      'Let the repeating B♭4–G♭4–E♭4 opening phrases taper delicately beneath curved fingers on the black keys.',
      'Spot the soaring chorus leaps toward B♭7 early and keep the 57 pedal changes crisp across 58 Adagio bars.',
    ],
  },
  'dang-ni': {
    techniqueFocus: ['Light bounce', 'Simple syncopation', 'Clean white keys', 'Dynamic charm'],
    eraOrStyle: 'Mandopop · Sweet Pop Ballad',
    year: '2010 (orig. Cyndi Wang, 2003)',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "She Says" (2010; first sung 2003)',
    detailedIntro:
      'Written by JJ Lin for Cyndi Wang in 2003 and re-recorded on his 2010 album She Says, When You glows with everyday tenderness.\n\nWarm E4+C5 and C4+E4 intervals open the melody over friendly C3+G3 and D3+F3 accompaniment across 69 measures.',
    practiceTips: [
      'Bring out the singing upper notes inside E4+C5 and C4+E4 while keeping inner chord tones light.',
      'Follow the left-hand bass drops down to E2 and F2 smoothly, keeping all 137 pedal changes clean.',
    ],
  },
  'wo-hai-xiang-ta': {
    techniqueFocus: ['A-major sharps', 'Long breath arcs', 'Smooth wrist', 'Even backing'],
    eraOrStyle: 'Mandopop · Nostalgic Ballad',
    year: '2008',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Sixology" (2008)',
    detailedIntro:
      'From JJ Lin\'s 2008 album Sixology with lyrics by Hsing Tseng-Hua, I Still Miss Her pairs unadorned melody with lingering regret.\n\nRight-hand lines vault from C♯4 up to E5 and F♯5 before winding back through F♯4+C♯5 over F♯2–F♯3–A3 arpeggios.',
    practiceTips: [
      'Feather the wide opening right-hand leap from C♯4 up to E5–F♯5 so it sounds tender rather than jarring.',
      'Keep the F♯2–F♯3–A3 left-hand pulse steady across 60 Adagio bars and clear the 112 pedal shifts cleanly.',
    ],
  },
  'cao-cao': {
    techniqueFocus: ['Crisp rock touch', 'Driving octave bass', 'Short pedal', 'Rhythmic grip'],
    eraOrStyle: 'Mandopop · Historical Pop Rock',
    year: '2006',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Cao Cao" (2006)',
    detailedIntro:
      'Title track of his 2006 album, JJ Lin\'s Cao Cao fuses Three Kingdoms drama with driving rock momentum.\n\nSharp upper phrases—E6, G6, F♯6, A6—drop abruptly to E4 above crisp E2–C3–D3–E3 left-hand fifths across 72 energetic measures.',
    practiceTips: [
      'Prepare the sudden two-octave drop from A6 down to E4 and immediate return to E6 in the opening bar.',
      'Anchor the dense accompaniment (over seven notes per beat) with crisp E2–C3–D3–E3 left-hand accents.',
    ],
  },
  'ai-xiao-de-yan-jing': {
    techniqueFocus: ['Db-major warmth', 'Wide lyrical leaps', 'Dynamic contrast', 'Smooth legato'],
    eraOrStyle: 'Mandopop · Healing Slow Ballad',
    year: '2010 (orig. Vivian Hsu, 2005)',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "She Says" (2010; first sung 2005)',
    detailedIntro:
      'Composed by JJ Lin with lyrics by Rui Ye for Vivian Hsu in 2005 and reimagined on his 2010 album She Says, Smiling Eyes radiates gentle resilience.\n\nRight-hand lines dip from D♭5 across an octave to D♭4 before warming into F4+C5 over D♭3 and C3 bass roots.',
    practiceTips: [
      'Keep the wrist supple as the right hand drops from D♭5 to D♭4 and opens into F4+C5.',
      'Lighten the repeating left-hand A♭3 strokes so the bass shift from D♭3 to C3 remains clear over 68 bars.',
    ],
  },
  'ai-yao-zen-me-shuo-chu-kou': {
    techniqueFocus: ['Wide dynamic range', 'Arm-weight release', 'Phrase silence', 'C-major poise'],
    eraOrStyle: 'Mandopop · Classic Rock Ballad',
    year: '1993 (JJ live cover aired 2017)',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Orig. Zhao Chuan (1993, Jonathan Lee); JJ cover (2017)',
    detailedIntro:
      'How to Say I Love You was first recorded by Zhao Chuan in 1993 for the album Yue Ding, with words and music by Jonathan Lee.\n\nJJ Lin later sang it on the TV show Sound of My Dream. This piano version runs 59 bars, with the right hand ranging from C4 to C6 and dynamics climbing from mp to ff.',
    practiceTips: [
      'Practise the opening right-hand leap from C6 down to C4 on its own, then add the left-hand C3 and G3 roots.',
      'Dynamics climb from mp to ff over 59 bars; decide which phrase is the loudest and keep everything before it quieter.',
    ],
  },
  'sheng-sheng': {
    techniqueFocus: ['Velvet black-key tone', 'Harmonic listening', 'Measured climax', 'Smooth pedal'],
    eraOrStyle: 'Mandopop · Philosophical Piano Ballad',
    year: '2014',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Genesis" (2014)',
    detailedIntro:
      'Sheng Sheng is a JJ Lin song from the album New Earth (GENESIS).\n\nThe piano version runs 62 bars at a slow tempo with more than five notes per beat. The right hand reaches C7 and the left hand starts low on D♭2, so the keyboard range is wide.',
    practiceTips: [
      'The opening left-hand bass steps down from B♭ to A♭ to G♭. Practise that line alone before adding the right hand\'s F4 entry.',
      'The right hand climbs as high as C7. Play phrases above C5 softly and on their own so they do not crowd the left hand.',
    ],
  },
  'chi-bang': {
    techniqueFocus: ['B-major hand shape', 'Luminous treble', 'Flowing left hand', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Uplifting Slow Ballad',
    year: '2003',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Debut Album "Music Voyager" (2003)',
    detailedIntro:
      'Wings is a ballad from JJ Lin\'s 2003 album Le Xing Zhe.\n\nIn this piano version the right hand opens on F♯4, followed by a D♯4+B4 double note. The left hand starts on a deep B1 and leaps to B3, and the range stretches from B1 to C♯7.',
    practiceTips: [
      'Sing the rising right-hand line F♯4, D♯4+B4, C♯5, D♯5 before you play it, so the phrase leans forward.',
      'The left hand jumps B1, B3, B2 in the opening bars. Practise those octave leaps alone, moving from the arm rather than stretching the fingers.',
    ],
  },
  'bei-dui-bei-yong-bao': {
    techniqueFocus: ['Eb-major flats', 'Restrained tension', 'Heavy chordal chorus', 'Syncopated holds'],
    eraOrStyle: 'Mandopop · Dramatic Piano Ballad',
    year: '2009',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Hundred Days" (2009)',
    detailedIntro:
      'Back to Back Hug is a JJ Lin song from his 2009 album 100 Days.\n\nThe right hand opens by repeating E♭4 with E♭5 octaves, while the left hand starts on deep C2 and G2 notes. The piece runs 63 bars from B♭1 to A♭6.',
    practiceTips: [
      'Even out the repeated E♭ at the start, three of them doubled in octaves, before moving on to the D5 and C5 descent.',
      'Play the left hand alone with one pedal change per bar and listen for muddiness in low notes such as C2.',
    ],
  },
  'ji-de': {
    techniqueFocus: ['G-major clarity', 'Singing intro', 'Arm-weight swells', 'Soft fade'],
    eraOrStyle: 'Mandopop · Classic Piano Ballad',
    year: '2010 (orig. A-Mei, 2001)',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "She Says" (2010; first sung 2001)',
    detailedIntro:
      'Remember was first sung by A-Mei in 2001, and JJ Lin\'s 2010 version appears on his album She Says.\n\nThe right hand opens on G4 and circles E4 and F♯4 before reaching A4. The left hand opens with a wide span from E2 to B3. It runs 71 bars, nearly five minutes.',
    practiceTips: [
      'Sing the opening G4, E4, F♯4, G4, A4 as one phrase first, then play it, pausing briefly on A4.',
      'The left hand leaps from E2 to B3 at the start. Practise it alone and change the pedal exactly with each bass note.',
    ],
  },
  'dou-jiang-you-tiao': {
    techniqueFocus: ['Playful R&B bounce', 'Light accompaniment', 'Short pedal', 'Cheerful phrasing'],
    eraOrStyle: 'Mandopop · Upbeat Everyday Pop',
    year: '2004',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Haven / River South" (2004)',
    detailedIntro:
      'Soy Milk & Youtiao is a track from JJ Lin\'s 2004 album Second Paradise, which was released in some editions under the title Jiangnan.\n\nThe right hand leaps from D4 to D5 at the start over left-hand D2 and E2 bass notes. The piece runs 91 bars, with dynamics ranging from pp to f.',
    practiceTips: [
      'Repeat the opening D5 notes slowly, giving each one the same weight, then continue to B4 and A4.',
      'Dynamics fall as low as pp over 91 bars. Find the quietest passage and rehearse it alone until the volume is steady.',
    ],
  },
  'na-xie-ni-hen-mao-xian-de-meng': {
    techniqueFocus: ['D-major sharps', 'Quiet space', 'High-register ease', 'Octave grounding'],
    eraOrStyle: 'Mandopop · Grand Piano Ballad',
    year: '2011',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Lost N Found" (2011)',
    detailedIntro:
      'Those Were the Days is a JJ Lin song from the 2011 album Lost N Found.\n\nThe right hand starts with B4, B4, then drops to D4 and leaps to F♯5. The left hand begins on G2, then moves to F♯2 and C♯3, so the bass keeps changing direction. It runs 66 bars from D2 to D6.',
    practiceTips: [
      'Practise the D4 to F♯5 leap, more than an octave, until you can land it without looking at the keys.',
      'Dynamics run from p to f in 66 bars. Choose the loudest phrase first, then plan the build-up before it backwards.',
    ],
  },
  'bu-yao-shuo-hua': {
    techniqueFocus: ['B-major black keys', 'Midnight whisper', 'Wrist transfer', 'Subtle pedal'],
    eraOrStyle: 'Mandopop · Intimate Slow Ballad',
    year: '2008',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Don\'t Want to Let Go" / Film "Fashion" (2008)',
    detailedIntro:
      'Don\'t Want to Talk is an Eason Chan song from his 2008 album Don\'t Want to Let Go, with words and music by Xiao Ke.\n\nThe piano version opens with the right hand repeating D♯3 eight times, over repeated B2 in the left hand, like a low murmur. It runs 77 bars from F♯1 to E6.',
    practiceTips: [
      'Play the eight repeated D♯3 notes at the start at p with identical weight, then add the left-hand B2.',
      'The range reaches down to F♯1. Change the pedal in short sections and listen for whether the low notes cover the right hand.',
    ],
  },
  'shi-nian': {
    techniqueFocus: ['Ab-major flats', 'Restrained tone', 'Subtle chorus lift', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Iconic Piano Ballad',
    year: '2003 (Cantonese orig. 2002)',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Black, White & Grey" (2003)',
    detailedIntro:
      'Ten Years is a song from Eason Chan\'s 2003 album Black, White & Grey, with music by Chen Xiaoxia and words by Lin Xi.\n\nIt is adapted from his 2002 Cantonese original, Ming Nian Jin Ri. The right hand opens on E♭4 and falls to A♭3, C4 and F3. It runs 102 bars at roughly three notes per beat.',
    practiceTips: [
      'Shape the opening right-hand E♭4, E♭4, A♭3, C4, F3 as one falling phrase before adding the left-hand A♭2 and E♭3.',
      'With only about 3.4 notes per beat over 102 bars, let each long note ring its full value before moving on.',
    ],
  },
  'wu-tiao-jian': {
    techniqueFocus: ['Pure white-key tone', 'Smooth wide leaps', 'Gentle taper', 'Clean voicing'],
    eraOrStyle: 'Cantopop · Healing Slow Ballad',
    year: '2015',
    originalLang: 'Cantonese',
    catalogOpus: 'Album "Getting Ready" (2015)',
    detailedIntro:
      'Unconditional is a Cantonese song from Eason Chan\'s 2015 album Getting Ready, with music by Eric Kwok and words by Yuan Liangban.\n\nThe right hand opens C5, B4, C5 before double notes on E4 and C4, while the left hand swings between C3, G3 and C4. It runs 61 bars from C2 to G6.',
    practiceTips: [
      'Play the opening C5, B4, C5 softly at p and let the volume drop slightly, then add the E4+C5 double note.',
      'The left hand runs C3, G3, C4, G3, then C3, B3, A2. Practise it alone to hear how the bass moves from C towards A.',
    ],
  },
  'ai-qing-zhuan-yi': {
    techniqueFocus: ['Long-phrase breath', 'F-major Bb', 'Compact chorus shifts', 'Rolling accompaniment'],
    eraOrStyle: 'Mandopop · Long-Phrase Narrative Ballad',
    year: '2007 (Cantonese orig. 2006)',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Admit It" (2007)',
    detailedIntro:
      'Love Transfer is a Mandarin song on Eason Chan\'s 2007 album Admit It (Ren Le Ba), with music by Christopher Chak and words by Lin Xi.\n\nIt is the Mandarin counterpart of the 2006 Cantonese song Under Mount Fuji. The right hand begins high on F6 and F7 and descends to C5, over wide left-hand arpeggios from D2.',
    practiceTips: [
      'The opening right hand falls from F7 through E7 to F5, E5, D5 and C5. Practise it in two halves and keep F6 and F7 light.',
      'Left-hand arpeggios on D2, A2, D3, A3 form the base. Count each note\'s length slowly before adding the right hand.',
    ],
  },
  'yin-tian-kuai-le': {
    techniqueFocus: ['Gb-major black keys', 'Extended-chord voicing', 'Subtle shading', 'Soft touch'],
    eraOrStyle: 'Mandopop · Jazz-Tinged Healing Ballad',
    year: '2014',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Rice & Shine" (2014, composed by JJ Lin)',
    detailedIntro:
      'Cloudy Day Happiness is a song from Eason Chan\'s 2014 album Rice & Shine, with music by JJ Lin and words by Yi Jiayang.\n\nThe piano version is dense at about seven notes per beat over 69 bars. The right hand opens with G♭4+B♭4 double notes and the left hand pairs G♭2 with B♭3.',
    practiceTips: [
      'Split the opening right-hand double notes into upper and lower voices, play each alone, then put them together.',
      'At seven notes per beat the texture blurs easily. Settle the left-hand G♭2 and B♭3 pattern slowly before the right hand joins.',
    ],
  },
  'ke-yi-le': {
    techniqueFocus: ['F-major Bb', 'Dynamic headroom', 'Taut chorus rhythm', 'Octave finale'],
    eraOrStyle: 'Mandopop · Grand Cathartic Ballad',
    year: '2014',
    originalLang: 'Chinese (Mandarin)',
    catalogOpus: 'Album "Rice & Shine" (2014, composed by JJ Lin)',
    detailedIntro:
      'It\'s Okay is a song from Eason Chan\'s 2014 album Rice & Shine, with music by JJ Lin and words by Lin Yifeng.\n\nThe piano version runs 76 bars at about six and a half notes per beat. The right hand alternates C4 with A4 double notes, and the left hand rocks between F and C octave and bass notes.',
    practiceTips: [
      'Practise the left-hand F2+F3 octave followed by C3 and F3 alone, keeping both octave notes down together.',
      'The right hand keeps returning to C4. Play that note lightly so the upper notes A4 and G4 come through.',
    ],
  },
};
