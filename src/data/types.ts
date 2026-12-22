export const POUCH_TYPES = ['snus', 'nicotine', 'nicotine_free', 'caffeine'] as const;
export type PouchType = (typeof POUCH_TYPES)[number];

export type PouchFormat = 'mini' | 'slim' | 'original' | 'large';

export type Flavor =
  'mint' | 'fruit' | 'berry' | 'citrus' | 'tobacco' | 'coffee' | 'licorice' | 'spicy' | 'other';

/** Who made an image and under which licence, with a link to its source page. */
export interface Credit {
  text: string;
  url: string | null;
}

export interface Product {
  id: string;
  brand: string;
  name: string;
  type: PouchType;
  format: PouchFormat;
  /** Active ingredient per pouch, in mg (nicotine or caffeine); 0 for nicotine-free pouches. */
  strengthMg: number;
  flavor: Flavor;
  description?: { en: string; sv: string };
  /**
   * The product's own picture, like a beer label on Untappd: the official packshot, else a
   * freely licensed photo, else null (then the brand's logo or our tile is shown).
   * Check-in photos never stand in; they belong to the check-in.
   */
  imageUrl: string | null;
  /** Who took the photo and under which licence; shown under it when set. */
  imageCredit?: Credit | null;
  /** The brand's logo (a free text logo, or uploaded by the brand itself). */
  brandLogo?: { url: string; credit: Credit | null } | null;
  /** The company behind the brand has claimed its page (approved by a moderator). */
  brandVerified?: boolean;
}

export interface ProductWithStats extends Product {
  avgRating: number | null;
  ratingCount: number;
}

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  /** False until the user has picked a username after first sign-in. */
  onboarded: boolean;
  avatarUrl: string | null;
  bannerUrl: string | null;
  /** A short text about themselves, up to BIO_MAX_LENGTH characters. */
  bio: string | null;
  /** Has an active Pouchd Plus subscription. */
  premium: boolean;
  /** The banner's colour when there is no banner picture (a Plus perk), from BANNER_COLORS. */
  bannerColor: string | null;
}

/** Banner colours Plus members can pick. Same format as the database's check. */
export const BANNER_COLORS = [
  '#3DDC97',
  '#2BB5A8',
  '#3B82F6',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#64748B',
] as const;

export const BIO_MAX_LENGTH = 160;

/** How a pouch tastes. Same list as the database's check on checkins.tags. */
export const FLAVOR_TAGS = [
  'mint',
  'sweet',
  'sour',
  'fruit',
  'berry',
  'citrus',
  'vanilla',
  'chocolate',
  'coffee',
  'licorice',
  'spicy',
  'cooling',
] as const;
/** How the pouch itself feels. */
export const POUCH_TAGS = ['slim', 'thick', 'plump', 'soft', 'dry', 'moist'] as const;
export type CheckInTag = (typeof FLAVOR_TAGS)[number] | (typeof POUCH_TAGS)[number];

export interface TagCount {
  tag: CheckInTag;
  count: number;
}
/** A product needs this many ratings to appear among the highest rated. */
export const MIN_RATINGS_FOR_TOP = 5;
/** How many favourite pouches a profile shows, without and with Pouchd Plus. */
export const FAVORITE_SLOTS = 3;
export const PLUS_FAVORITE_SLOTS = 5;
export const favoriteSlots = (premium: boolean) => (premium ? PLUS_FAVORITE_SLOTS : FAVORITE_SLOTS);

/** Lists without Plus; with Plus there is no limit. */
export const FREE_LIST_LIMIT = 1;
export const LIST_NAME_MAX_LENGTH = 40;

/** A user's own list of pouches, like "Want to try". */
export interface PouchList {
  id: string;
  userId: string;
  name: string;
  itemCount: number;
  /** The first few, for the list's preview. */
  preview: ProductWithStats[];
}

export interface Favorite {
  /** 1 to favoriteSlots(premium). */
  position: number;
  product: ProductWithStats;
}

export type ProfileImageKind = 'avatar' | 'banner';

export interface ProfileUpdate {
  username: string;
  /** Kept private; others see "First L." (see shortName). */
  firstName: string;
  lastName: string;
  /** Set when the user ticks "I accept the terms" during onboarding. */
  acceptedTerms?: boolean;
}

