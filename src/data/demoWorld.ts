import {
  createDefaultTagFolders,
  DEFAULT_FOLDER_IDS,
  type WorldProject,
} from '../types';

export function createDemoWorld(): WorldProject {
  return {
    id: 'world-shattered-marches',
    name: 'The Shattered Marches',
    subtitle: 'Chronicles of Florence, Rosenmark, and the War of the Twin Crowns',
    updatedAt: new Date().toISOString(),
    calendar: {
      name: 'Imperial Reckoning Calendar',
      daysPerMonth: 36,
      months: [
        'Frostwane',
        'Thawrise',
        'Bloomtide',
        'Highsun',
        'Emberfall',
        'Harvestgold',
        'Duskveil',
        'Ashwind',
        'Deepchill',
        'Starrest',
      ],
      eras: [
        {
          id: 'era-ae',
          name: 'Age of Embers',
          abbreviation: 'AE',
          startTick: 0,
          description: 'Mythic epoch before the unification of the northern crowns.',
        },
        {
          id: 'era-ir',
          name: 'Imperial Reckoning',
          abbreviation: 'IR',
          startTick: 400,
          description: 'Recorded era of high diplomacy, border duchies, and standing armies.',
        },
        {
          id: 'era-bc',
          name: 'Era of the Broken Crown',
          abbreviation: 'BC',
          startTick: 1400,
          description: 'The current campaign era following the collapse of the Imperial Seal.',
        },
      ],
    },
    players: [
      {
        id: 'player-alex',
        name: 'Alex',
        handle: '@alex_paladin',
        color: '#f59e0b',
        role: 'player',
        roleNote: 'Florentine Paladin',
        permissions: {
          canViewDmSecrets: false,
          canRenamePermittedFolders: true,
          canContributeOwnedFolders: true,
          canViewMap: true,
          canExportHandouts: true,
        },
      },
      {
        id: 'player-maya',
        name: 'Maya',
        handle: '@maya_ranger',
        color: '#14b8a6',
        role: 'player',
        roleNote: 'Valenhorn Ranger',
        permissions: {
          canViewDmSecrets: false,
          canRenamePermittedFolders: true,
          canContributeOwnedFolders: false,
          canViewMap: true,
          canExportHandouts: true,
        },
      },
      {
        id: 'player-sam',
        name: 'Sam',
        handle: '@sam_vanguard',
        color: '#60a5fa',
        role: 'player',
        roleNote: 'Rosenmark Defector',
        permissions: {
          canViewDmSecrets: false,
          canRenamePermittedFolders: true,
          canContributeOwnedFolders: false,
          canViewMap: true,
          canExportHandouts: false,
        },
      },
    ],
    shareSettings: {
      enabled: true,
      slug: 'the-shattered-marches',
      allowMapView: true,
      allowExports: true,
      allowPublicFolderRename: false,
      defaultInviteRole: 'player',
    },
    folders: createDefaultTagFolders(),
    characters: [
      {
        id: 'char-markus',
        name: 'Markus von Wolfgrädt',
        title: 'Exiled Field Marshal of the Iron Wolves',
        kind: 'npc',
        raceOrType: 'Human (Medium Humanoid) · Lawful Neutral',
        affiliation: 'Iron Wolf Regiment (Exiled)',
        description:
          'Veteran commander of Rosenmark’s vanguard who led decisive flanking maneuvers across Florence and Rosenmark before uncovering the Crimson Pact conspiracy.',
        dmNotes:
          'Currently sheltering forty loyal veterans near Valenhorn Ridge. Will ally with the party if shown proof of Vane’s Ironpass excavation.',
        linkedTagId: 'tag-markus',
        includeStatBlock: true,
        statBlock: {
          armorClass: '18 (Half Plate, Shield)',
          hitPoints: '112 (15d8 + 45)',
          speed: '30 ft.',
          challengeRating: '6 (2,300 XP)',
          str: 18,
          dex: 14,
          con: 16,
          int: 15,
          wis: 14,
          cha: 16,
          savingThrows: 'Str +7, Con +6, Wis +5',
          skills: 'Athletics +7, History +5, Intimidation +6, Perception +5',
          senses: 'Passive Perception 15',
          languages: 'Common, High Rosenmark, Florentine',
          traits:
            'Tactical Presence. Allies within 30 ft. who can hear Markus add 1d4 to initiative rolls and saving throws against being frightened.',
          actions:
            'Multiattack. Markus makes three longswords attacks or two attacks and issues a Vanguard Command.\nGreatsword of the Wolf. Melee Weapon Attack: +7 to hit, reach 5 ft., one target. Hit: 11 (2d6 + 4) slashing damage.\nVanguard Command (Recharge 5–6). Up to two allies within 30 ft. may immediately use their reaction to move half their speed and make one weapon attack.',
          reactions:
            'Parry. Markus adds 3 to his AC against one melee attack that would hit him.',
        },
      },
      {
        id: 'char-elena',
        name: 'Duchess Elena of Florence',
        title: 'Sovereign of Bellavista Gate',
        kind: 'npc',
        raceOrType: 'Human (Medium Humanoid) · Lawful Good',
        affiliation: 'Grand Duchy of Florence',
        description:
          'Astute diplomat and battlefield rally-leader who defended Bellavista Gate during the three-month siege of IR 819 and negotiated the Treaty of the Ashen Spire.',
        dmNotes:
          'Suspects Vane violated the secret codicil near Ironpass and quietly funds Kaelen’s border reconnaissance.',
        linkedTagId: 'tag-elena',
        includeStatBlock: false,
      },
    ],
    mapConfig: {
      title: 'Atlas of the Shattered Marches',
      nodes: [
        {
          id: 'node-duskford',
          name: 'Duskford Citadel',
          subtitle: 'Winter Capital of Rosenmark',
          x: 27,
          y: 22,
          color: '#dc2626',
          presetIcon: 'fortress',
          description:
            'Iron-walled garrison capital in northern Rosenmark where the Iron Wolf Regiment was chartered and where Arch-Chancellor Vane consolidated power.',
          dmNotes:
            'Secret Chancellery vaults beneath the citadel hold the forged treason ledger against Markus.',
          visibility: 'public',
          tagIds: ['tag-rosenmark', 'tag-duskford', 'tag-iron-wolf'],
          linkedEventIds: [
            'evt-markus-commission',
            'evt-duskford-coup',
            'evt-markus-exile',
            'evt-broken-crown',
          ],
        },
        {
          id: 'node-red-ford',
          name: 'The Red Ford',
          subtitle: 'Contested River Crossing',
          x: 42,
          y: 38,
          color: '#ef4444',
          presetIcon: 'battlefield',
          description:
            'Broad ochre-banked shallows in southern Rosenmark where Markus von Wolfgrädt halted the Florentine counter-invasion in IR 820.',
          visibility: 'public',
          tagIds: ['tag-rosenmark', 'tag-florence', 'tag-twin-crowns'],
          linkedEventIds: ['evt-battle-red-ford'],
        },
        {
          id: 'node-valenhorn',
          name: 'Valenhorn Ridge',
          subtitle: 'Highland Buffer & Exile Haven',
          x: 74,
          y: 36,
          color: '#0d9488',
          presetIcon: 'mountain',
          description:
            'Mist-draped alpine corridor bordering the fractured Glass Sea. Recognized as a neutral buffer by the Treaty of the Ashen Spire.',
          dmNotes:
            'Markus von Wolfgrädt currently camps with forty loyal Iron Wolf veterans in the hidden watchtower east of the pass.',
          visibility: 'public',
          tagIds: ['tag-valenhorn', 'tag-kaelen'],
          linkedEventIds: ['evt-glass-sea', 'evt-skirmish-valenhorn', 'evt-markus-exile'],
        },
        {
          id: 'node-ashen-spire',
          name: 'The Ashen Spire',
          subtitle: 'Neutral Diplomatic Tower',
          x: 56,
          y: 50,
          color: '#d4a853',
          presetIcon: 'crown',
          description:
            'Ancient basalt beacon rising at the tri-border crossroads where Duchess Elena and Arch-Chancellor Vane signed the armistice ending the War of the Twin Crowns.',
          visibility: 'public',
          tagIds: ['tag-major', 'tag-florence', 'tag-rosenmark', 'tag-valenhorn'],
          linkedEventIds: ['evt-war-twin-crowns', 'evt-ashen-treaty'],
        },
        {
          id: 'node-sunbridge',
          name: 'Sunbridge',
          subtitle: 'Northern Florentine River Town',
          x: 34,
          y: 61,
          color: '#d97706',
          presetIcon: 'city',
          description:
            'Prosperous stone-arched river crossing guarding the northern approaches into Florence. Site of the opening clash of the War of the Twin Crowns.',
          visibility: 'public',
          tagIds: ['tag-florence', 'tag-twin-crowns'],
          linkedEventIds: ['evt-battle-sunbridge'],
        },
        {
          id: 'node-ironpass',
          name: 'Ironpass & Thornfield Heath',
          subtitle: 'Mountain Gate & Ancient Cairns',
          x: 68,
          y: 66,
          color: '#f59e0b',
          presetIcon: 'ruin',
          description:
            'Fortified Florentine pass overlooking Thornfield Heath, where the decisive field battle of IR 823 exhausted both crowns.',
          dmNotes:
            'Beneath the ancient Ember-age cairns lies the sealed Sunblade Vault — Session 1 climax location.',
          visibility: 'public',
          tagIds: ['tag-florence', 'tag-ironpass', 'tag-sunblade'],
          linkedEventIds: ['evt-battle-thornfield', 'evt-sunblade-vault'],
        },
        {
          id: 'node-bellavista',
          name: 'Bellavista Gate',
          subtitle: 'Grand Citadel of Florence',
          x: 42,
          y: 80,
          color: '#f472b6',
          presetIcon: 'city',
          description:
            'Marble-walled seat of Duchess Elena of Florence and headquarters of the Florentine Civic Guard, famed for withstanding the three-month siege of IR 819.',
          visibility: 'public',
          tagIds: ['tag-florence', 'tag-elena', 'tag-civic-guard'],
          linkedEventIds: ['evt-siege-bellavista'],
        },
      ],
      edges: [
        {
          id: 'edge-duskford-redford',
          fromNodeId: 'node-duskford',
          toNodeId: 'node-red-ford',
          label: 'Imperial War Road',
          color: '#dc2626',
          style: 'solid',
        },
        {
          id: 'edge-redford-sunbridge',
          fromNodeId: 'node-red-ford',
          toNodeId: 'node-sunbridge',
          label: 'River Advance',
          color: '#fb923c',
          style: 'route',
        },
        {
          id: 'edge-sunbridge-bellavista',
          fromNodeId: 'node-sunbridge',
          toNodeId: 'node-bellavista',
          label: 'Grand Duchy Highway',
          color: '#d97706',
          style: 'solid',
        },
        {
          id: 'edge-redford-spire',
          fromNodeId: 'node-red-ford',
          toNodeId: 'node-ashen-spire',
          label: 'Border Causeway',
          color: '#94a3b8',
          style: 'dashed',
        },
        {
          id: 'edge-spire-valenhorn',
          fromNodeId: 'node-ashen-spire',
          toNodeId: 'node-valenhorn',
          label: 'Highland Trail',
          color: '#0d9488',
          style: 'dashed',
        },
        {
          id: 'edge-spire-ironpass',
          fromNodeId: 'node-ashen-spire',
          toNodeId: 'node-ironpass',
          label: 'Thornfield March',
          color: '#f59e0b',
          style: 'route',
        },
        {
          id: 'edge-valenhorn-ironpass',
          fromNodeId: 'node-valenhorn',
          toNodeId: 'node-ironpass',
          label: 'Smugglers’ Ridge',
          color: '#34d399',
          style: 'dashed',
        },
      ],
    },
    tags: [
      {
        id: 'tag-major',
        name: 'Major',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'major',
        color: '#d4a853',
        description:
          'Main plot milestones: broad war time-frames, planetary omens, treaties, and era transitions.',
        isSystemMajor: true,
      },
      {
        id: 'tag-florence',
        name: 'Florence',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'region',
        color: '#d97706',
        description:
          'Prosperous southern grand duchy famed for fortified river crossings, trade guilds, and marble citadels.',
      },
      {
        id: 'tag-ironpass',
        name: 'Ironpass',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'region',
        color: '#f59e0b',
        parentTagId: 'tag-florence',
        description:
          'Northern mountain gateway of Florence guarding the approach from the Valenhorn ridges.',
      },
      {
        id: 'tag-rosenmark',
        name: 'Rosenmark',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'region',
        color: '#dc2626',
        description:
          'Disciplined northern martial empire ruled by its Chancellery and aristocratic officer corps.',
      },
      {
        id: 'tag-duskford',
        name: 'Duskford',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'region',
        color: '#ef4444',
        parentTagId: 'tag-rosenmark',
        description:
          'Garrison city and winter capital of Rosenmark where the Iron Wolf Regiment was founded.',
      },
      {
        id: 'tag-valenhorn',
        name: 'Valenhorn',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'region',
        color: '#0d9488',
        description:
          'Fog-shrouded highland march wedged between Florence and Rosenmark; haven for partisans and exiles.',
      },
      {
        id: 'tag-markus',
        name: 'Markus von Wolfgrädt',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'character',
        color: '#60a5fa',
        description:
          'General of Rosenmark and commander of the Iron Wolf Regiment. Known for rapid river flanks across Florence and Rosenmark before his controversial exile.',
      },
      {
        id: 'tag-elena',
        name: 'Duchess Elena of Florence',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'character',
        color: '#f472b6',
        description:
          'Sovereign of Florence who held Bellavista Gate and negotiated the Treaty of the Ashen Spire.',
      },
      {
        id: 'tag-vane',
        name: 'Arch-Chancellor Vane',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'character',
        color: '#a78bfa',
        description:
          'Cold strategist of Rosenmark whose backroom maneuvers prolonged the war and purged rival generals.',
      },
      {
        id: 'tag-kaelen',
        name: 'Kaelen the Ash-Sworn',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'character',
        color: '#34d399',
        description:
          'Valenhorn border scout and relic hunter tracking artifacts from the Age of Embers.',
      },
      {
        id: 'tag-iron-wolf',
        name: 'Iron Wolf Regiment',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'faction',
        color: '#94a3b8',
        description:
          'Elite armored cavalry and vanguard division loyal to General Markus von Wolfgrädt.',
      },
      {
        id: 'tag-civic-guard',
        name: 'Florentine Civic Guard',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'faction',
        color: '#fbbf24',
        description:
          'Standing pike-and-crossbow legions funded by the merchant houses of Florence.',
      },
      {
        id: 'tag-crimson-pact',
        name: 'Crimson Pact',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'faction',
        color: '#c084fc',
        description:
          'Clandestine cabal inside Rosenmark nobility seeking ancient Ember-age weapons.',
      },
      {
        id: 'tag-twin-crowns',
        name: 'War of the Twin Crowns',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'theme',
        color: '#fb923c',
        description:
          'Six-year continental conflict fought across Florence, Rosenmark, and the Valenhorn highlands.',
      },
      {
        id: 'tag-sunblade',
        name: 'Sunblade Relic',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'theme',
        color: '#facc15',
        description:
          'Mythic solar-forged blade lost during the Shattering of the Glass Sea.',
      },
    ],
    events: [
      {
        id: 'evt-glass-sea',
        title: 'The Shattering of the Glass Sea',
        subtitle: 'Planetary Cataclysm',
        startDate: { eraId: 'era-ae', year: 388, month: 8, isApproximate: true },
        summary:
          'A celestial impact fractured the inland basin east of Valenhorn into jagged obsidian flats, collapsing the old Ember kingdoms and scattering their relics.',
        dmNotes:
          'The impact site still leaks residual aether beneath Ironpass; the Sunblade Vault was sealed immediately after this event.',
        visibility: 'public',
        tagIds: ['tag-major', 'tag-valenhorn', 'tag-sunblade'],
        locationNote: 'Eastern Basin / Valenhorn Rim',
      },
      {
        id: 'evt-crimson-comet',
        title: 'Passage of the Crimson Comet',
        subtitle: 'Planetary Omen',
        startDate: { eraId: 'era-ir', year: 812, month: 10, isApproximate: true },
        summary:
          'For fourteen consecutive nights a blood-red comet burned across the northern sky. Astronomers in both Florence and Rosenmark recorded the omen as a herald of war.',
        visibility: 'public',
        tagIds: ['tag-major'],
        locationNote: 'Visible across the entire hemisphere',
      },
      {
        id: 'evt-markus-commission',
        title: 'Markus von Wolfgrädt Assumes Command of the Iron Wolves',
        subtitle: 'Military Promotion',
        startDate: { eraId: 'era-ir', year: 814, month: 2, day: 12 },
        summary:
          'Following border raids along the northern river, young officer Markus von Wolfgrädt was promoted to Brigadier and granted command of the Iron Wolf Regiment in Duskford.',
        dmNotes:
          'Arch-Chancellor Vane opposed this appointment from day one because Markus refused to swear private allegiance to the Crimson Pact.',
        visibility: 'public',
        tagIds: ['tag-rosenmark', 'tag-duskford', 'tag-markus', 'tag-iron-wolf'],
        locationNote: 'Duskford Citadel, Rosenmark',
      },
      {
        id: 'evt-duskford-coup',
        title: 'The Silent Coup in Duskford',
        subtitle: 'Shadow Conspiracy',
        startDate: { eraId: 'era-ir', year: 816, month: 9, day: 27 },
        summary:
          'Arch-Chancellor Vane quietly replaced three border marshals with Crimson Pact loyalists and fabricated Florentine tariff raids to manufacture a casus belli.',
        dmNotes:
          'Key campaign reveal: the entire War of the Twin Crowns was engineered so the Pact could excavate vaults beneath Ironpass under the cover of invasion.',
        visibility: 'dm_secret',
        tagIds: ['tag-rosenmark', 'tag-duskford', 'tag-vane', 'tag-crimson-pact'],
        locationNote: 'Chancellery Vaults, Duskford',
      },
      {
        id: 'evt-war-twin-crowns',
        title: 'The War of the Twin Crowns',
        subtitle: 'Master Continental Conflict',
        startDate: { eraId: 'era-ir', year: 818, month: 2, day: 1 },
        endDate: { eraId: 'era-ir', year: 824, month: 6, day: 1 },
        summary:
          'Six years of brutal campaigns between Rosenmark and Florence over succession rights, river trade tolls, and control of the highland passes.',
        dmNotes:
          'Five decisive engagements define this war—three commanded by Markus von Wolfgrädt.',
        visibility: 'public',
        tagIds: ['tag-major', 'tag-florence', 'tag-rosenmark', 'tag-twin-crowns'],
        locationNote: 'Florence, Rosenmark & Valenhorn Fronts',
      },
      {
        id: 'evt-battle-sunbridge',
        title: 'Battle of Sunbridge',
        subtitle: 'Battle I · Opening Offensive',
        startDate: { eraId: 'era-ir', year: 818, month: 3, day: 14 },
        summary:
          'General Markus von Wolfgrädt led the Iron Wolf Regiment across the mist-choked spans of Sunbridge in northern Florence, shattering the outer Florentine vanguard in a single morning.',
        dmNotes:
          'Markus deliberately spared the town granaries against Vane’s scorched-earth orders, earning grudging respect among Florentine border lords.',
        visibility: 'public',
        tagIds: [
          'tag-florence',
          'tag-rosenmark',
          'tag-markus',
          'tag-iron-wolf',
          'tag-civic-guard',
          'tag-twin-crowns',
        ],
        parentEventId: 'evt-war-twin-crowns',
        locationNote: 'Sunbridge Crossing, Northern Florence',
      },
      {
        id: 'evt-siege-bellavista',
        title: 'Siege of Bellavista Gate',
        subtitle: 'Battle II · Florentine Stand',
        startDate: { eraId: 'era-ir', year: 819, month: 7, day: 2 },
        endDate: { eraId: 'era-ir', year: 819, month: 9, day: 18 },
        summary:
          'While Markus held the northern supply roads, Rosenmark siege divisions battered Bellavista Gate for nearly three months. Duchess Elena personally rallied the Florentine Civic Guard to break the blockade.',
        visibility: 'public',
        tagIds: [
          'tag-florence',
          'tag-rosenmark',
          'tag-elena',
          'tag-civic-guard',
          'tag-twin-crowns',
        ],
        parentEventId: 'evt-war-twin-crowns',
        locationNote: 'Bellavista Gate, Florence',
      },
      {
        id: 'evt-battle-red-ford',
        title: 'Crossing of the Red Ford',
        subtitle: 'Battle III · Counter-Invasion',
        startDate: { eraId: 'era-ir', year: 820, month: 5, day: 9 },
        summary:
          'Florentine columns pushed north into Rosenmark territory, threatening Duskford. Markus von Wolfgrädt forced a grueling 40-mile march and smashed the crossing at the Red Ford before nightfall.',
        dmNotes:
          'A surviving Florentine captain from this battle now runs the tavern where the party starts the campaign.',
        visibility: 'public',
        tagIds: [
          'tag-rosenmark',
          'tag-florence',
          'tag-markus',
          'tag-iron-wolf',
          'tag-twin-crowns',
        ],
        parentEventId: 'evt-war-twin-crowns',
        locationNote: 'Red Ford River, Southern Rosenmark',
      },
      {
        id: 'evt-skirmish-valenhorn',
        title: 'Ambush at Valenhorn Ridge',
        subtitle: 'Battle IV · Highland Partisans',
        startDate: { eraId: 'era-ir', year: 821, month: 8, day: 22 },
        summary:
          'Highland irregulars guided by Kaelen the Ash-Sworn ambushed a Rosenmark supply convoy climbing Valenhorn Ridge, seizing coded dispatches and stalling the autumn campaign.',
        dmNotes:
          'Those dispatches contained the first map coordinates to the Sunblade Vault—Kaelen never turned them over to Florence.',
        visibility: 'public',
        tagIds: ['tag-valenhorn', 'tag-rosenmark', 'tag-kaelen', 'tag-twin-crowns'],
        parentEventId: 'evt-war-twin-crowns',
        locationNote: 'Valenhorn High Pass',
      },
      {
        id: 'evt-battle-thornfield',
        title: 'Battle of Thornfield Heath',
        subtitle: 'Battle V · Decisive Clash',
        startDate: { eraId: 'era-ir', year: 823, month: 4, day: 19 },
        summary:
          'The largest field engagement of the war unfolded outside Ironpass in Florence. Markus von Wolfgrädt’s cavalry broke the Florentine center, yet Duchess Elena’s reserve pikes prevented a rout, forcing both exhausted crowns to the peace table.',
        dmNotes:
          'During the chaos after dusk, Markus intercepted Crimson Pact agents digging beneath the Ironpass cairns—planting the seed for his betrayal.',
        visibility: 'public',
        tagIds: [
          'tag-florence',
          'tag-ironpass',
          'tag-rosenmark',
          'tag-markus',
          'tag-elena',
          'tag-iron-wolf',
          'tag-civic-guard',
          'tag-twin-crowns',
        ],
        parentEventId: 'evt-war-twin-crowns',
        locationNote: 'Thornfield Heath, near Ironpass (Florence)',
      },
      {
        id: 'evt-ashen-treaty',
        title: 'Treaty of the Ashen Spire',
        subtitle: 'Peace Accord',
        startDate: { eraId: 'era-ir', year: 824, month: 6, day: 1 },
        summary:
          'Duchess Elena of Florence and Arch-Chancellor Vane signed an uneasy armistice recognizing Valenhorn as a demilitarized buffer and restoring pre-war river borders.',
        dmNotes:
          'Secret codicil: Vane quietly granted Crimson Pact scholars unrestricted excavation permits along the Valenhorn border.',
        visibility: 'public',
        tagIds: [
          'tag-major',
          'tag-florence',
          'tag-rosenmark',
          'tag-valenhorn',
          'tag-elena',
          'tag-vane',
          'tag-twin-crowns',
        ],
        locationNote: 'The Ashen Spire, Border Neutral Ground',
      },
      {
        id: 'evt-markus-exile',
        title: 'Exile of Markus von Wolfgrädt',
        subtitle: 'Fall of the Iron Wolf',
        startDate: { eraId: 'era-ir', year: 825, month: 1, day: 11 },
        summary:
          'After uncovering proof that Arch-Chancellor Vane colluded with the Crimson Pact during Thornfield Heath, Markus was framed for treason in a closed tribunal and fled into the Valenhorn highlands with forty loyal veterans.',
        mythSummary:
          'Imperial proclamations declare that General Markus von Wolfgrädt was stripped of rank and exiled for refusing to disband the Iron Wolf Regiment after the peace accord.',
        dmNotes:
          'Players begin believing the official Imperial rumor. Finding Markus alive in Valenhorn is the Act II turning point.',
        visibility: 'myth',
        tagIds: ['tag-rosenmark', 'tag-valenhorn', 'tag-markus', 'tag-vane', 'tag-iron-wolf'],
        locationNote: 'Duskford → Valenhorn Highlands',
      },
      {
        id: 'evt-broken-crown',
        title: 'Shattering of the Imperial Seal',
        subtitle: 'Dawn of a New Era',
        startDate: { eraId: 'era-bc', year: 1, month: 1, day: 1 },
        summary:
          'With the old Rosenmark Emperor dying without an heir and the Imperial Seal fractured in open session, scholars across the Marches declared the first year of the Broken Crown.',
        visibility: 'public',
        tagIds: ['tag-major', 'tag-rosenmark', 'tag-florence'],
        locationNote: 'Imperial Hall, Rosenmark',
      },
      {
        id: 'evt-sunblade-vault',
        title: 'Unsealing of the Sunblade Vault',
        subtitle: 'Active Campaign Trigger',
        startDate: { eraId: 'era-bc', year: 4, month: 6, day: 28 },
        summary:
          'Kaelen the Ash-Sworn and an exiled Markus von Wolfgrädt breach the subterranean Ironpass vault to deny the Sunblade Relic to Crimson Pact inquisitors.',
        dmNotes:
          'Session 1 starts three days before this date! Adjust timing based on player choices.',
        visibility: 'dm_secret',
        tagIds: ['tag-florence', 'tag-ironpass', 'tag-kaelen', 'tag-markus', 'tag-sunblade'],
        locationNote: 'Subterranean Vaults of Ironpass, Florence',
      },
    ],
  };
}

