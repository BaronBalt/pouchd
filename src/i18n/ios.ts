/**
 * Text changes for the iOS app, which leaves out snus (see src/data/platform-catalog.ts).
 * Merged over sv/en on iOS only. Arrays merge by index, so `terms.sections[0]` replaces
 * just the first section's body.
 */
export const iosOverrides = {
  sv: {
    ageGate: {
      body: 'Pouchd är en gemenskap för att betygsätta nikotinportioner och koffeinportioner. Du måste vara 18 år eller äldre för att fortsätta.',
    },
    terms: {
      sections: [
        {
          body: 'Pouchd är en gemenskap där vuxna betygsätter och loggar nikotinportioner och koffeinportioner. Pouchd säljer inga produkter och får inte betalt av någon för att visa, lyfta fram eller ranka produkter. Betyg och topplistor bygger bara på användarnas egna incheckningar.',
        },
      ],
    },
    flavors: { tobacco: 'Klassisk' },
  },
  en: {
    ageGate: {
      body: 'Pouchd is a community for rating nicotine pouches and caffeine pouches. You must be 18 or older to continue.',
    },
    terms: {
      sections: [
        {
          body: "Pouchd is a community where adults rate and log nicotine pouches and caffeine pouches. Pouchd does not sell any products and is not paid by anyone to show, feature or rank products. Ratings and top lists are based only on users' own check-ins.",
        },
      ],
    },
    flavors: { tobacco: 'Classic' },
  },
};