export type ReportTarget = 'checkin' | 'comment' | 'user' | 'barcode';
export const REPORT_REASONS = [
  'spam',
  'harassment',
  'inappropriate',
  'sales',
  'minor',
  'other',
] as const;
/** The listed reasons, plus 'wrong_product' for a barcode linked to the wrong product. */
export type ReportReason = (typeof REPORT_REASONS)[number] | 'wrong_product';

/** A scanned barcode and the product users linked it to. */
export interface BarcodeLink {
  id: string;
  code: string;
  productId: string;
  /** You linked it, or you're a member of the product's brand: you may remove it. */
  canRemove: boolean;
}

export interface NewReport {
  targetType: ReportTarget;
  targetId: string;
  reason: ReportReason;
  details?: string;
}

export const NAME_MAX_LENGTH = 40;

/**
 * "Ella P.": how others see a name. The last name itself is never shown or shared.
 * The database trigger on profile_names builds display_name the same way.
 */
export function shortName(firstName: string, lastName: string) {
  const first = firstName.trim().replace(/\s+/g, ' ');
  // Without a first name there is no short name; a lone initial says nothing.
  if (!first) return '';
  const initial = lastName.trim().charAt(0).toUpperCase();
  return initial ? `${first} ${initial}.` : first;
}

/** Thrown when the user picks a username someone else already has. */
export class UsernameTakenError extends Error {
  constructor() {
    super('Username taken');
  }
}

/** A check-in as stored, before likes and comments are counted. */
export interface CheckInBase {
  id: string;
  user: Profile;
  product: Product;
  /** 0.5–5 in half steps, or null for an unrated check-in. */
  rating: number | null;
  note: string;
  /** Where it was made, as text ("Södermalm, Stockholm"), or null. */
  location: string | null;
  /** Flavour and pouch tags, from FLAVOR_TAGS and POUCH_TAGS. */
  tags: CheckInTag[];
  photoUrl: string | null;
  createdAt: string;
}

export interface CheckIn extends CheckInBase {
  likeCount: number;
  commentCount: number;
  /** Whether the signed-in user has liked it. */
  likedByMe: boolean;
}

export interface Comment {
  id: string;
  checkInId: string;
  user: Profile;
  body: string;
  createdAt: string;
  /** The top comment this replies to; replies are one level deep. */
  parentId: string | null;
}

export const COMMENT_MAX_LENGTH = 500;

/** How another user relates to you. outgoing = you asked them, incoming = they asked you. */
export type FriendStatus = 'self' | 'none' | 'outgoing' | 'incoming' | 'friends';

/** Whose check-ins to show: your friends' (and your own), or everyone's. */
export type CheckInScope = 'friends' | 'all';

export interface NewCheckIn {
  productId: string;
  rating: number | null;
  note: string;
  location?: string | null;
  tags?: CheckInTag[];
  /** Local file URI of an already resized photo, uploaded on save. */
  photoUri?: string | null;
}

export interface CheckInEdit {
  rating: number | null;
  note: string;
  location: string | null;
  tags: CheckInTag[];
  /** Leave out to keep the photo, null removes it, a local URI replaces it. */
  photoUri?: string | null;
}

export type BrandClaimStatus = 'pending' | 'approved' | 'rejected';

/** What the signed-in user may do for a brand. */
export interface BrandAccess {
  /** Approved: may replace the brand's product photos and logo. */
  member: boolean;
  /** Your own claim on the brand, if you have filed one. */
  claim: BrandClaimStatus | null;
}

export interface NewBrandClaim {
  brand: string;
  company: string;
  contactEmail: string;
  jobTitle?: string;
  message?: string;
}

export const BRAND_CLAIM_MESSAGE_MAX = 1000;

export type NotificationKind =
  | 'friend_request'
  | 'friend_accepted'
  | 'comment'
  | 'comment_reply'
  | 'mention'
  | 'like'
  | 'friend_checkin';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actor: Profile;
  /** Set for comments, replies, mentions, likes and friends' check-ins. */
  checkInId: string | null;
  /** For a mention: true when it was in a comment, false when in a check-in's note. */
  inComment: boolean;
  /** "Brand Name" of the check-in's pouch, when there is one. */
  productName: string | null;
  commentBody: string | null;
  createdAt: string;
  read: boolean;
}