export function createBlankWorld(name = 'Untitled Realm'): WorldProject {
  return {
    id: `world-${Date.now()}`,
    name,
    subtitle: 'Custom world chronicle and regional lore timeline',
    updatedAt: new Date().toISOString(),
    calendar: {
      name: 'Standard World Calendar',
      daysPerMonth: 30,
      months: [
        'Month I',
        'Month II',
        'Month III',
        'Month IV',
        'Month V',
        'Month VI',
        'Month VII',
        'Month VIII',
        'Month IX',
        'Month X',
        'Month XI',
        'Month XII',
      ],
      eras: [
        {
          id: 'era-1',
          name: 'First Age',
          abbreviation: '1A',
          startTick: 0,
          description: 'Dawn of recorded history.',
        },
        {
          id: 'era-2',
          name: 'Second Age',
          abbreviation: '2A',
          startTick: 1000,
          description: 'Modern era.',
        },
      ],
    },
    players: [],
    characters: [],
    shareSettings: {
      enabled: false,
      slug:
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'untitled-realm',
      allowMapView: true,
      allowExports: true,
      allowPublicFolderRename: false,
      defaultInviteRole: 'player',
    },
    folders: createDefaultTagFolders(),
    mapConfig: {
      title: `${name} Atlas`,
      nodes: [],
      edges: [],
    },
    tags: [
      {
        id: 'tag-major',
        name: 'Major',
        folderId: DEFAULT_FOLDER_IDS.major,
        category: 'major',
        color: '#d4a853',
        description: 'Main plot milestones, wars, and era transitions.',
        isSystemMajor: true,
      },
    ],
    events: [],
  };
}
