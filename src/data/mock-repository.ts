import { normalizeSearch } from '@/lib/search-text';

import {
  seedCheckIns,
  seedComments,
  seedFriendships,
  seedLikes,
  seedProducts,
  seedProfiles,
} from './seed';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  InvalidEmailCodeError,
  shortName,
  UsernameTakenError,
  type AppNotification,
  type AuthBackend,
  type BarcodeLink,
  type CheckIn,
  type CheckInBase,
  type CheckInTag,
  type PouchList,
  favoriteSlots,
  FREE_LIST_LIMIT,
  type Comment,
  type FriendStatus,
  type Product,
  type ProductWithStats,
  type Profile,
  type Repository,
} from './types';

/** In-memory repository + fake auth, used when no Supabase project is configured. */
export function createMockBackend(): { repo: Repository; auth: AuthBackend } {
  const checkIns: CheckInBase[] = [...seedCheckIns];
  const comments: Comment[] = [...seedComments];
  const likes = new Map(Object.entries(seedLikes).map(([id, users]) => [id, new Set(users)]));
  let friendships = seedFriendships.map((f) => ({ ...f }));
  const blocked = new Set<string>();
  const reports: { key: string }[] = [];
  const barcodes = new Map<string, BarcodeLink>();
  let nameChosen = false;
  // Ella's favourites, so other people's profiles have something to show.
  const favorites = new Map<string, (string | null)[]>([
    [
      'u1',
      seedCheckIns
        .filter((c) => c.user.id === 'u1')
        .map((c) => c.product.id)
        .slice(0, 3),
    ],
  ]);
  let notificationSettings = { ...DEFAULT_NOTIFICATION_SETTINGS };
  const checkInAlerts = new Set<string>();
  // A few to look at: the pending friend request and a friend's latest check-in.
  const friendCheckIn = seedCheckIns.find((c) => c.user.id !== seedProfiles[0].id);
  const notifications: AppNotification[] = [
    ...seedFriendships
      .filter((f) => f.to === seedProfiles[0].id && !f.accepted)
      .map((f, i) => ({
        id: `n-req-${i}`,
        kind: 'friend_request' as const,
        actor: seedProfiles.find((p) => p.id === f.from)!,
        checkInId: null,
        inComment: false,
        productName: null,
        commentBody: null,
        createdAt: new Date(Date.now() - 20 * 60_000).toISOString(),
        read: false,
      })),
    ...(friendCheckIn
      ? [
          {
            id: 'n-checkin',
            kind: 'friend_checkin' as const,
            actor: friendCheckIn.user,
            checkInId: friendCheckIn.id,
            inComment: false,
            productName: `${friendCheckIn.product.brand} ${friendCheckIn.product.name}`,
            commentBody: null,
            createdAt: friendCheckIn.createdAt,
            read: true,
          },
        ]
      : []),
  ];
  const visibleTo = <T extends { user: Profile }>(items: T[]) =>
    items.filter((x) => !blocked.has(x.user.id));
  /** Lists, newest product first; Ella has one so the profile section shows in demo mode. */
  const lists: { id: string; userId: string; name: string; items: string[] }[] = [
    {
      id: 'list-ella',
      userId: 'u1',
      name: 'Vill prova',
      items: seedProducts
        .filter((p) => p.flavor === 'berry')
        .slice(0, 5)
        .map((p) => p.id),
    },
  ];
  const productById = (id: string) => withStats(seedProducts.find((p) => p.id === id)!);
  const toList = (l: (typeof lists)[number]): PouchList => ({
    id: l.id,
    userId: l.userId,
    name: l.name,
    itemCount: l.items.length,
    preview: l.items.slice(0, 4).map(productById),
  });
  const me: Profile = { ...seedProfiles[0] };
  let myNames: { firstName: string; lastName: string } | null = null;
  // Brand claims are approved on the spot in demo mode, so the brand tools can be tried.
  const brandMembers = new Set<string>();
  const productImages = new Map<string, string>();
  const brandLogos = new Map<string, string>();
  /** Applies images uploaded by brand members, like the database does. */
  const withBrandUploads = (p: Product): Product => {
    const image = productImages.get(p.id);
    const logo = brandLogos.get(p.brand);
    return {
      ...p,
      imageUrl: image ?? p.imageUrl,
      imageCredit: image ? null : p.imageCredit,
      brandLogo: logo ? { url: logo, credit: null } : p.brandLogo,
      brandVerified: brandMembers.has(p.brand),
    };
  };

  const between = (a: string, b: string) =>
    friendships.find((f) => (f.from === a && f.to === b) || (f.from === b && f.to === a));
  const friendIds = () =>
    friendships
      .filter((f) => f.accepted && (f.from === me.id || f.to === me.id))
      .map((f) => (f.from === me.id ? f.to : f.from));
  const profileById = (id: string) => (id === me.id ? me : seedProfiles.find((p) => p.id === id));
  const statusWith = (id: string): FriendStatus => {
    if (id === me.id) return 'self';
    const f = between(me.id, id);
    if (!f) return 'none';
    if (f.accepted) return 'friends';
    return f.from === me.id ? 'outgoing' : 'incoming';
  };
  let signedIn = false;
  const authListeners = new Set<(id: string | null) => void>();
  const emit = () => authListeners.forEach((l) => l(signedIn ? me.id : null));

  const byNewest = (a: CheckInBase, b: CheckInBase) => b.createdAt.localeCompare(a.createdAt);

  const withStats = (seed: Product): ProductWithStats => {
    const p = withBrandUploads(seed);
    const rated = checkIns.filter((c) => c.product.id === p.id && c.rating != null);
    const sum = rated.reduce((acc, c) => acc + (c.rating ?? 0), 0);
    return {
      ...p,
      avgRating: rated.length ? sum / rated.length : null,
      ratingCount: rated.length,
    };
  };

  const withSocial = (c: CheckInBase): CheckIn => ({
    ...c,
    product: withBrandUploads(c.product),
    likeCount: likes.get(c.id)?.size ?? 0,
    commentCount: comments.filter((m) => m.checkInId === c.id).length,
    likedByMe: likes.get(c.id)?.has(me.id) ?? false,
  });

  const repo: Repository = {
    async listProducts({ query, type } = {}) {
      const q = normalizeSearch(query?.trim() ?? '');
      return (
        seedProducts
          .filter((p) => !type || p.type === type)
          .filter((p) => !q || normalizeSearch(`${p.brand} ${p.name}`).includes(q))
          // Same order as the database query: brand, name, strength.
          .sort(
            (a, b) =>
              a.brand.localeCompare(b.brand, 'sv') ||
              a.name.localeCompare(b.name, 'sv') ||
              a.strengthMg - b.strengthMg,
          )
          .map(withStats)
      );
    },
    async getProduct(id) {
      const p = seedProducts.find((x) => x.id === id);
      return p ? withStats(p) : null;
    },
    async findBarcode(code) {
      return barcodes.get(code) ?? null;
    },
    async linkBarcode(code, productId) {
      const existing = barcodes.get(code);
      if (existing) return existing;
      const link = { id: `bc-${code}`, code, productId, canRemove: true };
      barcodes.set(code, link);
      return link;
    },
    async removeBarcode(id) {
      for (const [code, link] of barcodes) if (link.id === id) barcodes.delete(code);
    },
    async listFeed() {
      const visible = new Set([me.id, ...friendIds()]);
      return visibleTo(checkIns)
        .filter((c) => visible.has(c.user.id))
        .sort(byNewest)
        .map(withSocial);
    },
    async listProductCheckIns(productId, scope = 'all') {
      const visible = new Set([me.id, ...friendIds()]);
      return visibleTo(checkIns)
        .filter((c) => c.product.id === productId)
        .filter((c) => scope === 'all' || visible.has(c.user.id))
        .sort(byNewest)
        .map(withSocial);
    },
    async listMyCheckIns() {
      return checkIns
        .filter((c) => c.user.id === me.id)
        .sort(byNewest)
        .map(withSocial);
    },
    async listUserCheckIns(userId) {
      return checkIns
        .filter((c) => c.user.id === userId)
        .sort(byNewest)
        .map(withSocial);
    },
    async getProfile(userId) {
      const p = profileById(userId);
      return p ? { ...p } : null;
    },
    async getProfileByUsername(username) {
      const name = username.toLowerCase();
      const p = me.username === name ? me : seedProfiles.find((x) => x.username === name);
      return p ? { ...p } : null;
    },
    async searchUsers(query) {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      return seedProfiles.filter(
        (p) =>
          p.id !== me.id &&
          !blocked.has(p.id) &&
          (p.username.includes(q) || p.displayName.toLowerCase().includes(q)),
      );
    },
    async getFriendStatus(userId) {
      return statusWith(userId);
    },
    async listFriends() {
      return friendIds()
        .map(profileById)
        .filter((p): p is Profile => !!p);
    },
    async listFriendRequests() {
      return friendships
        .filter((f) => !f.accepted && f.to === me.id)
        .map((f) => profileById(f.from))
        .filter((p): p is Profile => !!p);
    },
    async sendFriendRequest(userId) {
      const status = statusWith(userId);
      if (status === 'incoming') return repo.acceptFriendRequest(userId);
      if (status === 'none') friendships.push({ from: me.id, to: userId, accepted: false });
    },
    async acceptFriendRequest(userId) {
      const f = friendships.find((x) => x.from === userId && x.to === me.id);
      if (f) f.accepted = true;
    },
    async removeFriend(userId) {
      const f = between(me.id, userId);
      friendships = friendships.filter((x) => x !== f);
    },
    async getMe() {
      return signedIn ? { ...me } : null;
    },
    async updateMyProfile({ username, firstName, lastName }) {
      if (seedProfiles.some((p) => p.id !== me.id && p.username === username)) {
        throw new UsernameTakenError();
      }
      myNames = { firstName: firstName.trim(), lastName: lastName.trim() };
      // Like the database: names only set the display name while it isn't a chosen one.
      const chosen = nameChosen;
      Object.assign(me, {
        username,
        displayName: chosen ? me.displayName : shortName(firstName, lastName) || username,
        onboarded: true,
      });
      // Demo mode keeps no record of terms acceptance; Supabase stores terms_accepted_at.
      return { ...me };
    },
    async setDisplayName(name) {
      const value = name?.trim().replace(/\s+/g, ' ');
      const fromNames = myNames ? shortName(myNames.firstName, myNames.lastName) : '';
      me.displayName = value || fromNames || me.username;
      nameChosen = !!value;
      return { ...me };
    },
    async getMyNames() {
      return myNames;
    },
    async setProfileImage(kind, localUri) {
      // Demo mode keeps the local file URI; it is shown straight from the device.
      if (kind === 'avatar') me.avatarUrl = localUri;
      else me.bannerUrl = localUri;
      return { ...me };
    },
    async createCheckIn({ productId, rating, note, location, tags, photoUri }) {
      const product = seedProducts.find((p) => p.id === productId);
      if (!product) throw new Error(`Unknown product ${productId}`);
      const checkIn: CheckInBase = {
        id: `local-${Date.now()}`,
        user: me,
        product,
        rating,
        note,
        location: location?.trim() || null,
        tags: tags ?? [],
        photoUrl: photoUri ?? null,
        createdAt: new Date().toISOString(),
      };
      checkIns.push(checkIn);
      return withSocial(checkIn);
    },
    async getCheckIn(id) {
      const c = checkIns.find((x) => x.id === id);
      return c ? withSocial(c) : null;
    },
    async setLike(checkInId, liked) {
      const set = likes.get(checkInId) ?? new Set<string>();
      if (liked) set.add(me.id);
      else set.delete(me.id);
      likes.set(checkInId, set);
    },
    async listComments(checkInId) {
      return visibleTo(comments)
        .filter((m) => m.checkInId === checkInId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async addComment(checkInId, body, parentId = null) {
      // Like the database: a reply to a reply joins the top comment's thread.
      const parent = parentId ? comments.find((m) => m.id === parentId) : undefined;
      const comment: Comment = {
        id: `local-${Date.now()}`,
        checkInId,
        user: me,
        body,
        createdAt: new Date().toISOString(),
        parentId: parent ? (parent.parentId ?? parent.id) : null,
      };
      comments.push(comment);
      return comment;
    },
    async updateCheckIn(id, { rating, note, location, tags, photoUri }) {
      const c = checkIns.find((x) => x.id === id && x.user.id === me.id);
      if (!c) throw new Error('Check-in not found or not yours');
      c.rating = rating;
      c.note = note.trim();
      c.location = location?.trim() || null;
      c.tags = tags;
      if (photoUri !== undefined) c.photoUrl = photoUri;
      return withSocial(c);
    },
    async deleteCheckIn(id) {
      const i = checkIns.findIndex((c) => c.id === id && c.user.id === me.id);
      if (i < 0) throw new Error('Check-in not found or not yours');
      checkIns.splice(i, 1);
      for (let j = comments.length - 1; j >= 0; j--) {
        if (comments[j].checkInId === id) comments.splice(j, 1);
      }
      likes.delete(id);
    },
    async deleteComment(commentId) {
      // Its replies go with it.
      for (let i = comments.length - 1; i >= 0; i--) {
        if (comments[i].id === commentId || comments[i].parentId === commentId) {
          comments.splice(i, 1);
        }
      }
    },
    async report({ targetType, targetId }) {
      const key = `${targetType}:${targetId}`;
      if (!reports.some((r) => r.key === key)) reports.push({ key });
    },
    async blockUser(userId) {
      blocked.add(userId);
      friendships = friendships.filter((f) => f !== between(me.id, userId));
    },
    async unblockUser(userId) {
      blocked.delete(userId);
    },
    async isBlocked(userId) {
      return blocked.has(userId);
    },
    async listBlocked() {
      return [...blocked].map(profileById).filter((p): p is Profile => !!p);
    },
    async getBrandAccess(brand) {
      const member = brandMembers.has(brand);
      return { member, claim: member ? 'approved' : null };
    },
    async submitBrandClaim({ brand }) {
      brandMembers.add(brand);
    },
    async setProductImage(productId, localUri) {
      const p = seedProducts.find((x) => x.id === productId);
      if (!p || !brandMembers.has(p.brand)) throw new Error('Not a member of this brand');
      productImages.set(productId, localUri);
    },
    async setBrandLogo(brand, localUri) {
      if (!brandMembers.has(brand)) throw new Error('Not a member of this brand');
      brandLogos.set(brand, localUri);
    },
    async setBio(bio) {
      me.bio = bio?.trim() || null;
      return { ...me };
    },
    async listUserFriends(userId) {
      // Your own friends, or a friend's; in demo mode friends' friends are made up.
      if (userId === me.id) return this.listFriends();
      if (!friendIds().includes(userId)) return [];
      return seedProfiles.filter((p) => p.id !== userId && p.id !== me.id).slice(0, 2);
    },
    async getFavorites(userId) {
      const list = favorites.get(userId) ?? [];
      return list.flatMap((id, i) => {
        const p = id ? seedProducts.find((x) => x.id === id) : undefined;
        return p ? [{ position: i + 1, product: withStats(p) }] : [];
      });
    },
    async setFavorite(position, productId) {
      if (position > favoriteSlots(me.premium)) throw new Error('Pouchd Plus required');
      const list = (favorites.get(me.id) ?? [null, null, null, null, null]).map((id) =>
        id === productId ? null : id,
      );
      list[position - 1] = productId;
      favorites.set(me.id, list);
    },
    async setBannerColor(color) {
      if (color && !me.premium) throw new Error('Pouchd Plus required');
      me.bannerColor = color;
      return { ...me };
    },
    async syncPremium() {},
    async setDemoPremium(on) {
      me.premium = on;
      if (!on) me.bannerColor = null;
    },
    async listUserLists(userId) {
      return lists.filter((l) => l.userId === userId).map(toList);
    },
    async getList(id) {
      const l = lists.find((x) => x.id === id);
      return l ? { list: toList(l), products: l.items.map(productById) } : null;
    },
    async createList(name) {
      const own = lists.filter((l) => l.userId === me.id).length;
      if (!me.premium && own >= FREE_LIST_LIMIT) throw new Error('Pouchd Plus required');
      const l = { id: `list-${Date.now()}`, userId: me.id, name: name.trim(), items: [] };
      lists.push(l);
      return toList(l);
    },
    async renameList(id, name) {
      const l = lists.find((x) => x.id === id && x.userId === me.id);
      if (l) l.name = name.trim();
    },
    async deleteList(id) {
      const i = lists.findIndex((x) => x.id === id && x.userId === me.id);
      if (i >= 0) lists.splice(i, 1);
    },
    async listsWithProduct(productId) {
      return lists
        .filter((l) => l.userId === me.id && l.items.includes(productId))
        .map((l) => l.id);
    },
    async setInList(listId, productId, inList) {
      const l = lists.find((x) => x.id === listId && x.userId === me.id);
      if (!l) return;
      l.items = l.items.filter((id) => id !== productId);
      if (inList) l.items.unshift(productId);
    },
    async getRatingCounts(productId) {
      const counts = Array<number>(10).fill(0);
      for (const c of checkIns) {
        if (c.product.id === productId && c.rating != null) counts[Math.round(c.rating * 2) - 1]++;
      }
      return counts;
    },
    async getTagCounts(productId) {
      const counts = new Map<CheckInTag, number>();
      for (const c of checkIns) {
        if (c.product.id !== productId) continue;
        for (const tag of c.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
      return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
    },
    async listTopRated({ type } = {}) {
      // Demo mode has few ratings, so any rated product counts.
      return seedProducts
        .filter((p) => !type || p.type === type)
        .map(withStats)
        .filter((p) => p.ratingCount > 0)
        .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0) || b.ratingCount - a.ratingCount)
        .slice(0, 50);
    },
    async listNotifications() {
      return notifications.filter((n) => !blocked.has(n.actor.id)).map((n) => ({ ...n }));
    },
    async countUnreadNotifications() {
      return notifications.filter((n) => !n.read && !blocked.has(n.actor.id)).length;
    },
    async markNotificationsRead() {
      notifications.forEach((n) => (n.read = true));
    },
    async clearNotifications() {
      notifications.length = 0;
    },
    async getNotificationSettings() {
      return { ...notificationSettings };
    },
    async setNotificationSettings(s) {
      notificationSettings = { ...s };
    },
    async getCheckInAlert(userId) {
      return checkInAlerts.has(userId);
    },
    async setCheckInAlert(userId, on) {
      if (on) checkInAlerts.add(userId);
      else checkInAlerts.delete(userId);
    },
    async listCheckInAlerts() {
      return [...checkInAlerts]
        .map(profileById)
        .filter((p): p is Profile => !!p)
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
    },
    // Demo mode never sends push notifications.
    async registerPushToken() {},
    async unregisterPushToken() {},
  };

  const auth: AuthBackend = {
    async getUserId() {
      return signedIn ? me.id : null;
    },
    subscribe(cb) {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },
    async signIn() {
      signedIn = true;
      emit();
    },
    async sendEmailCode() {
      // Demo mode sends nothing; any 6-digit code signs you in.
    },
    async verifyEmailCode(_email, code) {
      if (!/^\d{6}$/.test(code)) throw new InvalidEmailCodeError();
      signedIn = true;
      emit();
    },
    async signOut() {
      signedIn = false;
      emit();
    },
    async deleteAccount() {
      for (let i = checkIns.length - 1; i >= 0; i--) {
        if (checkIns[i].user.id === me.id) checkIns.splice(i, 1);
      }
      for (let i = comments.length - 1; i >= 0; i--) {
        if (comments[i].user.id === me.id) comments.splice(i, 1);
      }
      likes.forEach((set) => set.delete(me.id));
      friendships = seedFriendships.map((f) => ({ ...f }));
      blocked.clear();
      Object.assign(me, seedProfiles[0]);
      signedIn = false;
      emit();
    },
  };

  return { repo, auth };
}