/** Which kinds of notification reach you as push notifications. */
export interface NotificationSettings {
  friendRequests: boolean;
  comments: boolean;
  mentions: boolean;
  likes: boolean;
  friendCheckIns: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  friendRequests: true,
  comments: true,
  mentions: true,
  likes: true,
  friendCheckIns: true,
};

export interface Repository {
  listProducts(opts?: { query?: string; type?: PouchType }): Promise<ProductWithStats[]>;
  getProduct(id: string): Promise<ProductWithStats | null>;
  /** The product a (normalized) barcode is linked to, or null if nobody linked it yet. */
  findBarcode(code: string): Promise<BarcodeLink | null>;
  /** Links an unknown barcode. If someone linked it first, returns their link instead. */
  linkBarcode(code: string, productId: string): Promise<BarcodeLink>;
  removeBarcode(id: string): Promise<void>;
  /** Check-ins from your friends and yourself, newest first. */
  listFeed(): Promise<CheckIn[]>;
  listProductCheckIns(productId: string, scope?: CheckInScope): Promise<CheckIn[]>;
  listMyCheckIns(): Promise<CheckIn[]>;
  listUserCheckIns(userId: string): Promise<CheckIn[]>;
  getProfile(userId: string): Promise<Profile | null>;
  /** The person with this username (as in an @mention), or null. */
  getProfileByUsername(username: string): Promise<Profile | null>;
  /** Other people by username or name, for finding friends. */
  searchUsers(query: string): Promise<Profile[]>;
  getFriendStatus(userId: string): Promise<FriendStatus>;
  listFriends(): Promise<Profile[]>;
  /** People who have asked to be your friend. */
  listFriendRequests(): Promise<Profile[]>;
  /** Asks to be friends; if they already asked you, this accepts instead. */
  sendFriendRequest(userId: string): Promise<void>;
  acceptFriendRequest(userId: string): Promise<void>;
  /** Unfriends, cancels your request or declines theirs. */
  removeFriend(userId: string): Promise<void>;
  /** The signed-in user's profile, or null when signed out. */
  getMe(): Promise<Profile | null>;
  updateMyProfile(update: ProfileUpdate): Promise<Profile>;
  /** Your own first and last name (private), e.g. as Apple or Google gave them. */
  getMyNames(): Promise<{ firstName: string; lastName: string } | null>;
  /** Your public display name; null goes back to "First L." from your names, or the username. */
  setDisplayName(name: string | null): Promise<Profile>;
  /** Uploads a local (already resized) image as the avatar or banner; null removes it. */
  setProfileImage(kind: ProfileImageKind, localUri: string | null): Promise<Profile>;
  createCheckIn(input: NewCheckIn): Promise<CheckIn>;
  getCheckIn(id: string): Promise<CheckIn | null>;
  /** Deletes one of your own check-ins, with its photo, likes and comments. */
  /** Changes your own check-in. */
  updateCheckIn(id: string, edit: CheckInEdit): Promise<CheckIn>;
  deleteCheckIn(id: string): Promise<void>;
  /** Likes (true) or unlikes (false) a check-in as the signed-in user. */
  setLike(checkInId: string, liked: boolean): Promise<void>;
  /** Oldest first, like a conversation. */
  listComments(checkInId: string): Promise<Comment[]>;
  /** parentId: the comment you're replying to (a reply to a reply joins the same thread). */
  addComment(checkInId: string, body: string, parentId?: string | null): Promise<Comment>;
  /** Your own comments, or any comment on your own check-in. */
  deleteComment(commentId: string): Promise<void>;
  /** Sends a report to the moderators. Reporting the same thing twice is a no-op. */
  report(report: NewReport): Promise<void>;
  /**
   * Hides their check-ins and comments from you, ends any friendship, and stops them
   * from commenting on, liking or friending you.
   */
  blockUser(userId: string): Promise<void>;
  unblockUser(userId: string): Promise<void>;
  isBlocked(userId: string): Promise<boolean>;
  listBlocked(): Promise<Profile[]>;
  getBrandAccess(brand: string): Promise<BrandAccess>;
  /** Asks the moderators to make you a member of the brand. A rejected claim is replaced. */
  submitBrandClaim(claim: NewBrandClaim): Promise<void>;
  /** For brand members: uploads a local (already resized) photo as the product's packshot. */
  setProductImage(productId: string, localUri: string): Promise<void>;
  /** For brand members: uploads a local (already resized) image as the brand's logo. */
  setBrandLogo(brand: string, localUri: string): Promise<void>;
  setBio(bio: string | null): Promise<Profile>;
  /** Someone's friends: your own, or a friend's. Others get an empty list. */
  listUserFriends(userId: string): Promise<Profile[]>;
  getFavorites(userId: string): Promise<Favorite[]>;
  /** Puts a pouch in one of your favourite slots (null empties it). */
  setFavorite(position: number, productId: string | null): Promise<void>;
  /** Check-ins per rating, index 0 = 0.5 stars up to index 9 = 5 stars. */
  getRatingCounts(productId: string): Promise<number[]>;
  /** null removes it. Needs Plus. */
  setBannerColor(color: string | null): Promise<Profile>;
  listUserLists(userId: string): Promise<PouchList[]>;
  getList(id: string): Promise<{ list: PouchList; products: ProductWithStats[] } | null>;
  createList(name: string): Promise<PouchList>;
  renameList(id: string, name: string): Promise<void>;
  deleteList(id: string): Promise<void>;
  /** Ids of your own lists that hold the product. */
  listsWithProduct(productId: string): Promise<string[]>;
  setInList(listId: string, productId: string, inList: boolean): Promise<void>;
  /** Asks the server to check the store for the caller's Plus and update their profile. */
  syncPremium(): Promise<void>;
  /** Demo mode only: turns Pouchd Plus on or off without a purchase. */
  setDemoPremium?(on: boolean): Promise<void>;
  /** How often each tag was used on a product's check-ins, most used first. */
  getTagCounts(productId: string): Promise<TagCount[]>;
  /** Highest average rating, from products with at least MIN_RATINGS_FOR_TOP ratings. */
  listTopRated(opts?: { type?: PouchType }): Promise<ProductWithStats[]>;
  /** Your notifications, newest first. */
  listNotifications(): Promise<AppNotification[]>;
  countUnreadNotifications(): Promise<number>;
  markNotificationsRead(): Promise<void>;
  /** Empties your notification list (they stay hidden; nothing is sent again). */
  clearNotifications(): Promise<void>;
  getNotificationSettings(): Promise<NotificationSettings>;
  setNotificationSettings(settings: NotificationSettings): Promise<void>;
  /** Whether you get a notification when this friend checks in. */
  getCheckInAlert(userId: string): Promise<boolean>;
  setCheckInAlert(userId: string, on: boolean): Promise<void>;
  /** Friends you get a notification from when they check in, by name. */
  listCheckInAlerts(): Promise<Profile[]>;
  /** Stores this device's Expo push token for the signed-in user. */
  registerPushToken(token: string, language: 'en' | 'sv'): Promise<void>;
  unregisterPushToken(token: string): Promise<void>;
}

export type AuthProvider = 'apple' | 'google';

/** Thrown when the user closes the sign-in sheet; callers should stay silent. */
export class AuthCanceledError extends Error {
  constructor() {
    super('Sign-in canceled');
  }
}

/** The emailed code was wrong or has expired. */
export class InvalidEmailCodeError extends Error {
  constructor() {
    super('Invalid or expired code');
  }
}

/** An Apple account can only be deleted where Sign in with Apple is available (iOS). */
export class AppleReauthRequiredError extends Error {
  constructor() {
    super('Apple re-authentication required');
  }
}

export interface AuthBackend {
  getUserId(): Promise<string | null>;
  /** Emails a 6-digit sign-in code; creates the account on first use. */
  sendEmailCode(email: string): Promise<void>;
  /** Signs in with the code from the email. Throws InvalidEmailCodeError if it's wrong. */
  verifyEmailCode(email: string, code: string): Promise<void>;
  /** Calls back with the new user id (or null) whenever the session changes. */
  subscribe(cb: (userId: string | null) => void): () => void;
  signIn(provider: AuthProvider): Promise<void>;
  signOut(): Promise<void>;
  /** Permanently deletes the account and all of the user's check-ins. */
  deleteAccount(): Promise<void>;
}
