import type { SongEnglishMetaMap } from './songMetaEnTypes';

/**
 * Pure English metadata for the 95 baseline songs in `songDetails.ts`
 * (9 beginner + 41 classical + 45 pop). Zero CJK characters allowed.
 */
export const SONG_META_EN_CORE: SongEnglishMetaMap = {
  // ===== Beginner & Folk (9) =====
  'jingle-bells': {
    description: 'Bright C-major verse and chorus arrangement with playful sleigh-bell leaps and Alberti accompaniment.',
    techniqueFocus: ['Hand coordination', 'Repeated notes', 'Alberti bass', 'Dynamics'],
    eraOrStyle: '19th-Century American Song · Holiday Classic',
    year: '1857',
    originalLang: 'English',
    catalogOpus: '1857 First Edition',
    detailedIntro:
      'Written by James Lord Pierpont in 1857 as "The One Horse Open Sleigh," this cheerful tune was originally intended for Thanksgiving before becoming one of the world\'s best-known holiday songs. In 1965, Gemini 6 astronauts even played it in orbit on harmonica and sleigh bells.\n\nThis C-major solo piano arrangement pairs bouncy bass leaps in the verse with a smooth Alberti bass in the chorus, adding a sparkling D7 harmony midway through.',
    practiceTips: [
      'Keep fingertips light and buoyant on repeated notes in the chorus without stiffening the wrist.',
      'Practice switching between the jumpy verse bass and the Alberti accompaniment slowly to hold a steady 4/4 pulse.',
      'Prepare the accidental F# ahead of time and soften the left hand so the melody sparkles.',
    ],
  },
  'happy-birthday': {
    description: 'Warm F-major waltz arrangement with gentle pickup phrasing, sixth/octave peaks, and a soft arpeggiated ending.',
    techniqueFocus: ['Pickup beat', '3/4 waltz feel', 'Octave leaps', 'Pedaling'],
    eraOrStyle: '19th-Century Song · 3/4 Lyrical Arrangement',
    year: '1893',
    originalLang: 'English',
    catalogOpus: 'From "Song Stories for the Kindergarten" (1893)',
    detailedIntro:
      'Composed by sisters Mildred and Patty Hill in 1893 as "Good Morning to All" for kindergarten students in Kentucky, the melody was later paired with birthday lyrics and became a universal celebration song.\n\nThis rich F-major arrangement preserves the signature pickup note and soaring octave climax, closing with a warm broken-chord cadence.',
    practiceTips: [
      'Lead softly from the pickup beat into the downbeat to feel the natural "strong-weak-weak" waltz swing.',
      'Stay alert to the key signature Bb so the black key feels automatic rather than hitting natural B.',
      'Shift your wrist horizontally ahead of the octave leap and refresh the damper pedal on each harmony change.',
    ],
  },
  'happy-new-year': {
    description: 'Gentle C-major triple-meter festive piece progressing from broken chords to bright thirds and sixths.',
    techniqueFocus: ['3/4 pulse', 'Double notes', 'Phrasing', 'Dynamic build'],
    eraOrStyle: 'Traditional Festive Song · 3/4 Miniature',
    year: '19th Century',
    originalLang: 'English',
    catalogOpus: 'Traditional Triple-Meter Carol',
    detailedIntro:
      'A beloved holiday melody known worldwide for its singable contour and narrow, beginner-friendly range. Its straightforward phrase structure makes it ideal for practicing singing legato and shaping dynamics.\n\nIn this C-major version, the first pass uses quiet broken chords, while the second adds glowing thirds and sixths rising from mp to f.',
    practiceTips: [
      'Give the left hand a clear "one-two-three" feel with slightly deeper weight on beat one.',
      'Strike double notes evenly together while leaning gently toward the top melody voice.',
      'Leave subtle breathing pauses between two- and four-bar phrases for musical warmth.',
    ],
  },
  'ode-to-joy': {
    description: 'Beethoven\'s iconic Ninth Symphony theme in G major with stepwise legato, thumb-under turns, and a soaring build.',
    techniqueFocus: ['Stepwise legato', 'Thumb crossing', 'Dynamic layering', 'Sixths'],
    eraOrStyle: 'Late Classical · Symphony Theme Piano Arrangement',
    year: '1824',
    originalLang: 'German',
    catalogOpus: 'Op. 125 (Symphony No. 9, 4th Mvt.)',
    detailedIntro:
      'Taken from the choral finale of Beethoven\'s Ninth Symphony (Op. 125) setting Friedrich Schiller\'s poem "An die Freude," this triumphant melody was premiered in 1824 by a completely deaf Beethoven and later adopted as the anthem of Europe.\n\nThis G-major arrangement builds across four clear dynamic tiers (mp → mf → f → ff), mirroring the orchestra\'s arc from intimate solo statement to grand chorus.',
    practiceTips: [
      'Lock in the fixed F# of G major slowly with each hand alone before combining both hands.',
      'Prepare the thumb smoothly before descending crossings so the line stays seamless and unhurried.',
      'Plan arm weight across the mp → ff arch, letting natural gravity power the closing sixths.',
    ],
  },
  'two-tigers': {
    description: 'Interactive C-major canon opening with hand-to-hand melody relays before entering a two-voice round.',
    techniqueFocus: ['Hand relay', 'Two-voice canon', 'Listening balance', 'Rhythm'],
    eraOrStyle: 'Traditional French Folk Song · Introductory Canon',
    year: 'c. 1780',
    originalLang: 'French',
    catalogOpus: '18th-Century French Round',
    detailedIntro:
      'Originating from the 18th-century French round "Frère Jacques" (and also familiar in English as "Are You Sleeping"), this charming melody has introduced generations of learners to polyphony. Gustav Mahler even parodied it in a minor-key funeral march in his First Symphony.\n\nDesigned specifically for dual-hand visual clarity, the first eight bars pass the tune back and forth between hands before launching a staggered two-voice canon.',
    practiceTips: [
      'During the opening relays, bring out the active melody hand while moving the resting hand quietly into position.',
      'Practice the left-hand canon entry alone first, then combine slowly to hear the two lines echo each other.',
      'Keep the closing eighth-note figure crisp, steady, and playful.',
    ],
  },
  greensleeves: {
    description: 'Haunting A-minor Renaissance ballad with flowing triple-meter lines and expressive modal accidentals.',
    techniqueFocus: ['Singing legato', 'Dotted rhythms', 'Accidentals', 'Gentle pedal'],
    eraOrStyle: 'Renaissance · Traditional English Folk Ballad',
    year: 'c. 1580',
    originalLang: 'English',
    catalogOpus: 'Traditional English Air (c. 1580)',
    detailedIntro:
      'Registered in London in 1580 and often romantically linked to Henry VIII, "Greensleeves" is one of England\'s oldest surviving popular melodies. In the 19th century, it was also set as the Christmas carol "What Child Is This."\n\nIts swaying triple meter blends natural and harmonic minor colors, rewarding expressive legato and careful voice balance.',
    practiceTips: [
      'Keep the right-hand melody flowing smoothly across dotted-quarter and eighth-note figures without rushing.',
      'Color the raised G# and F# accidentals warmly while keeping articulation clean.',
      'Hold the left hand soft and change the pedal cleanly on every bass harmony shift.',
    ],
  },
  'carol-of-the-bells': {
    description: 'Crisp D-minor festive ostinato built from a mesmerizing four-note bell motif that swells with energy.',
    techniqueFocus: ['Four-note ostinato', 'Downbeat accent', 'Dynamic swell', 'Stamina'],
    eraOrStyle: 'Early 20th-Century Eastern European Carol · Polyphonic Miniature',
    year: '1916',
    originalLang: 'Ukrainian',
    catalogOpus: 'Mykola Leontovych Choral Arrangement (1916)',
    detailedIntro:
      'Based on the Ukrainian New Year chant "Shchedryk," arranged by Mykola Leontovych in 1916 and given English holiday lyrics by Peter Wilhousky in 1936, this glittering piece evokes layers of ringing silver bells.\n\nAnchored by the hypnotic four-note D-minor motif (F–E–F–D), its texture thickens dynamically from a hushed whisper to a ringing crest.',
    practiceTips: [
      'Articulate the four-note ostinato crisply with a buoyant beat-one pulse to drive the triple meter.',
      'Shape a wide dynamic arc starting quietly at p, peaking at f, and fading like distant bells.',
      'Keep the wrist loose and flexible around Bb so repeating figures never cause tension.',
    ],
  },
  'bella-ciao': {
    description: 'Resolute A-minor Italian folk march featuring punchy syncopation and a rallying chorus build.',
    techniqueFocus: ['March pulse', 'Syncopated chords', 'Dynamic drive', 'Articulation'],
    eraOrStyle: 'Italian Folk Song · Narrative March',
    year: '1943–1945 (Modern Lyric)',
    originalLang: 'Italian',
    catalogOpus: 'Traditional Italian Folk / Partisan Song',
    detailedIntro:
      'Rooted in folk melodies sung by rice-field workers in northern Italy, "Bella Ciao" became a stirring anthem of freedom during World War II and remains widely recognized across film and television.\n\nIn A minor, crisp four-beat pulse and firm chordal accompaniment carry the song from an understated opening to an impassioned chorus.',
    practiceTips: [
      'Play the opening pickup motif energetically and cleanly to establish a firm marching spirit.',
      'Keep the left-hand chordal pulse compact and resilient rather than heavy or dragging.',
      'Add weight gradually on repeated verses to mirror the song\'s swelling vocal drama.',
    ],
  },
  'twinkle-variations': {
    description: 'Mozart\'s sparkling twelve variations in C major covering runs, arpeggios, thirds, canon, and a C-minor episode.',
    techniqueFocus: ['Sixteenth-note runs', 'Alberti & arpeggios', 'Key change (C minor)', 'Style contrast'],
    eraOrStyle: 'Classical · Theme and Variations',
    year: '1781–1782',
    originalLang: 'French',
    catalogOpus: 'K. 265 / 300e (C Major)',
    detailedIntro:
      'Composed in Vienna around 1781, Mozart\'s variations on the French melody "Ah! vous dirai-je, Maman" (known today as "Twinkle, Twinkle, Little Star") act like a miniature encyclopedia of Classical piano technique.\n\nFrom the naive C-major theme, Mozart spins shimmering sixteenth-note passages, rolling arpeggios, double thirds, syncopations, a plaintive C-minor variation (No. 8), and a radiant finale.',
    practiceTips: [
      'Master each variation slowly by pattern; watch for the sudden three-flat C-minor color shift in Variation 8.',
      'Maintain a quiet hand bridge and light, even fingers during fast running passages.',
      'Give every variation its own character—playful, lyrical, mock-serious, or jubilant.',
    ],
  },

  // ===== Classical, Romantic, Baroque, Impressionist & Ragtime (41) =====
  'minuet-in-g': {
    description: 'Graceful Baroque two-voice court dance from Anna Magdalena Bach\'s notebook, attributed to Christian Petzold.',
    techniqueFocus: ['Independent voices', 'Baroque phrasing', 'Minimal pedal', '3/4 elegance'],
    eraOrStyle: 'Baroque · Court Dance Miniature',
    year: '1725',
    originalLang: 'German',
    catalogOpus: 'BWV Anh. 114 (by Christian Petzold)',
    detailedIntro:
      'Long attributed to J. S. Bach because it appears in the 1725 notebook compiled for his second wife, this poised G-major minuet was identified in the 1970s as the work of Dresden organist Christian Petzold.\n\nIts symmetrical binary form balances two transparent, singing lines with little pedal needed—a classic gateway to Baroque counterpoint.',
    practiceTips: [
      'Use very little or no damper pedal so both contrapuntal voices stay crisp and transparent.',
      'Learn each hand as an expressive solo melody before weaving them together.',
      'Give beat one a gentle dance poise rather than a heavy accent.',
    ],
  },
  'canon-in-d': {
    description: 'Full D-major piano arrangement of Pachelbel\'s beloved ground-bass progression unfolding into sparkling sixteenths.',
    techniqueFocus: ['Ground-bass stability', 'Subdivision shifts', 'Voicing', 'Pedaling'],
    eraOrStyle: 'Baroque · Ground Bass & Canon',
    year: 'c. 1680',
    originalLang: 'German',
    catalogOpus: 'P. 37 / T. 337',
    detailedIntro:
      'Originally scored by Johann Pachelbel for three violins and basso continuo around 1680, the iconic eight-chord loop (D–A–Bm–F#m–G–D–G–A) underpins endless melodic blossoming and has influenced countless modern songs.\n\nThis complete piano version tracks the piece smoothly from serene half notes through flowing eighths and exuberant sixteenth-note figuration.',
    practiceTips: [
      'Anchor the repeating eight-note bass cycle evenly—never rush as the right-hand density increases.',
      'Practice transitions from quarters to eighths and sixteenths with a metronome for rock-solid pacing.',
      'Refresh the pedal once per bass harmony change to keep D major luminous and clear.',
    ],
  },
  'mariage-damour': {
    description: 'Full 83-measure Romantic G-minor ballad of dreamlike arpeggios and sweeping cantabile melody.',
    techniqueFocus: ['Expressive rubato', 'Wide arpeggios', 'G-minor flats', 'Clean pedal'],
    eraOrStyle: 'Modern New Age · French Romantic Light Piano',
    year: '1978',
    originalLang: 'French',
    catalogOpus: 'Paul de Senneville (1978)',
    detailedIntro:
      'Composed by Paul de Senneville in 1978 and popularized worldwide by pianist Richard Clayderman (often mistakenly attributed to Chopin online), "Mariage d\'Amour" blends tender melancholy with graceful French pop-romanticism.\n\nThis complete 83-bar score captures the signature intro, swaying chorus, modulation, and reflective coda.',
    practiceTips: [
      'Shape the right hand with vocal legato and gentle rubato rather than playing mechanically.',
      'Use smooth circular wrist motions across the wide left-hand broken chords in G minor (Bb, Eb).',
      'Change the pedal cleanly on each new bass note so chorus harmonies never blur.',
    ],
  },
  'fur-elise': {
    description: 'Beethoven\'s five-part A-minor rondo balancing the famous sighing motif with lyrical F-major and dramatic C sections.',
    techniqueFocus: ['Rondo contrast', '3/8 pulse', 'Rapid arpeggios', 'Pedal clarity'],
    eraOrStyle: 'Classical · Piano Bagatelle (Rondo)',
    year: '1810',
    originalLang: 'German',
    catalogOpus: 'WoO 59',
    detailedIntro:
      'Written in 1810 and discovered forty years after Beethoven\'s death by scholar Ludwig Nohl, "Für Elise" remains one of the most recognized piano pieces ever written.\n\nBeneath its gentle E–D#–E opening lies a tightly crafted five-part rondo (A–B–A–C–A), contrasting a pastoral F-major episode with a stormy pedal-A climax before fading back to quiet reflection.',
    practiceTips: [
      'Avoid rushing the opening E–D#–E turn; let it land tenderly on the main A resolution.',
      'Give the 3/8 meter a graceful lilt and bring out the warm tonal shift in the F-major B section.',
      'Practice the dense C-section repeated A bass and right-hand arpeggios slowly in rhythmic blocks.',
    ],
  },
  'turkish-march': {
    description: 'Mozart\'s exuberant Alla Turca finale evoking Ottoman Janissary bands with sparkling grace notes and octaves.',
    techniqueFocus: ['Crisp grace notes', 'Pearlish sixteenths', 'Light pedal', 'Octave agility'],
    eraOrStyle: 'Classical · Sonata Rondo Finale',
    year: 'c. 1783',
    originalLang: 'Italian / German',
    catalogOpus: 'K. 331 / 300i (3rd Mvt.)',
    detailedIntro:
      'The closing movement of Mozart\'s Piano Sonata No. 11 in A major draws inspiration from the lively Ottoman Janissary military bands popular in 18th-century Vienna.\n\nSprightly right-hand ornaments and crisp bass figures dart between mischievous A minor and brilliant A major, crowning in booming broken octaves.',
    practiceTips: [
      'Aim for crystalline Mozartian touch with minimal, shallow pedal so sixteenth notes gleam.',
      'Mark the shift from A minor into A major (F#, C#, G#) ahead of time to avoid missed sharps.',
      'Keep the opening B–A–G#–A grace notes nimble and the left-hand wrist relaxed through octave leaps.',
    ],
  },
  'moonlight-sonata': {
    description: 'Beethoven\'s hypnotic C#-minor Adagio sostenuto weaving floating triplets beneath a grieving soprano line.',
    techniqueFocus: ['Three-voice balance', 'Whisper triplets', 'Fourth/fifth-finger legato', 'Half-pedaling'],
    eraOrStyle: 'Classical-to-Romantic Transition · Fantasy Sonata',
    year: '1801',
    originalLang: 'German / Italian',
    catalogOpus: 'Op. 27 No. 2 (1st Mvt.)',
    detailedIntro:
      'Dedicated in 1801 to his pupil Giulietta Guicciardi and marked "Quasi una fantasia," this iconic opening gained its "Moonlight" nickname five years after Beethoven\'s death from critic Ludwig Rellstab.\n\nDefying tradition with a hushed slow first movement, it suspends sparse dotted melody tones above an unbroken tide of hushed triplets and deep octaves.',
    practiceTips: [
      'Separate the texture into three balanced layers: deep bass octaves, velvet-soft middle triplets, and singing top melody.',
      'Let fingers stay close to the keys during triplets so they murmur rather than interrupt the melody.',
      'Support the top voice gently with fingers 4 and 5 while refreshing pedal subtly on every bass change.',
    ],
  },
  'moonlight-sonata-3rd': {
    description: 'Explosive Presto agitato finale launching roaring C#-minor arpeggios, lightning trills, and fierce chordal strikes.',
    techniqueFocus: ['Explosive arpeggios', 'Forearm weight', 'Trills & speed', 'Inner-voice pulse'],
    eraOrStyle: 'Late Classical / Early Romantic · Dramatic Finale',
    year: '1801',
    originalLang: 'Italian / German',
    catalogOpus: 'Op. 27 No. 2 (3rd Mvt.)',
    detailedIntro:
      'If the Moonlight Sonata\'s first movement is still lake water by night, its Presto agitato finale is the sudden thunderstorm that shatters it. One of Beethoven\'s fiercest early keyboard statements, it heralds the stormy virtuosity of the Romantic era.\n\nSurging broken chords rocket skyward into hammered accents, relentless Alberti tension, and soaring double-note passages.',
    practiceTips: [
      'Practice in calm four-note rhythmic groups first to lock in C#-minor black-key geography before building tempo.',
      'Release full arm gravity into the twin opening chord strikes instead of striking stiffly from the fingers.',
      'Hold a crisp left-hand rhythmic spine so fast passages remain disciplined and controlled.',
    ],
  },
  'chopin-nocturne': {
    description: 'Chopin\'s iconic 12/8 Eb-major bel canto nocturne flowing into crystalline cadenzas and delicate trills.',
    techniqueFocus: ['Bel canto legato', '12/8 accompaniment', 'Expressive rubato', 'Ornamental runs'],
    eraOrStyle: 'Romantic · Salon Piano Nocturne',
    year: '1830–1832',
    originalLang: 'French',
    catalogOpus: 'Op. 9 No. 2',
    detailedIntro:
      'Written when Chopin was just twenty upon leaving Poland, Nocturne Op. 9 No. 2 channels Italian bel canto opera into intimate solo piano poetry.\n\nOver a gently rocking 12/8 left-hand wave, each return of the melody blooms with ever finer ornamentation before evaporating in a delicate cascading cadenza.',
    practiceTips: [
      'Breathe with the right hand like a singer; glide softly across the wide opening Bb–G sixth.',
      'Keep the left-hand bass-chord-chord pattern silky, even, and quietly tucked beneath the tune.',
      'Use tasteful rubato—let the left hand keep a serene pulse while the right hand stretches expressively.',
    ],
  },
  'pathetique-2nd': {
    description: 'Serene Ab-major Adagio cantabile rondo floating a cello-like melody above warm inner sixteenth-note pulses.',
    techniqueFocus: ['Same-hand voicing', 'Ab-major warmth', 'Cantabile line', 'Triplet transition'],
    eraOrStyle: 'Classical · Lyrical Slow Rondo',
    year: '1798',
    originalLang: 'Italian / French',
    catalogOpus: 'Op. 13 (2nd Mvt.)',
    detailedIntro:
      'Composed in 1798 as Beethoven first confronted his worsening hearing loss, the Pathétique\'s second movement provides an oasis of tender consolation between tempestuous outer movements.\n\nIts noble Ab-major theme unfolds in a refined rondo form that challenges pianists to imitate vocal or cello-like warmth across layered inner accompaniment.',
    practiceTips: [
      'Bring out the top melody inside the right hand while keeping the shared sixteenth-note inner voice feather-light.',
      'Take advantage of Ab major\'s ergonomic black keys using flat, cushioned finger pads for velvety tone.',
      'Maintain calm, focused continuity when the accompaniment shifts into flowing triplets midway through.',
    ],
  },
  'beethoven-symphony-5': {
    description: 'Dramatic solo piano transcription of the legendary four-note "Fate" motif opening Beethoven\'s Fifth Symphony.',
    techniqueFocus: ['Motific punch', 'Full octaves', 'Dynamic extremes', 'Structural drive'],
    eraOrStyle: 'Classical-to-Romantic Transition · Symphony Transcription',
    year: '1804–1808',
    originalLang: 'German',
    catalogOpus: 'Op. 67 (1st Mvt. Piano Arrangement)',
    detailedIntro:
      'Premiered in Vienna in 1808, Beethoven\'s C-minor Symphony No. 5 builds an entire sonic architecture from one stark four-note rhythm (G–G–G–Eb), famously likened to fate knocking at the door.\n\nEven on solo piano, its taut momentum, ferocious unisons, and pleading secondary theme deliver unmistakable orchestral force.',
    practiceTips: [
      'Articulate the opening short-short-short-long motif sharply and let the fermata resonate fully.',
      'Channel shoulder and back weight into heavy octaves and chords instead of stiffening the wrists.',
      'Draw sharp dramatic contrast between the thunderous motto and the gentler lyrical second theme.',
    ],
  },
  'danse-villageoise': {
    description: 'Sunny D-major Austrian Ländler dance filled with buoyant triple-meter hops and graceful broken chords.',
    techniqueFocus: ['D-major sharps', 'Buoyant 3/4 lilt', 'Light staccato', 'Phrase breath'],
    eraOrStyle: 'Classical · Austrian Country Dance',
    year: 'c. 1799',
    originalLang: 'French / German',
    catalogOpus: 'WoO 11 (Seven Ländler)',
    detailedIntro:
      'Drawn from Beethoven\'s youthful Vienna set of Seven Ländler (WoO 11)—a rustic triple-meter folk dance and precursor to the Viennese waltz—this sunlit D-major piece circulated widely under its French title "Danse villageoise."\n\nIts cheerful simplicity makes it a wonderful study in clean articulation and buoyant dance pulse.',
    practiceTips: [
      'Keep F# and C# secure in D major so triplet and broken-chord patterns sound crisp and sparkling.',
      'Lift lightly off beats two and three after a buoyant downbeat to evoke effortless dance steps.',
      'Shape each phrase ending gently rather than giving every measure identical volume.',
    ],
  },
  'chopin-nocturne-op9-1': {
    description: 'Intimate Bb-minor nocturne floating free polyrhythmic flourishes over wide 6/4 broken-chord waves.',
    techniqueFocus: ['Polyrhythmic ornaments', 'Five-flat geography', 'Octave cantabile', '6/4 flow'],
    eraOrStyle: 'Romantic · Piano Nocturne',
    year: '1830–1832',
    originalLang: 'French',
    catalogOpus: 'Op. 9 No. 1',
    detailedIntro:
      'As Chopin\'s first published nocturne, Op. 9 No. 1 immediately establishes his poetic voice. Melancholic improvisatory lines—complete with dreamy 11- and 22-note fiorituras—hover above luminous 6/4 arpeggios.\n\nA radiant Db-major middle section brings warm consolation in singing octaves before returning to twilight and a gentle major-third close.',
    practiceTips: [
      'Relax the hand naturally across Bb minor\'s five black keys instead of curling fingers awkwardly.',
      'Keep the 6/4 left-hand pulse steady so irregular right-hand embellishments float effortlessly above it.',
      'Bring a warm, rounded tone to the Db-major octave theme with supple wrist weight.',
    ],
  },
  'chopin-nocturne-20': {
    description: 'Poignant C#-minor posthumous nocturne marked "Lento con gran espressione," famous from "The Pianist."',
    techniqueFocus: ['Expressive pacing', 'Cantabile line', 'Syncopated middle', 'Feather-light scales'],
    eraOrStyle: 'Romantic · Lyrical Nocturne',
    year: '1830',
    originalLang: 'French / Italian',
    catalogOpus: 'Op. posth. / B. 49 (WN 37)',
    detailedIntro:
      'Written in 1830 for Chopin\'s sister Ludwika to practice themes from his Second Piano Concerto, this deeply moving nocturne remained unpublished until after his death. Featured memorably in the Oscar-winning film "The Pianist," it has become an emblem of quiet dignity and grief.\n\nIts compact arc moves from solemn bell-like chords through aching melody to shimmering cascading scales.',
    practiceTips: [
      'Respect the "Lento con gran espressione" marking—give long melody notes full room to speak and decay.',
      'Bring out the brisk, poignant contrast of the syncopated central dance memory.',
      'Group the closing rapid scales slowly by beat before brushing them delicately upward.',
    ],
  },
  'chopin-prelude-4': {
    description: 'Compact 25-bar E-minor masterpiece descending through hypnotic chromatic bass chords beneath sighing long tones.',
    techniqueFocus: ['Chromatic chord voicing', 'Close-key legato', 'Subtle phrasing', 'Clean pedal shifts'],
    eraOrStyle: 'Romantic · Miniature Prelude',
    year: '1838–1839',
    originalLang: 'French',
    catalogOpus: 'Op. 28 No. 4',
    detailedIntro:
      'Penned during Chopin\'s stormy winter on Mallorca with George Sand and famously played at his funeral, this 25-measure prelude distills intense sorrow into bare essentials.\n\nWhile the right hand lingers on quiet repeated sighs, the left hand sinks relentlessly down by half-steps, surging briefly at bars 16–18 before collapsing into silence.',
    practiceTips: [
      'Listen intently with every chord change: keep left-hand keys glued close, soft, and unified.',
      'Shape each seemingly simple long tone with subtle breathing dynamics rather than flat strikes.',
      'Change the damper pedal precisely on each chromatic shift to preserve harmonic clarity.',
    ],
  },
  'chopin-waltz-a-minor': {
    description: 'Charming posthumous salon waltz pairing intimate A-minor lyricism with a sparkling E7 arpeggio flourish.',
    techniqueFocus: ['Waltz accompaniment', 'Graceful rubato', 'E7 arpeggio run', 'Simple polyphony'],
    eraOrStyle: 'Romantic · Salon Waltz',
    year: '1843–1848',
    originalLang: 'French',
    catalogOpus: 'Op. posth. / B. 150',
    detailedIntro:
      'Published posthumously, this graceful A-minor waltz offers the most approachable gateway to authentic Chopin phrasing—free of intimidating stretches yet brimming with aristocratic melancholy.\n\nIts swaying triple meter features a signature cascading E7 arpeggio that sparkles like a passing breeze before returning to its wistful refrain.',
    practiceTips: [
      'Keep the "bass-chord-chord" waltz left hand light and buoyant on beats two and three.',
      'Isolate the triplet ornament and rapid E7 arpeggio slowly until they flow smoothly without hesitation.',
      'Apply gentle poetic rubato so every phrase reads like a whispered verse.',
    ],
  },
  'chopin-waltz-op64-2': {
    description: 'Poetic C#-minor waltz weaving pensive grace, a whirling eighth-note spiral, and a tender Db-major interlude.',
    techniqueFocus: ['Character contrast', 'Fluid eighth-note runs', 'Enharmonic modulation', 'Wrist flexibility'],
    eraOrStyle: 'Romantic · Poetic Piano Waltz',
    year: '1847',
    originalLang: 'French',
    catalogOpus: 'Op. 64 No. 2',
    detailedIntro:
      'Paired with the exuberant "Minute Waltz" in Chopin\'s last published waltz opus, this C#-minor gem was written for the soul rather than the ballroom.\n\nThree vivid moods converse throughout: a reflective opening sigh, a glittering Più mosso whirl of running eighths, and a serene Db-major sanctuary.',
    practiceTips: [
      'Define three clear tonal palettes: introspective opening, breezy running middle, and warm singing Db section.',
      'Release forearm tension during the continuous eighth-note whirl by letting the wrist ripple gently.',
      'Stay mentally sharp during the enharmonic switch between four-sharp C# minor and five-flat Db major.',
    ],
  },
  'chopin-ballade-1': {
    description: 'Epic G-minor romantic narrative rising from mysterious calm through soaring lyricism into a blazing Presto coda.',
    techniqueFocus: ['Long-form pacing', '6/4 narrative pulse', 'Virtuosic chords', 'Coda stamina'],
    eraOrStyle: 'Romantic · Narrative Piano Ballade',
    year: '1831–1835',
    originalLang: 'French',
    catalogOpus: 'Op. 23',
    detailedIntro:
      'Often hailed as a crown jewel of 19th-century piano literature, Chopin\'s First Ballade pioneered the large-scale wordless narrative genre for solo keyboard.\n\nBeginning with a solemn, questioning intro, two contrasting themes evolve through luminous longing, heroic bravura, and scherzando brilliance before erupting into a scorching Presto con fuoco coda.',
    practiceTips: [
      'Break the monumental form into manageable sections: intro, Theme 1, Eb Theme 2, development, and coda.',
      'Build narrative architecture and harmonic direction slowly before pushing virtuosic tempos.',
      'Use full-arm release and resonant pedaling on climactic chords to avoid tight forearms.',
    ],
  },
  'bach-prelude-1': {
    description: 'Luminous 35-bar C-major prelude of unbroken, glassy arpeggios opening The Well-Tempered Clavier.',
    techniqueFocus: ['Evenness of tone', 'Harmonic listening', 'Legato control', 'Delicate pedal'],
    eraOrStyle: 'Baroque · Polyphonic Prelude',
    year: '1722',
    originalLang: 'German',
    catalogOpus: 'BWV 846',
    detailedIntro:
      'Opening the towering Well-Tempered Clavier Book I, Bach\'s Prelude No. 1 radiates astonishing simplicity: thirty-five bars spun almost entirely from one flowing broken-chord pattern.\n\nIts serene transparency later inspired Charles Gounod to layer his famous "Ave Maria" melody right over the top.',
    practiceTips: [
      'Strive for liquid, perfectly even sixteenth notes with zero accidental poking accents.',
      'Listen closely to subtle harmonic tension shifts—especially the diminished sevenths and prolonged G pedal.',
      'Practice without pedal first to build pure finger legato, then add one light change per bar.',
    ],
  },
  'bach-prelude-2': {
    description: 'Driving C-minor toccata-like prelude pairing razor-tight mirrored sixteenths with a dramatic cadenza close.',
    techniqueFocus: ['Finger velocity', 'Two-hand alignment', 'Relaxed wrist', 'Hidden melody lines'],
    eraOrStyle: 'Baroque · Toccata Prelude',
    year: '1722',
    originalLang: 'German',
    catalogOpus: 'BWV 847',
    detailedIntro:
      'Immediately following the stillness of No. 1, Bach unleashes relentless energy in Prelude No. 2. Both hands interlock in crisp, clockwork sixteenth-note patterns rushing forward until a sudden Presto-to-Adagio recitative flourish resolves into radiant C major.\n\nIts kinetic texture has inspired modern crossover hits including "G Minor Bach."',
    practiceTips: [
      'Drill alignment daily with slow, even practice and dotted-rhythm variations to build effortless stamina.',
      'Keep wrists loose and bouncy so speed originates in nimble fingertips, not locked forearms.',
      'Spotlight the latent melodic contours hidden in the top notes and moving bass line.',
    ],
  },
  'air-on-the-g-string': {
    description: 'Noble G-major arrangement of Bach\'s Orchestral Suite No. 3 slow movement with long singing lines and walking bass.',
    techniqueFocus: ['Bow-like legato', 'Walking bass', 'Voice separation', 'Refined pedal'],
    eraOrStyle: 'Baroque · Orchestral Air Transcription',
    year: 'c. 1731',
    originalLang: 'French / German',
    catalogOpus: 'BWV 1068 (2nd Mvt.)',
    detailedIntro:
      'From Bach\'s Orchestral Suite No. 3 in D major, this serene slow movement earned its poetic nickname after violinist August Wilhelmj arranged it in 1871 to be played entirely on the rich lowest G string.\n\nThis warm G-major piano transcription pairs stately walking octave bass with soaring, cello-like melody.',
    practiceTips: [
      'Imagine drawing a continuous violin bow across long sustained melody tones without letting sound drop abruptly.',
      'Keep the walking bass dignified, soft, and smoothly connected rather than detached.',
      'Refresh the pedal softly to blend singing Baroque phrasing with resonant warmth.',
    ],
  },
  'toccata-and-fugue': {
    description: 'Iconic Gothic D-minor organ masterpiece adapted for piano with booming arpeggios and tight fugal counterpoint.',
    techniqueFocus: ['Dramatic pauses', 'Diminished-7th runs', 'Fugal voicing', 'Arm weight'],
    eraOrStyle: 'Baroque · Organ Transcription',
    year: 'c. 1704–1708',
    originalLang: 'German',
    catalogOpus: 'BWV 565',
    detailedIntro:
      'Few openings rival the instant cathedral drama of the three-note motif (A–G–A) launching BWV 565. Cascading diminished-seventh arpeggios, towering pauses, and tightly woven fugal entrances made it the world\'s most famous organ work.\n\nThough scholars debate details of its authorship, its thrilling keyboard drama endures unmistakably.',
    practiceTips: [
      'Command the opening mordent cleanly and honor the rests so the cathedral echo feels huge.',
      'Learn fast descending arpeggios in slow hand positions, driven smoothly by arm shift.',
      'Keep fugue entries crystal clear by spotlighting the subject whenever it shifts registers.',
    ],
  },
  'bach-g-minor': {
    description: 'High-energy classical-crossover piano solo by Luo Ni inspired by Bach\'s BWV 847 patterns.',
    techniqueFocus: ['High-density runs', 'Modern groove', 'Close-key speed', 'Shallow pedal'],
    eraOrStyle: 'Modern Classical Crossover · Viral Piano Solo',
    year: '2010',
    originalLang: 'English',
    catalogOpus: 'Luo Ni (2010, inspired by BWV 847)',
    detailedIntro:
      'Despite its Baroque-sounding name, "G Minor Bach" is an original 2010 crossover composition written by 18-year-old Chinese musician Luo Ni, blending the precision of Bach\'s C-minor Prelude (BWV 847) with driving pop harmonies.\n\nPropulsive rhythmic bass and exhilarating right-hand passages made it an international favorite in rhythm games and online videos.',
    practiceTips: [
      'Start 40% slower by measure so every high-density right-hand note rings cleanly without dropping.',
      'Anchor the left hand like a tight modern drumbeat driving the G-minor groove.',
      'Keep fingertips close to the keys and use short, shallow pedal so fast figures stay razor sharp.',
    ],
  },
  'mozart-sonata-16': {
    description: 'Radiant C-major "Sonata facile" showcasing airy Alberti accompaniment and pearl-like sixteenth-note scales.',
    techniqueFocus: ['Alberti balance', 'Clean C/G scales', 'Transparent touch', 'Light pedal'],
    eraOrStyle: 'Classical · Piano Sonata',
    year: '1788',
    originalLang: 'German / Italian',
    catalogOpus: 'K. 545 (1st Mvt.)',
    detailedIntro:
      'Listed modestly by Mozart as "a little piano sonata for beginners," K. 545 exposes every tiny flaw under its pure Classical sunlight—earning the adage that Mozart is deceptively simple to read yet hardest to perfect.\n\nIts buoyant Allegro blends symmetrical phrasing, silky Alberti bass, and sparkling scale cascades.',
    practiceTips: [
      'Keep the left-hand Alberti figure feather-light and even, staying well behind the singing right hand.',
      'Aim for horizontal wrist glide during scale crossings so every note gleams like matched pearls.',
      'Try playing with little to no pedal to savor authentic Classical clarity.',
    ],
  },
  lacrimosa: {
    description: 'Haunting 12/8 Requiem movement adapted in A minor with weeping chromatic ascents and cathedral chords.',
    techniqueFocus: ['Chromatic crescendo', '12/8 tidal pulse', 'Chordal voicing', 'Resonant pedal'],
    eraOrStyle: 'Classical · Sacred Choral Transcription',
    year: '1791',
    originalLang: 'Latin',
    catalogOpus: 'K. 626 (transposed from D minor to A minor)',
    detailedIntro:
      'Composed in Mozart\'s final year as part of his unfinished Requiem, "Lacrimosa" carries one of music\'s most heartbreaking openings—legend holds Mozart penned only its first eight sighing chromatic bars before his student Süssmayr completed the score.\n\nThis solo piano version sets the sorrowful 12/8 lament cleanly in A minor.',
    practiceTips: [
      'Build the opening ascending chromatic line slowly from hush to soaring choral anguish.',
      'Keep the rocking 12/8 pulse dignified and broad rather than hurried.',
      'Support full chords from the palm bridge while refreshing pedal gracefully for solemn hall resonance.',
    ],
  },
  'clair-de-lune': {
    description: 'Debussy\'s luminous Db-major Impressionist nocturne shimmering from suspended chords into liquid arpeggios.',
    techniqueFocus: ['Feather-soft voicing', 'Hazy pedaling', 'Layered arpeggios', 'Rubato phrasing'],
    eraOrStyle: 'Impressionist · Piano Suite Movement',
    year: '1890 (revised 1905)',
    originalLang: 'French',
    catalogOpus: 'Suite bergamasque, L. 75 (3rd Mvt.)',
    detailedIntro:
      'Inspired by Paul Verlaine\'s symbolist poem, "Clair de Lune" evokes silvery moonlight rippling across a quiet garden fountain. Debussy trades rigid Classical contours for velvety five-flat Db-major harmony, floating double notes, and shimmering broken chords.\n\nFrom hushed opening stillness it blossoms into an undulating Un poco mosso wave before melting back into night.',
    practiceTips: [
      'Stroke keys softly with cushioned finger pads so the opening pp chords float cleanly together.',
      'Use generous yet attentive pedal—blend shimmering colors while clearing muddiness on bass shifts.',
      'In the arpeggiated middle section, highlight top melody and low harmony while skimming inner ripples lightly.',
    ],
  },
  'arabesque-no-1': {
    description: 'Breezy E-major Impressionist miniature built around floating 3-against-2 triplet interlocks.',
    techniqueFocus: ['3-against-2 polyrhythm', 'E-major black keys', 'Graceful rubato', 'Pedal shimmer'],
    eraOrStyle: 'Early Impressionist · Lyrical Piano Miniature',
    year: '1888–1891',
    originalLang: 'French',
    catalogOpus: 'Deux Arabesques, L. 66 No. 1',
    detailedIntro:
      'Composed by the young Debussy, the First Arabesque translates the swirling organic curves of Moorish ornament and ballet into luminous keyboard sound.\n\nIts buoyant E-major triplets weave gracefully against left-hand eighth notes, creating an airy sense of weightlessness.',
    practiceTips: [
      'Solve the signature 3-against-2 cross-rhythm patiently at a slow tempo before feeling its smooth swing.',
      'Let the hand settle comfortably onto E major\'s four sharps for fluid, unforced arpeggios.',
      'Open the tone gently during the bright A-major middle episode before floating back to the opening motif.',
    ],
  },
  'gymnopedie-no-1': {
    description: 'Erik Satie\'s timeless, weightless D-major meditation swaying gently between Gmaj7 and Dmaj7 chords.',
    techniqueFocus: ['Spacious pacing', 'Soft chord landings', 'Minimalist voicing', 'Long decay'],
    eraOrStyle: 'French Modernist / Proto-Minimalism · Ambient Piano',
    year: '1888',
    originalLang: 'French',
    catalogOpus: 'Trois Gymnopédies, No. 1',
    detailedIntro:
      'Marked "Lent et douloureux" (slow and painfully), the 22-year-old Erik Satie\'s First Gymnopédie feels like time standing completely still. Two gently swaying major-seventh chords cradle sparse, crystalline melody tones.\n\nIts serene minimalism foreshadowed both Impressionism and modern ambient music.',
    practiceTips: [
      'Resist rushing—simplicity rewards patience, letting every chord hang and fade naturally.',
      'Catch low bass roots gently with the pedal before whispering the mid-register chords above.',
      'Let melody notes drop softly like translucent raindrops without breaking the hushed spell.',
    ],
  },
  'gnossienne-no-1': {
    description: 'Hypnotic, exotic Satie miniature spiraling through F-minor augmented-second intervals and quiet grace notes.',
    techniqueFocus: ['Augmented-second color', 'Grace-note snap', 'Hypnotic left hand', 'Free phrasing'],
    eraOrStyle: 'French Modernist · Avant-Garde Miniature',
    year: '1890',
    originalLang: 'French',
    catalogOpus: 'Trois Gnossiennes, No. 1',
    detailedIntro:
      'Published without traditional barlines or time signatures and sprinkled with quirky French instructions, Satie\'s Gnossienne No. 1 conjures misty mystery through sinuous augmented-second intervals and hypnotic bass repetition.',
    practiceTips: [
      'Savor the exotic tension of the augmented second (Db–E) with light, flicked grace notes.',
      'Keep the left-hand bass-and-chord ostinato softly muted and trance-like.',
      'Shape phrases like quiet, reflective whispers with unhurried pauses between statements.',
    ],
  },
  'liebestraum-no-3': {
    description: 'Liszt\'s ardent Ab-major nocturne rising through glittering cadenzas to a passionate romantic climax.',
    techniqueFocus: ['Inner-voice projection', 'Cascading cadenzas', 'Modulatory climax', 'Lush pedaling'],
    eraOrStyle: 'Romantic · Lyrical Virtuoso Nocturne',
    year: '1850',
    originalLang: 'German',
    catalogOpus: 'S. 541 No. 3',
    detailedIntro:
      'Originally written as a vocal setting of Ferdinand Freiligrath\'s poem "O lieb, so lang du lieben kannst" ("O love, as long as you can love"), Liszt\'s Third Liebestraum glows with passionate nostalgia.\n\nFrom a velvety middle-register melody framed by sweeping arpeggios, two dazzling cadenzas launch a radiant climax before resolving in peaceful prayer.',
    practiceTips: [
      'Carve out the hidden central melody distinctly between both hands while keeping surrounding arpeggios hushed.',
      'Break both glittering cadenzas into small hand-shape chunks slowly before blending them fluidly.',
      'Release broadly through the B-major / C-major climaxes, then unwind softly into the closing hymn.',
    ],
  },
  'la-campanella': {
    description: 'Liszt\'s legendary G#-minor showpiece of two-octave bell leaps, rapid repeated notes, and crystalline trills.',
    techniqueFocus: ['Two-octave leaps', 'Repeated-note agility', 'Sparkling trills', 'Light bravura'],
    eraOrStyle: 'Romantic · Transcendental Virtuoso Etude',
    year: '1851',
    originalLang: 'Italian',
    catalogOpus: 'Grandes études de Paganini, S. 141 No. 3',
    detailedIntro:
      'Inspired by Niccolò Paganini\'s fiery violin concerto finale, Liszt finalized "La Campanella" ("The Little Bell") in 1851 as a dizzying portrait of silver bells dancing in night air.\n\nTreacherous high-register leaps spanning over two octaves, rapid repetitions, and glittering trills demand total poise and lightness.',
    practiceTips: [
      'Relax the pinky instantly upon landing each wide leap and glide horizontally with eyes aimed ahead.',
      'Dissect every variation—leaps, double notes, trills, chromatic rushes—methodically at slow practice speeds.',
      'Keep the overall sound crisp and silvery rather than pounding out thick heaviness.',
    ],
  },
  'schubert-serenade': {
    description: 'Liszt\'s faithful solo transcription of Schubert\'s tender D-minor Serenade with guitar-like accompaniment and echo canon.',
    techniqueFocus: ['Guitar-like pulse', 'Echo voice balance', 'Triplet rubato', 'Clean pedaling'],
    eraOrStyle: 'Early Romantic · Art Song Transcription',
    year: '1828 (arr. Liszt 1838)',
    originalLang: 'German',
    catalogOpus: 'D. 957 No. 4 / S. 560 No. 7',
    detailedIntro:
      'Drawn from Schubert\'s final song cycle "Schwanengesang," "Ständchen" whispers a lover\'s moonlit longing beneath a swaying guitar-like pulse. Liszt\'s 1838 solo transcription remarkably captures both voice and accompaniment, even weaving in a poignant mid-register echo canon.',
    practiceTips: [
      'Sing the opening D-minor triplet phrase tenderly without rushing its wistful breath.',
      'Separate primary melody (warm, full) from the echoing inner answer (soft, distant).',
      'Keep left-hand plucked chords light and refresh the damper pedal cleanly for clear night-air resonance.',
    ],
  },
  'ave-maria': {
    description: 'Serene Bb-major prayer unfolding long glowing phrases above continuous harp-like sextuplet arpeggios.',
    techniqueFocus: ['Sustained cantabile', 'Soft sextuplets', 'Even wrist glide', 'Warm pedal'],
    eraOrStyle: 'Early Romantic · Lyrical Song Transcription',
    year: '1825',
    originalLang: 'German / Latin',
    catalogOpus: 'Op. 52 No. 6, D. 839',
    detailedIntro:
      'Composed by Schubert in 1825 as "Ellen\'s Third Song" from Walter Scott\'s "The Lady of the Lake," this radiant Bb-major hymn later merged with the Latin "Ave Maria" text to become one of music\'s most comforting melodies.\n\nRippling sextuplet broken chords cradle the stately vocal line like a gentle harp.',
    practiceTips: [
      'Project the slow upper melody smoothly with consistent singing weight through every long tie.',
      'Keep the dense middle sextuplets hushed like a whisper so they never mask the vocal arch.',
      'Refresh the pedal cleanly with each measure\'s harmony to balance clarity and halo.',
    ],
  },
  'swan-lake': {
    description: 'Tchaikovsky\'s mournful B-minor ballet theme soaring from hushed oboe-like longing to dramatic swells.',
    techniqueFocus: ['B-minor lyricism', 'Harp-like arpeggios', 'Dotted poise', 'Dynamic arc'],
    eraOrStyle: 'Romantic · Russian Ballet Theme Arrangement',
    year: '1875–1876',
    originalLang: 'Russian',
    catalogOpus: 'Op. 20 (Act II Main Theme)',
    detailedIntro:
      'Originally scored for soulful oboe over rippling harp in Act II of Tchaikovsky\'s immortal ballet "Swan Lake," this B-minor theme paints the tragic elegance of Princess Odette gliding across a moonlit lake.',
    practiceTips: [
      'Give every long tone and dotted rhythm in B minor (F#, C#) noble, aching vocal tension.',
      'Keep left-hand broken chords silky and uniform like harp ripples beneath the swan motif.',
      'Lean generously into the high-register climax before receding back into hushed stillness.',
    ],
  },
  'waltz-of-the-flowers': {
    description: 'Radiant D-major ballet waltz overflowing with lush harmonies, sweeping triple lift, and wide bass leaps.',
    techniqueFocus: ['Grand waltz lift', 'Chord voicing', 'Left-hand leaps', 'D-major sparkle'],
    eraOrStyle: 'Late Romantic · Ballet Waltz Arrangement',
    year: '1892',
    originalLang: 'Russian',
    catalogOpus: 'The Nutcracker, Op. 71',
    detailedIntro:
      'The glittering centerpiece of Act II of "The Nutcracker," Tchaikovsky\'s "Waltz of the Flowers" sweeps listeners into the Kingdom of Sweets with sumptuous D-major horns, cascading strings, and joyful grace.',
    practiceTips: [
      'Give beat one buoyant depth while lifting beats two and three gracefully like unfolding petals.',
      'Highlight the uppermost soprano note in thick double-note chords for stage-ready brilliance.',
      'Guide wide left-hand bass-to-chord jumps smoothly along curved wrist arcs.',
    ],
  },
  'sugar-plum-fairy': {
    description: 'Mischievous E-minor miniature sparkling with crystalline staccato touches mimicking Tchaikovsky\'s celesta.',
    techniqueFocus: ['Crisp staccato', 'Pizzicato bass', 'Light runs', 'Minimal pedal'],
    eraOrStyle: 'Late Romantic · Fantasy Ballet Miniature',
    year: '1892',
    originalLang: 'Russian',
    catalogOpus: 'The Nutcracker, Op. 71',
    detailedIntro:
      'After discovering the newly invented celesta in Paris in 1891, Tchaikovsky quietly imported one to St. Petersburg to debut its glassy chime in "Dance of the Sugar Plum Fairy."\n\nIts tiptoeing E-minor rhythm and flickering descending flourishes delight pianists of all levels.',
    practiceTips: [
      'Use crisp, dry fingertip staccato with minimal pedal to evoke glistening celesta bells.',
      'Keep the left-hand pizzicato-style bass tight and playful to frame the nocturnal sparkle.',
      'Brush through the cascading upper ornaments feather-lightly like scattered stardust.',
    ],
  },
  'hungarian-dance-5': {
    description: 'Fiery G-minor Gypsy dance exploding with sudden slow-to-fast swings, punchy syncopations, and stage bravura.',
    techniqueFocus: ['Tempo contrasts', 'Syncopated snap', 'Tight bass jumps', 'Dynamic drama'],
    eraOrStyle: 'Romantic · Hungarian Folk-Style Dance',
    year: '1869',
    originalLang: 'German',
    catalogOpus: 'WoO 1 No. 5 (solo arr. in G minor)',
    detailedIntro:
      'Born from Brahms\'s youthful touring with Hungarian violinist Ede Reményi, Hungarian Dance No. 5 captures the exhilarating push-and-pull of the csárdás—alternating brooding sighs with blazing, foot-stomping rushes.',
    practiceTips: [
      'Commit boldly to extreme contrasts between stretched, soulful slow phrases and crisp lightning dashes.',
      'Keep dotted rhythms and syncopations taut and elastic.',
      'Anchor rapid climax passages with compact, energetic left-hand accompaniment.',
    ],
  },
  'flight-of-the-bumblebee': {
    description: 'Breakneck chromatic speed showcase originally written as an orchestral interlude in Rimsky-Korsakov\'s opera.',
    techniqueFocus: ['Chromatic fingering', 'Close-key agility', 'Relaxed forearm', 'Metric accents'],
    eraOrStyle: 'Late Romantic · Virtuoso Speed Showpiece',
    year: '1899–1900',
    originalLang: 'Russian',
    catalogOpus: 'The Tale of Tsar Saltan, Act III',
    detailedIntro:
      'Originally depicting a prince magically transformed into a buzzing bee in Rimsky-Korsakov\'s opera "The Tale of Tsar Saltan," this whirlwind of uninterrupted chromatic sixteenths became a legendary keyboard test piece thanks to transcriptions by Rachmaninoff and Cziffra.',
    practiceTips: [
      'Build up from 50% speed using reliable chromatic fingerings (3 on black keys, 1/2 on white pairs).',
      'Stay glued right on top of the keys with loose forearms—smaller motions unlock higher speed.',
      'Place light metric nudges on downbeats and harmonic turns so the swarm stays sharply sculpted.',
    ],
  },
  passacaglia: {
    description: 'Dramatic A-minor ground-bass variations escalating from lonely sighs into sweeping orchestral surges.',
    techniqueFocus: ['Ground-bass focus', 'Variation pacing', 'Texture building', 'Pedal layering'],
    eraOrStyle: 'Baroque Theme / Romantic Variation Arrangement',
    year: '1720 / 1894',
    originalLang: 'Italian / English',
    catalogOpus: 'HWV 432 (arr. Halvorsen; transposed to A minor)',
    detailedIntro:
      'First written as the finale of Handel\'s 1720 Harpsichord Suite No. 7 and transformed by Johan Halvorsen in 1894 into a fiery string duo, this unforgettable four-bar progression builds relentless dramatic momentum.\n\nThis piano arrangement in A minor tracks every step from solitary whisper to thunderous virtuosity.',
    practiceTips: [
      'Memorize the repeating four-bar bass progression cleanly so the left hand grounds the variations effortlessly.',
      'Keep a disciplined macro pulse as right-hand note density multiplies from quarters to rapid sixteenths.',
      'Shift tone color, weight, and pedal depth deliberately at each new variation entrance.',
    ],
  },
  'hungarian-sonata': {
    description: 'Cinematic C-minor modern classic weaving crystalline upper-register arpeggios over dramatic bass waves.',
    techniqueFocus: ['High-register sparkle', 'Three-flat wrist arcs', 'Dramatic swells', 'Pedal shaping'],
    eraOrStyle: 'Modern New Age · Romantic Light Piano',
    year: '1997',
    originalLang: 'French',
    catalogOpus: 'Paul de Senneville (1997)',
    detailedIntro:
      'Also penned by "Mariage d\'Amour" composer Paul de Senneville for Richard Clayderman\'s 1997 album "Les Rendez-vous du Hasard," "Hungarian Sonata" blends Eastern European melancholy with sleek cinematic arpeggios across the high register.',
    practiceTips: [
      'Keep extreme high-register strikes (Eb7–G6) crystalline and luminous without harsh percussive snap.',
      'Relax into smooth curved wrist motions across wide C-minor broken chords (Bb, Eb, Ab).',
      'Refresh pedal cleanly per measure to sustain expansive film-score resonance.',
    ],
  },
  'the-entertainer': {
    description: 'Scott Joplin\'s witty C-major ragtime classic balancing steady stride bass with bouncy syncopated tunes.',
    techniqueFocus: ['Relaxed ragtime pulse', 'Stride left-hand jumps', 'Syncopation', 'Dry articulation'],
    eraOrStyle: 'Ragtime · Early American Jazz Precursor',
    year: '1902',
    originalLang: 'English',
    catalogOpus: '1902 Ragtime Two-Step',
    detailedIntro:
      'Composed by the "King of Ragtime" Scott Joplin in 1902 and revived globally as the theme to the 1973 Oscar-winning film "The Sting," "The Entertainer" charms with crisp wit and sunny syncopation.\n\nJoplin famously insisted: "It is never right to play ragtime fast."',
    practiceTips: [
      'Honor Joplin\'s warning—choose a poised, unhurried tempo so the vintage swagger shines.',
      'Practice the left-hand "boom-chick" stride leaps alone until spatial accuracy feels automatic.',
      'Keep right-hand syncopation bouncy and crisp with minimal pedal.',
    ],
  },
  'maple-leaf-rag': {
    description: 'Joplin\'s landmark million-selling Ab-major ragtime showcase built on exuberant stride jumps and crisp syncopation.',
    techniqueFocus: ['Ab-major stride leaps', 'Syncopated octaves', 'Sectional contrast', 'Steady groove'],
    eraOrStyle: 'Ragtime · Early American Jazz Classic',
    year: '1899',
    originalLang: 'English',
    catalogOpus: '1899 Classic Ragtime',
    detailedIntro:
      'Published in 1899 and named after the Maple Leaf Club in Sedalia, Missouri, this buoyant Ab-major masterpiece became the first piece of sheet music to sell a million copies, cementing the standard ragtime blueprint and shaping early jazz.',
    practiceTips: [
      'Use Ab major\'s ergonomic black keys to anchor wide left-hand octave-to-chord stride jumps securely.',
      'Keep brisk right-hand syncopated octaves springy and relaxed with a poised walking groove.',
      'Bring bright, soaring freshness to the Db-major Trio section.',
    ],
  },

  // ===== Mandopop Classics: Jay Chou (23), JJ Lin (16), Eason Chan (6) =====
  'pop-063': {
    description: 'Bittersweet G-major film ballad unfolding from a transparent piano intro into a soaring rock-inflected chorus.',
    techniqueFocus: ['Delicate piano intro', 'Chorus layering', 'Syncopated melody', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Campus Ballad Rock',
    year: '2007',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Film OST "Secret" (2007)',
    detailedIntro:
      'The closing theme of Jay Chou\'s 2007 directorial debut "Secret," this beloved ballad captures time-crossing young love with a shimmering piano intro, restrained verses, and an explosive, wistful chorus.\n\nPlayed solo in bright yet bittersweet G major, it is an ideal study in dynamic storytelling across verse and chorus.',
    practiceTips: [
      'Keep the intro and opening verse crystal clear around mp to evoke quiet nostalgia.',
      'Add left-hand bass depth in the chorus while letting the top melody soar clearly.',
      'Watch high-register chorus syncopations and refresh the pedal cleanly on each chord root.',
    ],
  },
  'pop-071': {
    description: 'Early E-minor confession paced with spare lyricism, quiet lingering rests, and restrained melodic climbs.',
    techniqueFocus: ['Unhurried pacing', 'Pickup legato', 'Top-voice projection', 'Dynamic arc'],
    eraOrStyle: 'Mandopop · Slow Ballad',
    year: '2001',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'EP "Fantasy Plus" (first sung by SBDW, 1998)',
    detailedIntro:
      'One of Jay Chou\'s earliest heartbreaking compositions—first recorded by the group SBDW in 1998 and rearranged by Chou for his 2001 EP "Fantasy Plus"—this ballad relies solely on poignant melody and stark honesty rather than flashy production.\n\nIts plaintive E-minor contour makes it a moving exercise in singing touch.',
    practiceTips: [
      'Keep the tempo unhurried and allow gentle breathing space at the end of verse phrases.',
      'Connect pickup notes smoothly into the chorus while tucking inner accompaniment behind.',
      'Shape gradual swells and fades to carry the quiet loneliness of the line.',
    ],
  },
  'pop-074': {
    description: 'Landmark G-major Chinese-style R&B ballad blending pentatonic elegance with understated groove.',
    techniqueFocus: ['Pentatonic phrasing', 'Gentle syncopation', 'Open textures', 'Subtle pedal'],
    eraOrStyle: 'Mandopop · Pentatonic R&B ("Zhongguo Feng")',
    year: '2003',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Yeh Hui-Mei" (2003)',
    detailedIntro:
      'Featured on Jay Chou\'s 2003 album "Yeh Hui-Mei" with lyrics by Vincent Fang, "East Wind Breaks" sparked a decade-long wave of modern Chinese-style pop by fusing traditional pentatonic melodies with smooth R&B harmony.\n\nOn solo piano, its graceful G-major leaps unfold like a serene ink-wash painting.',
    practiceTips: [
      'Bring out the flowing pentatonic contours and soften phrase endings like plucked silk strings.',
      'Play syncopated chorus transitions with a light, swaying groove rather than stiff blocks.',
      'Leave breathing room in the left hand so the delicate melody stays clear and poised.',
    ],
  },
  'pop-194': {
    description: 'Tear-jerking E-major cinematic ballad building slowly from icy whispered intro to an impassioned finale.',
    techniqueFocus: ['E-major sharps', 'Long dynamic build', 'Sustained climax', 'Spacious pedal'],
    eraOrStyle: 'Mandopop · Cinematic Slow Ballad',
    year: '2007',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "On the Run" (2007)',
    detailedIntro:
      'Self-written by Jay Chou for his 2007 album "On the Run," "The Longest Movie" unfolds like a slow-motion montage of frozen memories—rising from hushed solo piano monologue to an aching, unforgettable final climax.\n\nE major\'s four sharps lend a cool, crystalline glow fitting the song\'s filmic mood.',
    practiceTips: [
      'Settle comfortably onto E major\'s four black keys (F#, C#, G#, D#) for velvet tone.',
      'Pace the dynamic curve carefully from extreme pp opening all the way to full f climax.',
      'Sustain final high notes cleanly with supportive pedal for wide cinematic resonance.',
    ],
  },
  'pop-224': {
    description: 'Nostalgic Ab-major R&B piece combining brisk spoken-style syncopation with silky melodic choruses.',
    techniqueFocus: ['Ab-major flats', 'Crisp vs legato contrast', 'R&B syncopation', 'Relaxed wrist'],
    eraOrStyle: 'Mandopop · R&B Narrative Ballad',
    year: '2002',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Eight Dimensions" (2002)',
    detailedIntro:
      'From the 2002 album "Eight Dimensions," "Peninsula Ironbox" plays like a sunlit Taipei film reel, seamlessly blending breezy rhythmic verses with a lush, tender R&B chorus.\n\nArranged in warm Ab major, it balances crisp syncopated touch with relaxed coffeehouse lyricism.',
    practiceTips: [
      'Use relaxed flat fingers across Ab major\'s four black keys for warm, rounded tone.',
      'Keep verse rap-inspired rhythms light and crisp to contrast with the smooth singing chorus.',
      'Highlight the articulated-versus-legato contrast to capture the track\'s signature bounce.',
    ],
  },
  'pop-236': {
    description: 'Sweeping B-major pentatonic epic contrasting delicate zither-like intro figures with soaring choruses.',
    techniqueFocus: ['B-major black keys', 'Crisp vs singing touch', 'Octave bass climax', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Classical Chinese-Style Ballad',
    year: '2005',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "November\'s Chopin" (2005)',
    detailedIntro:
      'From 2005\'s "November\'s Chopin," Vincent Fang\'s poetic imagery and Jay Chou\'s melancholic pentatonic melody elevate "Hair Like Snow" into one of Mandopop\'s signature historical epics.\n\nB major\'s five sharps actually sit remarkably ergonomically beneath natural hand arches.',
    practiceTips: [
      'Embrace B major\'s five black keys—drill the primary chord shapes slowly to feel how naturally they lie.',
      'Play the intro crisply like plucked guzheng strings, then blossom into broad legato in the chorus.',
      'Add low bass weight cleanly in the finale while clearing the pedal on every chord change.',
    ],
  },
  'pop-292': {
    description: 'Iconic F-minor nocturnal classic fusing a hypnotic broken-chord loop with crisp rhythms and hushed longing.',
    techniqueFocus: ['Even intro ostinato', 'Syncopated verse', 'Bass-line clarity', 'Nocturnal tone'],
    eraOrStyle: 'Mandopop · Classical-Crossover Hip-Hop Ballad',
    year: '2005',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "November\'s Chopin" (2005)',
    detailedIntro:
      'Opening Jay Chou\'s acclaimed 2005 album "November\'s Chopin," "Nocturne" swept major Chinese music awards by weaving a haunting looped piano-and-guitar figure with rhythmic poetry and aching melody.\n\nIn misty F minor, its emotional restraint makes every subtle accent count.',
    practiceTips: [
      'Keep the opening broken-chord loop silky, even, and quietly breathing to set the midnight tone.',
      'Articulate tight verse syncopations cleanly before releasing arm weight into the broad chorus.',
      'Use disciplined pedal depth so the descending bass line stays sharp and unmistakable.',
    ],
  },
  'pop-353': {
    description: 'Warm A-major R&B ballad with tender vocal-style turns and an aching, wide-ranging chorus.',
    techniqueFocus: ['A-major sharps', 'R&B melodic turns', 'Wrist shifts', 'Dynamic arc'],
    eraOrStyle: 'Mandopop · R&B Slow Ballad',
    year: '2001',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Fantasy" (2001)',
    detailedIntro:
      'From Jay Chou\'s milestone 2001 album "Fantasy" with lyrics by Vivian Hsu, "Can\'t Speak" remains a timeless portrait of shy, missed confession powered by soaring melodic leaps.\n\nWarm A major frames its heartfelt phrasing naturally for solo piano.',
    practiceTips: [
      'Track A major\'s three sharps (F#, C#, G#) and glide the wrist smoothly across wide chorus leaps.',
      'Add delicate elastic timing to mirror the expressive falsetto turns of R&B singing.',
      'Reserve full dynamic power for the climactic chorus tail rather than peaking too early.',
    ],
  },
  'pop-473': {
    description: 'Deeply poignant F-major ballad building like rising tidewater from quiet apology to cathartic peak.',
    techniqueFocus: ['F-major Bb control', 'Tidal dynamics', 'Octave support', 'Gentle releases'],
    eraOrStyle: 'Mandopop · Dramatic Slow Ballad',
    year: '2004',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Common Jasmin Orange" (2004)',
    detailedIntro:
      'Beloved from 2004\'s "Common Jasmin Orange," "Stranded" pairs gentle waves of verse regret with one of Jay Chou\'s most demanding, heartbreaking chorus ascents.\n\nWarm F major provides a poignant tonal contrast against the song\'s aching farewell.',
    practiceTips: [
      'Anchor the Bb key signature early and keep opening verses quiet and intimate.',
      'Lean on rich left-hand octaves and resonant pedal to lift the soaring chorus climax.',
      'Let phrase-ending long notes taper away softly like receding ocean foam.',
    ],
  },
  'pop-499': {
    description: 'Reflective A-major Brit-pop-tinged ballad inspired by misty Edinburgh streets and gentle balanced phrasing.',
    techniqueFocus: ['Smooth legato', 'Balanced chorus', 'A-major chords', 'Atmospheric pedal'],
    eraOrStyle: 'Mandopop · Brit-Pop Influenced Ballad',
    year: '2012',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Opus 12" (2012)',
    detailedIntro:
      'Recorded for 2012\'s "Opus 12" with lyrics by Vincent Fang and a music video filmed in Edinburgh, "Obviously" breathes cool coastal air through symmetrical, singable phrasing.\n\nClear A-major harmonies make it rewarding for fluid sight-reading and expressive control.',
    practiceTips: [
      'Maintain a graceful, unbroken right-hand line with gentle weight on each chorus entry.',
      'Switch smoothly between broken and block left-hand patterns across F#, C#, and G#.',
      'Shape moderate damper pedal to mirror an open, rain-misty acoustic hall.',
    ],
  },
  'pop-516': {
    description: 'Timeless G-major youth anthem opening with a sparkling picked intro and bright campus-rock chord drive.',
    techniqueFocus: ['Clean picked intro', 'G-major F#', 'Rock-ballad pulse', 'Gentle ritardando'],
    eraOrStyle: 'Mandopop · Campus Rock Ballad',
    year: '2003',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Yeh Hui-Mei" (2003)',
    detailedIntro:
      'From the 2003 album "Yeh Hui-Mei," "Sunny Day" has become a generational anthem of youth nostalgia. Built on clean, unforgettable chords (G–Em–C–D), its acoustic intro sparks instant recognition in concert halls everywhere.\n\nIts accessible G-major layout makes it one of the most popular solo pop piano pieces to learn.',
    practiceTips: [
      'Play the signature broken intro figure briskly and transparently, echoing crisp guitar picking.',
      'Hold F# reliably and deepen the left-hand bass roots to carry the chorus groove.',
      'Ease gently into the closing bars so the familiar melody fades peacefully.',
    ],
  },
  'pop-605': {
    description: 'Playful Ab-major retro R&B classic blending crisp rhythmic drive with sweeping romantic chorus lines.',
    techniqueFocus: ['Retro R&B groove', 'Light rhythmic touch', 'Chorus legato', 'Ab-major agility'],
    eraOrStyle: 'Mandopop · Retro R&B Groove',
    year: '2001',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Fantasy" (2001)',
    detailedIntro:
      'A Golden Melody Award favorite from 2001\'s "Fantasy," "Love Before AD" pairs Jay Chou\'s buoyant R&B sensibility with Vincent Fang\'s whimsical imagery of ancient Babylon and Mesopotamia.\n\nIn bright Ab major, crisp rhythmic snap meets timeless pop charm.',
    practiceTips: [
      'Lean into the lighthearted R&B syncopation instead of hammering stiff square beats.',
      'Keep brisk verse patterns nimble and detached for sharp rhythmic clarity.',
      'Open into smooth connected legato when the broad chorus melody arrives.',
    ],
  },
  'pop-639': {
    description: 'Effervescent E-major pop confection bubbling with crisp staccato bounce and cheerful syncopation.',
    techniqueFocus: ['Buoyant staccato', 'E-major sharps', 'Short clean pedal', 'Playful accents'],
    eraOrStyle: 'Mandopop · Upbeat Campus Pop',
    year: '2007',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "On the Run" (2007)',
    detailedIntro:
      'From 2007\'s "On the Run," "Sweet" sparkles like sunny summer afternoons—pairing brisk, lighthearted rhythms with Vincent Fang\'s playful lyrics.\n\nBright E major rewards nimble fingertips and crisp, bubbly articulation.',
    practiceTips: [
      'Keep touch elastic and buoyant as if fingertips are dancing lightly across the keys.',
      'Stay clean on E major\'s four sharps and keep pedal short so the sparkle never clouds.',
      'Give cheeky upward phrase endings a subtle smile of extra lift.',
    ],
  },
  'pop-702': {
    description: 'Sunny C-major light-rock classic with approachable white-key harmony and breezy rhythmic momentum.',
    techniqueFocus: ['White-key clarity', 'Syncopated bounce', 'Phrase energy', 'Light pedal'],
    eraOrStyle: 'Mandopop · Breezy Campus Rock',
    year: '2001',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Fantasy" (2001)',
    detailedIntro:
      'With lyrics by Vivian Hsu on 2001\'s "Fantasy," "Simple Love" captures pure coastal youth—bikes by the sea, warm sunsets, and effortless optimism.\n\nSet entirely in friendly C major, it is a joyful gateway piece for beginner pop pianists.',
    practiceTips: [
      'With no key-signature accidentals to juggle, focus on buoyant syncopation and balanced hands.',
      'Keep chorus phrases flowing forward with upbeat youthful breath.',
      'Avoid overly heavy pedal so the bright, breezy mood stays crystal clear.',
    ],
  },
  'pop-704': {
    description: 'Brooding Db-major ballad rising from restrained self-questioning into a full-throttle emotional chorus.',
    techniqueFocus: ['Db-major ergonomics', 'Verse-to-chorus swell', 'Octave bass', 'Pedal timing'],
    eraOrStyle: 'Mandopop · Emotional Ballad Rock',
    year: '2014',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Aiyo, Not Bad" (2014)',
    detailedIntro:
      'Self-written for 2014\'s "Aiyo, Not Bad" with a video filmed in Verona, "What Kind of Man" channels raw regret and hesitation into a sweeping ballad-rock arch.\n\nFive-flat Db major feels plush and natural beneath curved fingers on acoustic or 3D keys.',
    practiceTips: [
      'Take advantage of Db major\'s comfortable black-key pads to draw out warm, rounded ballad tone.',
      'Hold verses soft and questioning before bringing full left-hand octaves into the chorus.',
      'Refresh pedal cleanly between rich harmonic turns so emotional intensity stays clear.',
    ],
  },
  'pop-710': {
    description: 'Poetic C-major wuxia-inspired Chinese-style ballad marrying airy pentatonic grace with broad heroic flow.',
    techniqueFocus: ['Pentatonic flow', 'C-major balance', 'Chorus legato', 'Arpeggio backing'],
    eraOrStyle: 'Mandopop · Wuxia Chinese-Style Ballad',
    year: '2012',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Opus 12" (2012)',
    detailedIntro:
      'From 2012\'s "Opus 12," "Mundane Inn" reunites Jay Chou and Vincent Fang for a sweeping martial-arts romance framed in luminous C-major pentatonic lines and flowing ballad harmony.\n\nIts white-key accessibility highlights pure melodic phrasing and poetic contrast.',
    practiceTips: [
      'Keep C-major pentatonic lines airy and crisp in verses, opening wide in the sweeping chorus.',
      'Connect rising chorus phrases smoothly without chopping high notes short.',
      'Let left-hand broken chords flow like wind through bamboo beneath the tune.',
    ],
  },
  'pop-751': {
    description: 'Tender A-major ballad opening like sunset breeze before blooming into broad, luminous legato lines.',
    techniqueFocus: ['Long singing lines', 'Relaxed high register', 'Flowing left hand', 'Open pedal'],
    eraOrStyle: 'Mandopop · Healing Slow Ballad',
    year: '2008',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Capricorn" (2008)',
    detailedIntro:
      'Featured on 2008\'s "Capricorn," "Ocean of Flowers" evokes warm coastal twilight and unwavering longing through expansive, velvety melodies and graceful falsetto contours.\n\nWarm A major makes it an ideal study in seamless legato and phrase breath.',
    practiceTips: [
      'Shape long right-hand melodies like rolling ocean swells, listening closely through sustained decays.',
      'Keep shoulders loose across soaring high notes, letting natural arm weight provide shine.',
      'Keep left-hand arpeggios silky and change pedal smoothly once per harmony.',
    ],
  },
  'pop-757': {
    description: 'Poignant, stately F-major film theme unfolding slowly with solemn pentatonic beauty and spacious pauses.',
    techniqueFocus: ['Slow stately pacing', 'Space & silence', 'Warm finger-pad tone', 'Gentle swell'],
    eraOrStyle: 'Mandopop · Historical Film Ballad',
    year: '2006',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Still Fantasy" / Film "Curse of the Golden Flower"',
    detailedIntro:
      'The award-winning closing theme of Zhang Yimou\'s 2006 epic "Curse of the Golden Flower" (and featured on "Still Fantasy"), "Chrysanthemum Terrace" evokes autumn courtyards and timeless grief through hushed, classical pentatonic writing.\n\nBroad F-major spacing invites soulful, unhurried tone shaping.',
    practiceTips: [
      'Keep Bb secure and treat slow pauses as poetic whitespace rather than dead air.',
      'Use cushioned finger pads close to the keys to mimic warm cello and bamboo flute resonance.',
      'Swell left-hand chords gently at the chorus peak before receding into quiet stillness.',
    ],
  },
  'pop-761': {
    description: 'Pure C-major nostalgic school-days ballad anchored by a delicate sparkling intro and tender phrasing.',
    techniqueFocus: ['Transparent intro', 'Gentle dynamics', 'Even broken chords', 'Clean pedaling'],
    eraOrStyle: 'Mandopop · Nostalgic Campus Ballad',
    year: '2007',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "On the Run" (2007)',
    detailedIntro:
      'Inspired by Jay Chou\'s own school memories, "Dandelion\'s Promise" from 2007\'s "On the Run" drifts back to quiet classrooms and sunlit windows through an instantly endearing C-major piano motif.\n\nSimple, luminous harmonies make it a favorite for beginners and lifelong players alike.',
    practiceTips: [
      'Play the opening motif transparently and evenly, like drifting seeds on a calm breeze.',
      'Contrast plainspoken verses with a slightly fuller, warmer chorus.',
      'Change the damper pedal cleanly on chord shifts to keep the sunlight crystal clear.',
    ],
  },
  'pop-776': {
    description: 'Deeply moving D-major farewell ballad built cleanly on crystalline piano and sweeping string-like swells.',
    techniqueFocus: ['D-major sharps', 'Fragile intro', 'Chorus support', 'Ritardando close'],
    eraOrStyle: 'Mandopop · Film Theme Piano Ballad',
    year: '2010',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "The Era" / Film "Ocean Heaven" (2010)',
    detailedIntro:
      'From 2010\'s "The Era" and serving as the heartfelt theme for the family drama "Ocean Heaven," "Said Goodbye" builds effortlessly from fragile solo piano whispers into a devastating chorus.\n\nBright yet tender D major spotlights balanced hands and wide emotional range.',
    practiceTips: [
      'Lock in F# and C# and keep the opening motif delicate and tender.',
      'Support the soaring chorus melody with rich, steady left-hand broken chords.',
      'Ease into a subtle ritardando on final phrase endings to linger on the farewell.',
    ],
  },
  'pop-779': {
    description: 'Clean A-minor heartbreak ballad opening with stark, clock-like piano solitude before swelling dramatically.',
    techniqueFocus: ['White-key clarity', 'Restrained intro', 'Harmonic minor colors', 'Emotional build'],
    eraOrStyle: 'Mandopop · Piano Heartbreak Ballad',
    year: '2008',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Capricorn" (2008)',
    detailedIntro:
      'Pairing Jay Chou\'s stark piano writing with Vincent Fang\'s aching lyrics ("I understand, no need to speak, love fades, dreams drift"), "Where Is the Promised Happiness" from 2008\'s "Capricorn" remains one of Mandopop\'s definitive breakup anthems.\n\nClear A-minor geography lets players pour focus straight into touch and drama.',
    practiceTips: [
      'Keep the solitary piano opening poised and quiet, like echoes in an empty room.',
      'Notice expressive temporary accidentals coloring the mostly white-key A-minor score.',
      'Deepen bass resonance as the chorus opens to project heartfelt intensity.',
    ],
  },
  'pop-889': {
    description: 'Early Bb-major R&B showpiece weaving elastic free-flowing runs with raw emotional honesty.',
    techniqueFocus: ['Bb-major flats', 'Free R&B phrasing', 'Verse-chorus shift', 'Colorful pedal'],
    eraOrStyle: 'Mandopop · Classic R&B Ballad',
    year: '2000',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Debut Album "Jay" (2000)',
    detailedIntro:
      'Appearing on Jay Chou\'s landmark 2000 debut album "Jay," "Black Humor" stunned listeners with bold harmonic twists and soaring vocal agility—capturing the bittersweet irony of "not understanding your black humor."\n\nStripped to solo piano, its harmonic architecture shines even brighter.',
    practiceTips: [
      'Keep Bb and Eb secure while breathing naturally across sweeping chorus lines.',
      'Embrace elastic R&B syncopation, moving smoothly from quiet speech-like verse to passionate chorus.',
      'Refresh pedal attentively through rich passing chords to preserve color.',
    ],
  },
  'pop-891': {
    description: 'Driving A-major R&B rock anthem launching brisk rhythmic momentum and relentless ascending choruses.',
    techniqueFocus: ['A-major sharps', 'Restrained verse tension', 'Ascending drive', 'Flexible wrist'],
    eraOrStyle: 'Mandopop · R&B Rock Ballad',
    year: '2000',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Debut Album "Jay" (2000)',
    detailedIntro:
      'With lyrics by Vivian Hsu on the 2000 debut album "Jay," "Tornado" swept Mandopop with driving drums, fierce rhythmic urgency, and soaring young energy.\n\nIn luminous A major, it offers exhilarating practice in tight groove and sustained climax.',
    practiceTips: [
      'Hold back verse volume intentionally to create suspense before the storm hits.',
      'Build intensity across repeating chorus phrases rather than flattening them.',
      'Anchor the rhythmic spine firmly while keeping the right wrist supple through peak bars.',
    ],
  },
  'pop-019': {
    description: 'Sweeping D-major futuristic love anthem soaring cleanly from starry intro chimes into grand choruses.',
    techniqueFocus: ['D-major sharps', 'Starry intro touch', 'High-register support', 'Lush arpeggios'],
    eraOrStyle: 'Mandopop · Sci-Fi Slow Ballad',
    year: '2005',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "No. 89757" (2005)',
    detailedIntro:
      'Closing JJ Lin\'s 2005 album "No. 89757," "A Thousand Years Later" tells a poignant tale of devotion from a future android\'s perspective, propelled by dazzling melodic climbs and timeless emotional sweep.\n\nBright D major fits solo piano lyricism beautifully.',
    practiceTips: [
      'Secure F# and C# and touch the opening intro transparently like distant stars.',
      'Let natural arm weight carry high chorus peaks instead of striking harshly.',
      'Keep left-hand broken chords sweeping and airy with spacious pedaling.',
    ],
  },
  'pop-147': {
    description: 'Tender, aching A-major ballad contrasting quiet self-restraint against soaring heartbroken refrains.',
    techniqueFocus: ['Intimate verse touch', 'Breath & phrasing', 'Bass thickness', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Heartbreak Slow Ballad',
    year: '2006',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Cao Cao" (2006)',
    detailedIntro:
      'Featured on JJ Lin\'s 2006 album "Cao Cao" with lyrics by Lin Yifeng, "What You Want Isn\'t Me" stands in tender contrast to the album\'s heroic title track—quietly articulating aching heartbreak ("what you want isn\'t me, shattered beyond outline").\n\nSoft A-major voicing captures every delicate nuance on piano.',
    practiceTips: [
      'Play opening verses softly close to the keys to convey hushed vulnerability.',
      'Give chorus swells natural breathing pauses and warm left-hand bass depth.',
      'Track A major\'s three sharps cleanly and refresh pedal on each harmonic shift.',
    ],
  },
  'pop-149': {
    description: 'Epic Eb-major piano-and-strings tribute rising from quiet mourning into radiant emotional release.',
    techniqueFocus: ['Eb-major flats', 'Unhurried intro', 'Octave bass build', 'Quiet ending'],
    eraOrStyle: 'Mandopop · Symphonic Piano Ballad',
    year: '2013',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Stories Untold" (2013)',
    detailedIntro:
      'Released on JJ Lin\'s 10th-anniversary album "Stories Untold" (2013), "Practice Love" honors a dear friend lost in a tragic plane crash, turning grief and unspoken memory into a noble orchestral-piano tribute.\n\nWarm Eb major delivers resonant emotional gravity.',
    practiceTips: [
      'Keep Bb, Eb, and Ab steady and play the solo piano opening calmly without rushing.',
      'Anchor soaring choruses with firm left-hand octaves supporting radiant right-hand tone.',
      'Unwind softly into the closing whisper, letting silence finish the story.',
    ],
  },
  'pop-197': {
    description: 'Pure C-major early R&B ballad combining nimble melodic phrasing with gentle boyish sincerity.',
    techniqueFocus: ['White-key flow', 'R&B phrasing', 'Warm bass waves', 'Clear pedal'],
    eraOrStyle: 'Mandopop · Early R&B Ballad',
    year: '2003',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Debut Album "Music Voyager" (2003)',
    detailedIntro:
      'From JJ Lin\'s 2003 debut album "Music Voyager" with lyrics by Eric Lin (Zhang Si\'er), "Freeze" expresses the wish to capture a fleeting first encounter forever ("freeze that moment, freeze the day we met").\n\nAccessible C major highlights silky R&B contour and warmth.',
    practiceTips: [
      'Use clean white-key clarity to refine smooth, expressive R&B phrasing.',
      'Keep verses crystalline and lift choruses gently with rolling left-hand broken chords.',
      'Refresh pedal attentively so every phrase gleams clearly.',
    ],
  },
  'pop-315': {
    description: 'Grand Gb-major symphonic ballad progressing from icy solo monologue to breathtaking Prague-orchestra peaks.',
    techniqueFocus: ['Gb-major black keys', 'Spacious opening', 'Full-arm climax', 'Rich legato'],
    eraOrStyle: 'Mandopop · Symphonic Piano Ballad',
    year: '2011',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Lost N Found" (2011)',
    detailedIntro:
      'Recorded in Prague with a full European orchestra for his 2011 album "Lost N Found," "Never Learn" showcases JJ Lin at his most cinematic—moving from stark lonely piano chords to overwhelming cathartic crests.\n\nSix-flat Gb major feels velvety and richly sculptural beneath the hands.',
    practiceTips: [
      'Trust Gb major\'s six black keys—resting hands naturally along them yields silky legato effortlessly.',
      'Leave spacious cold air between opening solo piano phrases.',
      'Unleash grounded full-arm weight at the chorus climax to echo orchestral power.',
    ],
  },
  'pop-359': {
    description: 'Cheerful C-major sweet love song blending breezy bounce with clean beginner-friendly patterns.',
    techniqueFocus: ['Light bounce', 'Simple syncopation', 'Clean white keys', 'Dynamic charm'],
    eraOrStyle: 'Mandopop · Sweet Pop Ballad',
    year: '2010 (orig. Cyndi Wang, 2003)',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "She Says" (2010; first sung 2003)',
    detailedIntro:
      'Originally written by JJ Lin for Cyndi Wang\'s 2003 debut album "Begin..." and later reinterpreted on his own 2010 concept album "She Says," "When You" glows with affectionate everyday warmth.\n\nBright C major makes it an effortless, joyful beginner favorite.',
    practiceTips: [
      'Keep fingertips buoyant and crisp to radiate cheerful warmth across C major.',
      'Line up bouncy chorus syncopations tightly with the simple left-hand groove.',
      'Shape gentle volume lifts between sweet verses and radiant choruses.',
    ],
  },
  'pop-463': {
    description: 'Heartfelt A-major guitar-and-piano ballad driven by honest longing and soaring vocal lines.',
    techniqueFocus: ['A-major sharps', 'Long breath arcs', 'Smooth wrist', 'Even backing'],
    eraOrStyle: 'Mandopop · Nostalgic Ballad',
    year: '2008',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Sixology" (2008)',
    detailedIntro:
      'From 2008\'s "Sixology" ("JJ Lu") with lyrics by Hsing Tseng-Hua, "I Still Miss Her" captures stubborn late-night devotion through unadorned melody ("tell her I don\'t love her... don\'t tell her I still miss her").\n\nClear A major lets singing right-hand arcs take center stage.',
    practiceTips: [
      'Keep F#, C#, and G# reliable and enter verses softly as if speaking to a close friend.',
      'Stay grounded on high chorus ascents to keep tone full rather than harsh.',
      'Keep left-hand broken chords light and refresh pedal cleanly per bar.',
    ],
  },
  'pop-520': {
    description: 'Driving E-minor historical pop-rock anthem fusing crisp martial energy with sweeping dramatic phrasing.',
    techniqueFocus: ['Crisp rock touch', 'Driving octave bass', 'Short pedal', 'Rhythmic grip'],
    eraOrStyle: 'Mandopop · Historical Pop Rock',
    year: '2006',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Cao Cao" (2006)',
    detailedIntro:
      'The electrifying title track of JJ Lin\'s 2006 album "Cao Cao," this East-meets-West anthem fuses electric guitar drive with classical Three Kingdoms drama.\n\nIn punchy E minor, taut rhythms deliver thrilling forward propulsion on piano.',
    practiceTips: [
      'Use crisp, resilient fingertips to mirror biting rock guitar riffs in E minor (F#).',
      'Hold steady rhythmic pulse on driving left-hand octaves without rushing.',
      'Keep pedal tight and crisp so heroic energy stays razor sharp.',
    ],
  },
  'pop-620': {
    description: 'Warm Db-major healing ballad growing softly from quiet reflection into radiant self-confidence.',
    techniqueFocus: ['Db-major warmth', 'Wide lyrical leaps', 'Dynamic contrast', 'Smooth legato'],
    eraOrStyle: 'Mandopop · Healing Slow Ballad',
    year: '2010 (orig. Vivian Hsu, 2005)',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "She Says" (2010; first sung 2005)',
    detailedIntro:
      'Written by JJ Lin and first recorded by Vivian Hsu in 2005 before appearing on his 2010 album "She Says," "Smiling Eyes" celebrates rediscovering joy after heartbreak.\n\nLush five-flat Db major coats every line in warm comfort.',
    practiceTips: [
      'Glide softly on cushioned pads along Db major\'s comfortable black keys.',
      'Prepare wrist shifts smoothly ahead of sweeping chorus intervals.',
      'Draw tender contrast between quiet opening confession and bright release.',
    ],
  },
  'pop-621': {
    description: 'Grand C-major classic rock ballad soaring from hushed longing to raw cathartic peaks.',
    techniqueFocus: ['Wide dynamic range', 'Arm-weight release', 'Phrase silence', 'C-major poise'],
    eraOrStyle: 'Mandopop · Classic Rock Ballad',
    year: '1993 (JJ live cover aired 2017)',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Orig. Zhao Chuan (1993, Jonathan Lee); JJ cover (2017)',
    detailedIntro:
      'Originally written by Jonathan Lee and sung by Zhao Chuan in 1993, this towering classic gained a new wave of listeners through JJ Lin\'s breathtaking piano-and-strings performance on "Sound of My Dream" (aired January 1, 2017).\n\nStark C major places total spotlight on dynamic arc and sincerity.',
    practiceTips: [
      'Use clean C-major simplicity to build an enormous dynamic arc from whisper to roar.',
      'Channel relaxed arm weight into soaring chorus sustains rather than forcing stiff hands.',
      'Pause thoughtfully after quiet verse lines to amplify unspoken emotion.',
    ],
  },
  'pop-643': {
    description: 'Warm Db-major philosophical piano ballad glowing with steady hope and velvet legato lines.',
    techniqueFocus: ['Velvet black-key tone', 'Harmonic listening', 'Measured climax', 'Smooth pedal'],
    eraOrStyle: 'Mandopop · Philosophical Piano Ballad',
    year: '2014',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Genesis" (2014)',
    detailedIntro:
      'From the award-winning 2014 album "Genesis," "Sheng Sheng" reflects on endurance, loss, and enduring love through lush, glowing piano writing.\n\nDb major envelops every progression in calm warmth.',
    practiceTips: [
      'Keep hands loose and silky along Db major\'s black keys for singing tone.',
      'Leave spacious breath through the intro and listen closely to each hopeful chord shift.',
      'Build the chorus nobly and generously without harsh pounding.',
    ],
  },
  'pop-731': {
    description: 'Bright B-major ballad of quiet optimism floating cleanly from tender verses into uplifting wings.',
    techniqueFocus: ['B-major hand shape', 'Luminous treble', 'Flowing left hand', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Uplifting Slow Ballad',
    year: '2003',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Debut Album "Music Voyager" (2003)',
    detailedIntro:
      'Standing alongside "Freeze" on JJ Lin\'s 2003 debut "Music Voyager," "Wings" remains a concert sing-along favorite celebrating gratitude and quiet courage ("flying on the wings you gave me").\n\nRadiant B major lifts the melody with crystalline brightness.',
    practiceTips: [
      'Relax naturally into B major\'s five sharps—practice chord shapes slowly first.',
      'Keep high right-hand tones luminous and buoyant rather than heavy.',
      'Float the left-hand broken chords gently beneath clean harmony-based pedal changes.',
    ],
  },
  'pop-739': {
    description: 'Intense Eb-major piano ballad moving from tense silent distance to an overwhelming cathartic chorus.',
    techniqueFocus: ['Eb-major flats', 'Restrained tension', 'Heavy chordal chorus', 'Syncopated holds'],
    eraOrStyle: 'Mandopop · Dramatic Piano Ballad',
    year: '2009',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Hundred Days" (2009)',
    detailedIntro:
      'Written after JJ Lin recovered from severe vocal cord damage for 2009\'s "Hundred Days," "Back to Back Hug" captures the suffocating silence of two lovers too stubborn to turn around.\n\nRich Eb major amplifies both verse restraint and explosive chorus release.',
    practiceTips: [
      'Hold back verse power early to evoke breathless, anxious stillness.',
      'Lean on grounded left-hand chords to launch the piercing chorus melody.',
      'Count syncopated long tones sharply and refresh pedal cleanly per harmony.',
    ],
  },
  'pop-773': {
    description: 'Iconic G-major classic piano ballad unfolding tenderly from serene solo intro to bittersweet release.',
    techniqueFocus: ['G-major clarity', 'Singing intro', 'Arm-weight swells', 'Soft fade'],
    eraOrStyle: 'Mandopop · Classic Piano Ballad',
    year: '2010 (orig. A-Mei, 2001)',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "She Says" (2010; first sung 2001)',
    detailedIntro:
      'One of JJ Lin\'s earliest breakout compositions—first popularized by A-Mei in 2001 and revisited as a stripped-back piano confession on "She Says" (2010)—"Remember" endures as a staple for pop pianists.\n\nApproachable G major makes phrasing and tonal glow the stars.',
    practiceTips: [
      'Keep F# natural in the hand and touch the quiet intro gently with nostalgic poise.',
      'Build from plainspoken verse into soaring chorus using relaxed wrist weight.',
      'Taper the coda gently in both speed and volume to linger on bittersweet memory.',
    ],
  },
  'pop-790': {
    description: 'Sunny, playful G-major morning love song filled with bouncy R&B swing and lighthearted charm.',
    techniqueFocus: ['Playful R&B bounce', 'Light accompaniment', 'Short pedal', 'Cheerful phrasing'],
    eraOrStyle: 'Mandopop · Upbeat Everyday Pop',
    year: '2004',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Haven / River South" (2004)',
    detailedIntro:
      'From JJ Lin\'s 2004 album "Haven," "Soy Milk & Youtiao" charms listeners with everyday breakfast romance, breezy acoustic groove, and warm effortless humor.\n\nFriendly G major glows like morning sunlight.',
    practiceTips: [
      'Keep articulation snappy and playful with a relaxed R&B swing.',
      'Keep left-hand chords crisp and pedal light to preserve freshness.',
      'Sing phrases brightly, leaning gently onto cheerful chorus downbeats.',
    ],
  },
  'pop-822': {
    description: 'Soaring D-major power ballad rising from intimate hush to towering emotional heights and quiet closure.',
    techniqueFocus: ['D-major sharps', 'Quiet space', 'High-register ease', 'Octave grounding'],
    eraOrStyle: 'Mandopop · Grand Piano Ballad',
    year: '2011',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Lost N Found" (2011)',
    detailedIntro:
      'Featured on 2011\'s "Lost N Found" with lyrics by Wang Ya-Chun, "Those Were the Days" pairs tender longing with one of JJ Lin\'s most thrilling vocal climaxes.\n\nOpen, bright D major projects brilliantly on solo piano.',
    practiceTips: [
      'Anchor F# and C# and honor the quiet breathing room in the solo intro.',
      'Keep right-hand wrists relaxed and left-hand octaves grounded during towering choruses.',
      'Bring the ending down softly to let silence heighten the afterglow.',
    ],
  },
  'pop-067': {
    description: 'Quiet, devoted B-major ballad rising like moonlit tides from hushed monologue to deep unspoken warmth.',
    techniqueFocus: ['B-major black keys', 'Midnight whisper', 'Wrist transfer', 'Subtle pedal'],
    eraOrStyle: 'Mandopop · Intimate Slow Ballad',
    year: '2008',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Don\'t Want to Let Go" / Film "Fashion" (2008)',
    detailedIntro:
      'Written by Xiao Ke for Eason Chan\'s Golden Melody Award-winning album "Don\'t Want to Let Go" (2008) and featured in the film "Fashion," "Don\'t Want to Talk" captures quiet, unspoken devotion with extraordinary restraint.\n\nWarm B major wraps every line in nocturnal velvet.',
    practiceTips: [
      'Use B major\'s five ergonomic sharps to keep smooth finger contact throughout.',
      'Open quietly and closely to convey moonlit stillness before building.',
      'Transfer wrist weight smoothly across sustained chorus lines with refined pedal.',
    ],
  },
  'pop-220': {
    description: 'Timeless Ab-major Mandopop anthem pairing calm symmetrical phrasing with understated nostalgic depth.',
    techniqueFocus: ['Ab-major flats', 'Restrained tone', 'Subtle chorus lift', 'Clean pedal'],
    eraOrStyle: 'Mandopop · Iconic Piano Ballad',
    year: '2003 (Cantonese orig. 2002)',
    originalLang: 'Mandarin Chinese (Cantonese: "Next Year Today")',
    catalogOpus: 'Album "Black · White · Gray" (2003)',
    detailedIntro:
      'Adapted from Eason Chan\'s 2002 Cantonese hit "Next Year Today" with music by Chen Xiaoxia and lyrics by Lin Xi, "Ten Years" became one of the most widely sung ballads of its generation.\n\nRich Ab major frames its unhurried, reflective poise beautifully.',
    practiceTips: [
      'Stay relaxed along Ab major\'s four black keys for unbroken melodic warmth.',
      'Keep verses calm and spoken-like, creating tender lift between each chorus statement.',
      'Keep left-hand pulse steady and change pedal cleanly on every chord change.',
    ],
  },
  'pop-494': {
    description: 'Warm, reassuring C-major Cantopop ballad celebrating unconditional love through pure open harmonies.',
    techniqueFocus: ['Pure white-key tone', 'Smooth wide leaps', 'Gentle taper', 'Clean voicing'],
    eraOrStyle: 'Cantopop · Healing Slow Ballad',
    year: '2015',
    originalLang: 'Cantonese',
    catalogOpus: 'Album "Getting Ready" (2015)',
    detailedIntro:
      'From Eason Chan\'s 2015 Cantonese album "Getting Ready," written by Eric Kwok and Pun Yuen Leung, "Unconditional" swept Hong Kong awards with its sincere, comforting simplicity.\n\nPure C major highlights heartfelt tone and unhurried grace.',
    practiceTips: [
      'Draw warm, glowing tone from open C-major chords without harsh downbeat strikes.',
      'Keep the wrist loose across soaring chorus leaps so the line remains unbroken.',
      'Taper the coda gently to leave a warm sense of calm acceptance.',
    ],
  },
  'pop-609': {
    description: 'Sweeping F-major narrative ballad propelled by famously long winding phrases and rolling bass support.',
    techniqueFocus: ['Long-phrase breath', 'F-major Bb', 'Compact chorus shifts', 'Rolling accompaniment'],
    eraOrStyle: 'Mandopop · Long-Phrase Narrative Ballad',
    year: '2007 (Cantonese orig. 2006)',
    originalLang: 'Mandarin Chinese (Cantonese: "Under Mount Fuji")',
    catalogOpus: 'Album "Admit It" (2007)',
    detailedIntro:
      'The Mandarin counterpart to Eason Chan\'s Cantonese masterpiece "Under Mount Fuji" (2006), composed by Christopher Chak with lyrics by Lin Xi, "Love Transfer" threads famously marathon-long phrases into the theme of "Call for Love."\n\nWarm F major pairs rolling bass figures with lyrical poise.',
    practiceTips: [
      'Keep Bb natural in hand and slow-practice the long syncopated verse phrases cleanly.',
      'Plan right-hand shifts ahead in the dense chorus while projecting the top line.',
      'Keep left-hand motion buoyant and refresh pedal shallowly per measure.',
    ],
  },
  'pop-844': {
    description: 'Relaxed, jazz-tinged Gb-major ballad evoking quiet comfort on a rainy overcast afternoon.',
    techniqueFocus: ['Gb-major black keys', 'Extended-chord voicing', 'Subtle shading', 'Soft touch'],
    eraOrStyle: 'Mandopop · Jazz-Tinged Healing Ballad',
    year: '2014',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Rice & Shine" (2014, composed by JJ Lin)',
    detailedIntro:
      'Penned by JJ Lin with lyrics by Yi Jia-Yang for the "Shine" half of Eason Chan\'s 2014 album "Rice & Shine," "Cloudy Day Happiness" radiates mellow afternoon calm tinged with bittersweet nostalgia.\n\nPlush Gb major fits its delicate seventh and ninth chords beautifully.',
    practiceTips: [
      'Spread fingers comfortably over Gb major\'s black keys for velvety stability.',
      'Keep colorful inner seventh and ninth notes feather-soft beneath the main tune.',
      'Shape gentle dynamic shading to convey quiet warmth beneath overcast skies.',
    ],
  },
  'pop-896': {
    description: 'Cathartic F-major ballad unfolding from restrained acceptance into a soaring emotional release.',
    techniqueFocus: ['F-major Bb', 'Dynamic headroom', 'Taut chorus rhythm', 'Octave finale'],
    eraOrStyle: 'Mandopop · Grand Cathartic Ballad',
    year: '2014',
    originalLang: 'Mandarin Chinese',
    catalogOpus: 'Album "Rice & Shine" (2014, composed by JJ Lin)',
    detailedIntro:
      'Paired alongside "Cloudy Day Happiness" on JJ Lin\'s side of "Rice & Shine" (2014) with lyrics by Lin Yifeng, "It\'s Okay" journeys from hushed self-consolation to breathtaking release.\n\nFull F-major scoring gives players rewarding dynamic drama.',
    practiceTips: [
      'Hold opening verses tightly restrained to preserve generous dynamic headroom.',
      'Stay loose in the wrist through compact, intense chorus rhythms while grounding downbeats.',
      'Support climactic peaks with rich left-hand octaves before unwinding peacefully.',
    ],
  },
};
