export const SITE_CONTENT = {
  brand: {
    name: "Tiny Habit Garden",
    note: "Little steps, lovely growth",
  },
  pageTitles: {
    home: "Tiny Habit Garden — Little steps, lovely growth",
    app: "Quick Dashboard — Tiny Habit Garden",
    garden: "Your Garden — Tiny Habit Garden",
    habits: "Your Habits — Tiny Habit Garden",
    plants: "Plant Gallery — Tiny Habit Garden",
    howItWorks: "How It Works — Tiny Habit Garden",
    about: "About — Tiny Habit Garden",
    login: "Sign In — Tiny Habit Garden",
    signup: "Create Account — Tiny Habit Garden",
    forgot: "Reset Password — Tiny Habit Garden",
    verify: "Verify Email — Tiny Habit Garden",
    reset: "Choose a New Password — Tiny Habit Garden",
    notFound: "Page Not Found — Tiny Habit Garden",
  },
  flags: {
    loadingScreenEnabled: true,
    dayNightThemeEnabled: false,
    loadingDurationMilliseconds: 900,
    backToTopScrollThresholdPixels: 480,
  },
  creatorCredit: {
    name: "",
    role: "An independent project",
    backgroundArtist: "Original inline SVG artwork",
  },
  navigation: [
    { to: "/", label: "Home", end: true },
    { to: "/app", label: "Quick Dashboard" },
    { to: "/garden", label: "Garden" },
    { to: "/habits", label: "Habits" },
    { to: "/plants", label: "Plants" },
    { to: "/how-it-works", label: "How it works" },
    { to: "/about", label: "About" },
  ],
  home: {
    anchors: [
      { href: "#features", label: "Features" },
      { href: "#difficulties", label: "Difficulties" },
      { href: "#growth", label: "Growth" },
      { href: "#plants", label: "Plants" },
      { href: "#faq", label: "FAQ" },
    ],
    tips: [
      "Make the first step so small it feels easy to begin.",
      "Pair a new habit with a routine you already enjoy.",
      "A gentle restart is still progress.",
      "Choose a reminder that feels kind, not demanding.",
      "Notice the effort, not only the outcome.",
      "Leave what you need for your habit somewhere visible.",
    ],
    hero: {
      eyebrow: "A gentler way to grow",
      title: "Small daily wins grow into a little garden",
      description:
        "Plant a habit, tend it with small check-ins, and watch your garden grow at your pace.",
      guestNote:
        "No account needed to try it. Your guest garden stays on this device.",
    },
    featured: {
      title: "Grow your first habit",
      description:
        "Choose one small thing you would like to make room for. The garden will grow alongside you.",
      tags: ["Easy", "Medium", "Hard", "Goals", "Streaks"],
    },
    features: {
      eyebrow: "Small steps, gathered here",
      title: "Why it feels alive",
      cards: [
        {
          icon: "🌱",
          title: "Plants grow with you",
          bullets: [
            "Every habit has a plant of its own.",
            "Check-ins move it through gentle growth stages.",
            "Different plans grow into different shapes.",
          ],
        },
        {
          icon: "☁",
          title: "Rest is part of growing",
          bullets: [
            "Plants can look thirsty or sleepy.",
            "A gentle check-in helps health recover.",
            "A resting plant is never lost forever.",
          ],
        },
        {
          icon: "🌼",
          title: "A garden that fills up",
          bullets: [
            "Each plant keeps its place in the garden.",
            "Small wins gather into a colorful scene.",
            "Finished seasons keep their story in memory.",
          ],
        },
      ],
    },
    difficulties: {
      eyebrow: "Choose a pace that feels kind",
      title: "Different ways to grow",
      cards: [
        {
          id: "easy",
          title: "Easy",
          description:
            "A simple daily action with a cheerful potted plant. Keep it ongoing or choose a time-limited season.",
          tags: ["Small daily tasks", "Potted plants"],
        },
        {
          id: "medium",
          title: "Medium",
          description:
            "A bigger habit that can stay ongoing or grow through a time-limited plan.",
          tags: ["Bushes and small trees", "More room to grow"],
        },
        {
          id: "hard",
          title: "Hard",
          description:
            "A longer goal with a short written intention and a tree that grows through its stages.",
          tags: ["Written goal", "Big trees"],
        },
        {
          id: "savings",
          title: "Savings rose",
          description:
            "A self-reported daily saving goal, shown as a rose that can regrow its petals.",
          tags: ["Self-reported", "No bank connection"],
        },
      ],
    },
    growth: {
      eyebrow: "Every stage is worth celebrating",
      title: "Growth takes its own shape",
      descriptions: [
        "A small beginning, full of possibility.",
        "A new shoot reaches toward the light.",
        "Leaves gather and branches begin to fill.",
        "A bloom or a bigger tree marks a lovely season of growth.",
      ],
      treeNote: "Some longer plans continue into a growing tree.",
    },
    plantGallery: {
      eyebrow: "A place for every plant",
      title: "Meet the plants in your garden",
      description:
        "Each species has its own colors and character, drawn with the garden's original pixel art.",
    },
    health: {
      eyebrow: "Gentle care, never guilt",
      title: "Plants can rest and recover",
      states: [
        {
          name: "Healthy",
          description: "Your plant is feeling cared for.",
        },
        {
          name: "Thirsty",
          description: "A little attention will help it feel better.",
        },
        {
          name: "Wilting",
          description: "Your plant is asking for some gentle care.",
        },
        {
          name: "Withered",
          description: "This plant is resting; it can be replanted.",
        },
      ],
      note:
        "Withered plants can be replanted, and their growing history stays with them.",
    },
    garden: {
      eyebrow: "A garden with room for every pace",
      title: "Seven rows, one growing story",
      description:
        "Easy plants sit in front, Medium plants grow behind them, and Hard trees rise toward the back. A special place is set aside for the savings rose.",
      memoryNote:
        "Completed and resting plants move to the memory grove, where their seasons remain.",
    },
    savings: {
      eyebrow: "A small goal, petal by petal",
      title: "The savings rose",
      description:
        "A daily saving goal is self-reported and shown as a rose whose petals can return after a steady run of check-ins.",
      privacy:
        "We never connect to your bank or ask for financial details.",
    },
    insights: {
      eyebrow: "Your garden belongs to you",
      title: "A little insight, with care",
      cards: [
        {
          title: "Guest or account?",
          description:
            "Guest data stays in this browser. An account can bring your garden to another device after email verification.",
        },
        {
          title: "Privacy",
          description:
            "Your check-ins are for your garden. Savings are self-reported and never connected to a financial account.",
        },
        {
          title: "Fresh air for the garden",
          description:
            "Steps walked could water your plants, and distance travelled could bring fresh air.",
          status: "Coming soon",
        },
      ],
    },
    faq: {
      eyebrow: "A few gentle answers",
      title: "Frequently asked questions",
      items: [
        {
          question: "What if I miss a day?",
          answer:
            "Nothing is ruined. Your plant may rest and your streak gets a gentle grace period.",
        },
        {
          question: "Can I change a habit's difficulty?",
          answer:
            "A habit keeps the rules it started with. You can replant it as a new season with a different plan.",
        },
        {
          question: "What happens when a plant withers?",
          answer:
            "It rests in the memory grove. You can replant and begin a new season without losing the old history.",
        },
        {
          question: "Is my data private?",
          answer:
            "Guest data stays in your browser. Account data is stored for your signed-in garden and is protected by account safeguards.",
        },
        {
          question: "Is it free?",
          answer:
            "Tiny Habit Garden is a personal project. You can try the guest garden without creating an account.",
        },
      ],
    },
    loading: {
      label: "Planting your garden…",
      skipLabel: "Skip the garden welcome",
    },
  },
  howItWorks: {
    eyebrow: "A simple guide to your garden",
    title: "How it works",
    intro:
      "Tiny Habit Garden turns small check-ins into a growing scene. Choose a pace, tend a plant, and let your history stay kind.",
    sections: [
      {
        id: "getting-started",
        title: "Getting started",
        body:
          "Start as a guest to keep a garden on this device, or create an account to bring it along after email verification.",
      },
      {
        id: "adding-a-habit",
        title: "Adding a habit",
        body:
          "Give it a clear name, choose a difficulty and matching plant, then select an ongoing or time-limited plan where available.",
      },
      {
        id: "difficulties",
        title: "Difficulties and their rules",
        body:
          "Each difficulty has its own allowed fields, growth pace, health thresholds, and active garden capacity.",
      },
      {
        id: "growth",
        title: "Growth stages",
        body:
          "A plant's stage follows its plan and progress. Streaks are separate encouragement and do not determine plant growth.",
      },
      {
        id: "health",
        title: "Health and recovery",
        body:
          "Missed days may make a plant thirsty, wilting, or resting. Completing a day improves health by one step.",
      },
      {
        id: "time-limited",
        title: "Time-limited goals",
        body:
          "A time-limited plan has a start and end date. Hard goals include a short goal statement and a reflection after the deadline.",
      },
      {
        id: "garden-rows",
        title: "Garden rows and capacity",
        body:
          "Plants have stable places arranged by difficulty. Finished and withered plants leave active rows for the memory grove.",
      },
      {
        id: "flowers-fruit",
        title: "Flowers and fruit",
        body:
          "Small decorative blossoms or fruit may appear on healthy plants at their final stage. They are only visual details.",
      },
      {
        id: "savings",
        title: "The savings rose",
        body:
          "The rose is a self-reported daily goal. It never connects to a bank or asks for financial details.",
      },
      {
        id: "habit-tools",
        title: "Schedules, progress and data",
        body:
          "Easy and Medium habits can follow every day, selected weekdays or a weekly target. Paused ranges rest the habit and freeze plant health; check-ins on bonus or non-scheduled days still count without changing due status. The Progress view shows calendar history, scheduled completion rates and recent-day editing for the last seven days.",
      },
      {
        id: "reminders-personalization",
        title: "Reminders and personal touches",
        body:
          "Optional gentle reminders work only while Tiny Habit Garden is open in a browser tab. Browser notifications require permission; a quiet in-app fallback is always available. Categories and color tags organize habits without changing plant art. Reminders never fire for paused, not-scheduled or completed habits.",
      },
      {
        id: "archive-backup",
        title: "Archive and backup",
        body:
          "Any habit can be archived from the Memory Grove while keeping its history and story. The Habits page offers JSON backup and CSV history export, plus local restore preview. All guest data stays on this device.",
      },
      {
        id: "guest-account",
        title: "Guest or account",
        body:
          "Guest data stays in this browser. An account can sync your garden across devices after email verification.",
      },
      {
        id: "privacy",
        title: "Privacy",
        body:
          "The garden only uses the habit and account data needed to provide its features. No bank connections are used.",
      },
      {
        id: "keyboard",
        title: "Keyboard tips",
        body:
          "Use Tab to move, Enter or Space to activate, and Escape to close dialogs or cancel an edit.",
      },
    ],
  },
  about: {
    eyebrow: "A small project about small steps",
    title: "About Tiny Habit Garden",
    paragraphs: [
      "Tiny Habit Garden is a cozy habit tracker built around gentle progress, original pixel plants, and room to begin again.",
      "It keeps guest gardens on this device and offers optional accounts for a garden that can travel with you.",
      "This project is not deployed yet.",
    ],
    creditsHeading: "Art and credits",
  },
  plantDescriptions: {
    tulsi: "A familiar, leafy herb for a steady daily ritual.",
    marigold: "A bright potted flower for a sunny little win.",
    succulent: "A resilient little plant for a simple habit.",
    daisy: "A cheerful flower that grows one check-in at a time.",
    "chilli-plant": "A lively potted plant for habits with a little spark.",
    "rose-bush": "A soft, branching bush for a habit taking root.",
    hibiscus: "A flowering plant for a bigger, colorful practice.",
    jasmine: "A gentle bush for a habit that grows steadily.",
    "lemon-tree": "A small fruit tree for a habit with bright rewards.",
    mango: "A broad tree for an ambitious, patient goal.",
    neem: "A sturdy tree for a long goal with deep roots.",
    banyan: "A wide, sheltering tree for a season of steady care.",
    "coconut-palm": "A tall palm for a goal that reaches upward.",
  },
} as const;
