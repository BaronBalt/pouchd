import type { SupabaseClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { normalizeSearch } from '@/lib/search-text';

import {
  DEFAULT_NOTIFICATION_SETTINGS,
  MIN_RATINGS_FOR_TOP,
  shortName,
  UsernameTakenError,
  type BarcodeLink,
  type CheckInTag,
  type NotificationKind,
  type BrandClaimStatus,
  type CheckIn,
  type Comment,
  type FriendStatus,
  type Product,
  type ProductWithStats,
  type Profile,
  type Repository,
} from './types';

type ProductRow = {
  id: string;
  brand: string;
  name: string;
  type: Product['type'];
  format: Product['format'];
  strength_mg: number;
  flavor: Product['flavor'];
  description_en: string | null;
  description_sv: string | null;
  image_path: string | null;
  image_url: string | null;
  image_credit: string | null;
  image_credit_url: string | null;
  // From products_with_stats:
  brand_logo_path?: string | null;
  brand_logo_url?: string | null;
  brand_logo_credit?: string | null;
  brand_logo_credit_url?: string | null;
  brand_verified?: boolean | null;
  // From the check-in embed:
  brand_info?: BrandRow | null;
  avg_rating?: number | null;
  rating_count?: number | null;
};

type BrandRow = {
  logo_path: string | null;
  logo_url: string | null;
  logo_credit: string | null;
  logo_credit_url: string | null;
  verified: boolean;
};

type ProfileRow = {
  id: string;
  username: string;
  display_name: string | null;
  onboarded: boolean;
  avatar_path: string | null;
  banner_path: string | null;
  bio: string | null;
  premium_until: string | null;
  banner_color: string | null;
};

const PROFILE_COLUMNS =
  'id, username, display_name, onboarded, avatar_path, banner_path, bio, premium_until, banner_color';

type ListRow = {
  id: string;
  user_id: string;
  name: string;
  items: { product_id: string; created_at: string }[];
};

type NotificationRow = {
  id: string;
  kind: NotificationKind;
  checkin_id: string | null;
  created_at: string;
  read_at: string | null;
  actor: ProfileRow;
  checkin: { product: { brand: string; name: string } | null } | null;
  comment_id: string | null;
  comment: { body: string } | null;
};

type CheckInRow = {
  id: string;
  rating: number | null;
  note: string | null;
  location: string | null;
  tags: CheckInTag[] | null;
  photo_path: string | null;
  created_at: string;
  user: ProfileRow;
  product: ProductRow;
  likes: { user_id: string }[];
  comments: { count: number }[];
};

// Liker ids come along so one request gives both the count and whether you liked it.
// checkins reach profiles twice (author, and through checkin_likes), so name the author key.
const CHECKIN_SELECT = `id, rating, note, location, tags, photo_path, created_at, user:profiles!checkins_user_id_fkey!inner(${PROFILE_COLUMNS}), product:products!inner(*, brand_info:brands(logo_path, logo_url, logo_credit, logo_credit_url, verified)), likes:checkin_likes(user_id), comments:checkin_comments(count)`;

type CommentRow = {
  id: string;
  checkin_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  user: ProfileRow;
};

type FriendshipRow = {
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
};

const COMMENT_SELECT = `id, checkin_id, parent_id, body, created_at, user:profiles!inner(${PROFILE_COLUMNS})`;

type Bucket = 'checkin-photos' | 'profile-images' | 'product-images';

export function createSupabaseRepository(supabase: SupabaseClient): Repository {
  const publicUrl = (bucket: Bucket, path: string | null) =>
    path ? supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl : null;

  /** The brand's own uploaded logo, else a linked free logo with its credit. */
  const toBrandLogo = (b: BrandRow | null): Product['brandLogo'] => {
    if (!b) return null;
    const uploaded = publicUrl('product-images', b.logo_path);
    if (uploaded) return { url: uploaded, credit: null };
    if (!b.logo_url) return null;
    return {
      url: b.logo_url,
      credit: b.logo_credit ? { text: b.logo_credit, url: b.logo_credit_url } : null,
    };
  };

  const brandOf = (r: ProductRow): BrandRow | null =>
    r.brand_info ??
    (r.brand_verified == null
      ? null
      : {
          logo_path: r.brand_logo_path ?? null,
          logo_url: r.brand_logo_url ?? null,
          logo_credit: r.brand_logo_credit ?? null,
          logo_credit_url: r.brand_logo_credit_url ?? null,
          verified: r.brand_verified,
        });

  const toProduct = (r: ProductRow): Product => ({
    id: r.id,
    brand: r.brand,
    name: r.name,
    type: r.type,
    format: r.format,
    strengthMg: Number(r.strength_mg),
    flavor: r.flavor,
    description:
      r.description_en || r.description_sv
        ? { en: r.description_en ?? '', sv: r.description_sv ?? r.description_en ?? '' }
        : undefined,
    // Uploaded official photo, then a linked free photo. Never a check-in photo.
    imageUrl: publicUrl('product-images', r.image_path) ?? r.image_url,
    imageCredit:
      !r.image_path && r.image_url && r.image_credit
        ? { text: r.image_credit, url: r.image_credit_url }
        : null,
    brandLogo: toBrandLogo(brandOf(r)),
    brandVerified: brandOf(r)?.verified ?? false,
  });

  const toProductWithStats = (r: ProductRow): ProductWithStats => ({
    ...toProduct(r),
    avgRating: r.avg_rating == null ? null : Number(r.avg_rating),
    ratingCount: Number(r.rating_count ?? 0),
  });

  const toProfile = (r: ProfileRow): Profile => ({
    id: r.id,
    username: r.username,
    displayName: r.display_name ?? r.username,
    onboarded: r.onboarded,
    avatarUrl: publicUrl('profile-images', r.avatar_path),
    bannerUrl: publicUrl('profile-images', r.banner_path),
    bio: r.bio,
    premium: !!r.premium_until && new Date(r.premium_until) > new Date(),
    bannerColor: r.banner_color,
  });

  /** Lists with their newest products first; `limit` caps how many products each gets. */
  async function withListProducts(rows: ListRow[], limit: number) {
    const ordered = rows.map((r) => ({
      row: r,
      ids: [...r.items]
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((i) => i.product_id),
    }));
    const wanted = [...new Set(ordered.flatMap((o) => o.ids.slice(0, limit)))];
    const byId = new Map<string, ProductWithStats>();
    if (wanted.length) {
      const { data, error } = await supabase
        .from('products_with_stats')
        .select('*')
        .in('id', wanted);
      if (error) throw error;
      for (const p of data as ProductRow[]) byId.set(p.id, toProductWithStats(p));
    }
    return ordered.map(({ row, ids }) => {
      const products = ids.slice(0, limit).flatMap((id) => byId.get(id) ?? []);
      return {
        list: {
          id: row.id,
          userId: row.user_id,
          name: row.name,
          itemCount: ids.length,
          preview: products.slice(0, 4),
        },
        products,
      };
    });
  }

  const toCheckIn = (r: CheckInRow, uid: string | null): CheckIn => ({
    id: r.id,
    user: toProfile(r.user),
    product: toProduct(r.product),
    rating: r.rating == null ? null : Number(r.rating),
    note: r.note ?? '',
    tags: r.tags ?? [],
    location: r.location ?? null,
    photoUrl: publicUrl('checkin-photos', r.photo_path),
    createdAt: r.created_at,
    likeCount: r.likes?.length ?? 0,
    commentCount: Number(r.comments?.[0]?.count ?? 0),
    likedByMe: !!uid && (r.likes ?? []).some((l) => l.user_id === uid),
  });

  const toComment = (r: CommentRow): Comment => ({
    id: r.id,
    checkInId: r.checkin_id,
    user: toProfile(r.user),
    body: r.body,
    createdAt: r.created_at,
    parentId: r.parent_id,
  });

  async function currentUserId(): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  }

  /** People you have blocked; their content is left out of every list. */
  async function blockedIds(): Promise<Set<string>> {
    const uid = await currentUserId();
    if (!uid) return new Set();
    const { data, error } = await supabase
      .from('user_blocks')
      .select('blocked_id')
      .eq('blocker_id', uid);
    if (error) throw error;
    return new Set((data as { blocked_id: string }[]).map((b) => b.blocked_id));
  }

  type BarcodeRow = {
    id: string;
    code: string;
    product_id: string;
    added_by: string | null;
    product: { brand: string };
  };

  async function toBarcodeLink(r: BarcodeRow, uid: string): Promise<BarcodeLink> {
    let canRemove = r.added_by === uid;
    if (!canRemove) {
      const { data } = await supabase
        .from('brand_members')
        .select('brand')
        .eq('user_id', uid)
        .eq('brand', r.product.brand);
      canRemove = !!data?.length;
    }
    return { id: r.id, code: r.code, productId: r.product_id, canRemove };
  }

  async function toCheckIns(data: unknown) {
    const [uid, blocked] = await Promise.all([currentUserId(), blockedIds()]);
    return (data as CheckInRow[])
      .filter((r) => !blocked.has(r.user.id))
      .map((r) => toCheckIn(r, uid));
  }

  async function userId(): Promise<string> {
    const uid = await currentUserId();
    if (!uid) throw new Error('Not signed in');
    return uid;
  }

  /**
   * Uploads a local JPEG to `<bucket>/<uid>/<random>.jpg` and returns that path.
   * The folder name is what the storage policies and column checks enforce.
   */
  async function upload(bucket: Bucket, localUri: string) {
    const uid = await userId();
    const path = `${uid}/${Crypto.randomUUID()}.jpg`;
    const bytes = await new File(localUri).arrayBuffer();
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw error;
    return path;
  }

  /** Keeps PostgREST filter syntax out of user-typed search terms. */
  const cleanTerm = (q: string) => q.trim().replace(/[%,()*\\]/g, '');

  /** Filter matching the friendship row between you and someone else, in either direction. */
  const pairFilter = (uid: string, other: string) =>
    `and(requester_id.eq.${uid},addressee_id.eq.${other}),and(requester_id.eq.${other},addressee_id.eq.${uid})`;

  async function friendIds(uid: string) {
    const { data, error } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id, status')
      .eq('status', 'accepted')
      .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`);
    if (error) throw error;
    return (data as FriendshipRow[]).map((f) =>
      f.requester_id === uid ? f.addressee_id : f.requester_id,
    );
  }

  async function profilesByIds(ids: string[]) {
    if (!ids.length) return [];
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .in('id', ids)
      .order('username');
    if (error) throw error;
    return (data as ProfileRow[]).map(toProfile);
  }

  async function friendStatus(uid: string, other: string): Promise<FriendStatus> {
    if (uid === other) return 'self';
    const { data, error } = await supabase
      .from('friendships')
      .select('requester_id, addressee_id, status')
      .or(pairFilter(uid, other))
      .maybeSingle();
    if (error) throw error;
    const f = data as FriendshipRow | null;
    if (!f) return 'none';
    if (f.status === 'accepted') return 'friends';
    return f.requester_id === uid ? 'outgoing' : 'incoming';
  }

  async function acceptFrom(uid: string, other: string) {
    const { error } = await supabase
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('requester_id', other)
      .eq('addressee_id', uid);
    if (error) throw error;
  }

  return {
    async listProducts({ query, type } = {}) {
      let q = supabase
        .from('products_with_stats')
        .select('*')
        .order('brand')
        .order('name')
        .order('strength_mg')
        // Supabase serves at most 1000 rows per request by default; the catalog is ~730.
        .limit(1000);
      if (type) q = q.eq('type', type);
      // search_text is "brand name" without accents, so "jalapeno" finds "Jalapeño".
      const term = normalizeSearch(query?.trim() ?? '').replace(/[%_\\]/g, '');
      if (term) q = q.ilike('search_text', `%${term}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data as ProductRow[]).map(toProductWithStats);
    },
    async getProduct(id) {
      const { data, error } = await supabase
        .from('products_with_stats')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data ? toProductWithStats(data as ProductRow) : null;
    },
    async findBarcode(code) {
      const uid = await userId();
      const { data, error } = await supabase
        .from('product_barcodes')
        .select('id, code, product_id, added_by, product:products!inner(brand)')
        .eq('code', code)
        .maybeSingle();
      if (error) throw error;
      return data ? toBarcodeLink(data as unknown as BarcodeRow, uid) : null;
    },
    async linkBarcode(code, productId) {
      const uid = await userId();
      const { error } = await supabase
        .from('product_barcodes')
        .insert({ code, product_id: productId, added_by: uid });
      // 23505: someone linked this code first; theirs stands.
      if (error && error.code !== '23505') throw error;
      const link = await this.findBarcode(code);
      if (!link) throw new Error('Barcode link not found after linking');
      return link;
    },
    async removeBarcode(id) {
      const { data, error } = await supabase
        .from('product_barcodes')
        .delete()
        .eq('id', id)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Barcode link not found or not yours to remove');
    },
    async listFeed() {
      const uid = await userId();
      const { data, error } = await supabase
        .from('checkins')
        .select(CHECKIN_SELECT)
        .in('user_id', [uid, ...(await friendIds(uid))])
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return toCheckIns(data);
    },
    async listProductCheckIns(productId, scope = 'all') {
      let q = supabase.from('checkins').select(CHECKIN_SELECT).eq('product_id', productId);
      if (scope === 'friends') {
        const uid = await userId();
        q = q.in('user_id', [uid, ...(await friendIds(uid))]);
      }
      const { data, error } = await q.order('created_at', { ascending: false }).limit(50);
      if (error) throw error;
      return toCheckIns(data);
    },
    async listMyCheckIns() {
      const uid = await userId();
      const { data, error } = await supabase
        .from('checkins')
        .select(CHECKIN_SELECT)
        .eq('user_id', uid)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return toCheckIns(data);
    },
    async listUserCheckIns(id) {
      const { data, error } = await supabase
        .from('checkins')
        .select(CHECKIN_SELECT)
        .eq('user_id', id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return toCheckIns(data);
    },
    async getProfile(id) {
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data ? toProfile(data as ProfileRow) : null;
    },
    async getProfileByUsername(username) {
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('username', username.toLowerCase())
        .eq('onboarded', true)
        .maybeSingle();
      if (error) throw error;
      return data ? toProfile(data as ProfileRow) : null;
    },
    async searchUsers(query) {
      const term = cleanTerm(query);
      if (!term) return [];
      const uid = await userId();
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('onboarded', true)
        .neq('id', uid)
        .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
        .order('username')
        .limit(25);
      if (error) throw error;
      const blocked = await blockedIds();
      return (data as ProfileRow[]).filter((r) => !blocked.has(r.id)).map(toProfile);
    },
    async getFriendStatus(other) {
      return friendStatus(await userId(), other);
    },
    async listFriends() {
      return profilesByIds(await friendIds(await userId()));
    },
    async listFriendRequests() {
      const uid = await userId();
      const { data, error } = await supabase
        .from('friendships')
        .select('requester_id')
        .eq('addressee_id', uid)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return profilesByIds((data as { requester_id: string }[]).map((r) => r.requester_id));
    },
    async sendFriendRequest(other) {
      const uid = await userId();
      const status = await friendStatus(uid, other);
      if (status === 'incoming') return acceptFrom(uid, other);
      if (status !== 'none') return;
      const { error } = await supabase
        .from('friendships')
        .insert({ requester_id: uid, addressee_id: other });
      // 23505: they asked at the same moment; the pair already exists.
      if (error && error.code !== '23505') throw error;
    },
    async acceptFriendRequest(other) {
      await acceptFrom(await userId(), other);
    },
    async removeFriend(other) {
      const uid = await userId();
      const { error } = await supabase.from('friendships').delete().or(pairFilter(uid, other));
      if (error) throw error;
    },
    async getMe() {
      const { data: session } = await supabase.auth.getSession();
      const uid = session.session?.user.id;
      if (!uid) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', uid)
        .maybeSingle();
      if (error) throw error;
      return data ? toProfile(data as ProfileRow) : null;
    },
    async updateMyProfile({ username, firstName, lastName, acceptedTerms }) {
      const uid = await userId();
      // The full name goes in a private table. A trigger sets the public display_name to
      // "Ella P." unless the user has picked their own (see setDisplayName).
      const names = await supabase
        .from('profile_names')
        .upsert({ id: uid, first_name: firstName.trim(), last_name: lastName.trim() });
      if (names.error) throw names.error;
      const { data, error } = await supabase
        .from('profiles')
        .update({
          username,
          onboarded: true,
          ...(acceptedTerms ? { terms_accepted_at: new Date().toISOString() } : {}),
        })
        .eq('id', uid)
        .select(PROFILE_COLUMNS)
        .single();
      // 23505 = unique_violation on profiles.username
      if (error?.code === '23505') throw new UsernameTakenError();
      if (error) throw error;
      return toProfile(data as ProfileRow);
    },
    async setDisplayName(name) {
      const uid = await userId();
      let value = name?.trim().replace(/\s+/g, ' ') || null;
      if (!value) {
        const names = await this.getMyNames();
        value = names?.firstName.trim() ? shortName(names.firstName, names.lastName) : null;
      }
      const { data, error } = await supabase
        .from('profiles')
        .update({ display_name: value })
        .eq('id', uid)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      return toProfile(data as ProfileRow);
    },
    async getMyNames() {
      const uid = await currentUserId();
      if (!uid) return null;
      const { data, error } = await supabase
        .from('profile_names')
        .select('first_name, last_name')
        .eq('id', uid)
        .maybeSingle();
      if (error) throw error;
      return data ? { firstName: data.first_name, lastName: data.last_name } : null;
    },
    async setProfileImage(kind, localUri) {
      const uid = await userId();
      const column = kind === 'avatar' ? 'avatar_path' : 'banner_path';
      const { data: before } = await supabase
        .from('profiles')
        .select(column)
        .eq('id', uid)
        .single();
      const path = localUri ? await upload('profile-images', localUri) : null;
      const { data, error } = await supabase
        .from('profiles')
        .update({ [column]: path })
        .eq('id', uid)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      // Best effort: drop the previous file so replaced pictures don't pile up.
      const old = (before as Record<string, string | null> | null)?.[column];
      if (old && old !== path) {
        await supabase.storage
          .from('profile-images')
          .remove([old])
          .catch(() => {});
      }
      return toProfile(data as ProfileRow);
    },
    async createCheckIn({ productId, rating, note, location, tags, photoUri }) {
      const uid = await userId();
      const photoPath = photoUri ? await upload('checkin-photos', photoUri) : null;
      const { data, error } = await supabase
        .from('checkins')
        .insert({
          user_id: uid,
          product_id: productId,
          rating,
          note: note || null,
          location: location?.trim() || null,
          tags: tags ?? [],
          photo_path: photoPath,
        })
        .select(CHECKIN_SELECT)
        .single();
      if (error) throw error;
      return toCheckIn(data as unknown as CheckInRow, uid);
    },
    async getCheckIn(id) {
      const { data, error } = await supabase
        .from('checkins')
        .select(CHECKIN_SELECT)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data ? toCheckIn(data as unknown as CheckInRow, await currentUserId()) : null;
    },
    async setLike(checkInId, liked) {
      const uid = await userId();
      const table = supabase.from('checkin_likes');
      const { error } = liked
        ? // ignoreDuplicates: a double tap must not fail on the primary key.
          await table.upsert(
            { checkin_id: checkInId, user_id: uid },
            { onConflict: 'checkin_id,user_id', ignoreDuplicates: true },
          )
        : await table.delete().eq('checkin_id', checkInId).eq('user_id', uid);
      if (error) throw error;
    },
    async listComments(checkInId) {
      const { data, error } = await supabase
        .from('checkin_comments')
        .select(COMMENT_SELECT)
        .eq('checkin_id', checkInId)
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      const blocked = await blockedIds();
      return (data as unknown as CommentRow[])
        .filter((r) => !blocked.has(r.user.id))
        .map(toComment);
    },
    async addComment(checkInId, body, parentId = null) {
      const uid = await userId();
      const { data, error } = await supabase
        .from('checkin_comments')
        .insert({ checkin_id: checkInId, user_id: uid, body, parent_id: parentId })
        .select(COMMENT_SELECT)
        .single();
      if (error) throw error;
      return toComment(data as unknown as CommentRow);
    },
    async updateCheckIn(id, { rating, note, location, tags, photoUri }) {
      const uid = await userId();
      const changes: Record<string, unknown> = {
        rating,
        note: note.trim() || null,
        location: location?.trim() || null,
        tags,
      };
      let oldPhoto: string | null = null;
      if (photoUri !== undefined) {
        const { data: current, error: readError } = await supabase
          .from('checkins')
          .select('photo_path')
          .eq('id', id)
          .eq('user_id', uid)
          .maybeSingle();
        if (readError) throw readError;
        if (!current) throw new Error('Check-in not found or not yours');
        oldPhoto = current.photo_path;
        changes.photo_path = photoUri ? await upload('checkin-photos', photoUri) : null;
      }
      const { data, error } = await supabase
        .from('checkins')
        .update(changes)
        .eq('id', id)
        .eq('user_id', uid)
        .select(CHECKIN_SELECT)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Check-in not found or not yours');
      // Only once the row points at the new photo is the old one safe to remove.
      if (oldPhoto && oldPhoto !== changes.photo_path) {
        await supabase.storage
          .from('checkin-photos')
          .remove([oldPhoto])
          .catch(() => {});
      }
      return toCheckIn(data as unknown as CheckInRow, uid);
    },
    async deleteCheckIn(id) {
      // Likes and comments go with the row (on delete cascade); the photo doesn't.
      const { data, error } = await supabase
        .from('checkins')
        .delete()
        .eq('id', id)
        .select('photo_path')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Check-in not found or not yours');
      if (data.photo_path) {
        await supabase.storage
          .from('checkin-photos')
          .remove([data.photo_path])
          .catch(() => {});
      }
    },
    async deleteComment(commentId) {
      const { error } = await supabase.from('checkin_comments').delete().eq('id', commentId);
      if (error) throw error;
    },
    async report({ targetType, targetId, reason, details }) {
      const uid = await userId();
      const { error } = await supabase.from('reports').insert({
        reporter_id: uid,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details?.trim() || null,
      });
      // 23505: already reported by you; once is enough.
      if (error && error.code !== '23505') throw error;
    },
    async blockUser(other) {
      const uid = await userId();
      // A database trigger also ends any friendship between you.
      const { error } = await supabase
        .from('user_blocks')
        .upsert(
          { blocker_id: uid, blocked_id: other },
          { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true },
        );
      if (error) throw error;
    },
    async unblockUser(other) {
      const uid = await userId();
      const { error } = await supabase
        .from('user_blocks')
        .delete()
        .eq('blocker_id', uid)
        .eq('blocked_id', other);
      if (error) throw error;
    },
    async isBlocked(other) {
      return (await blockedIds()).has(other);
    },
    async listBlocked() {
      return profilesByIds([...(await blockedIds())]);
    },
    async getBrandAccess(brand) {
      const uid = await currentUserId();
      if (!uid) return { member: false, claim: null };
      const [members, claims] = await Promise.all([
        supabase.from('brand_members').select('brand').eq('user_id', uid).eq('brand', brand),
        supabase.from('brand_claims').select('status').eq('user_id', uid).eq('brand', brand),
      ]);
      if (members.error) throw members.error;
      if (claims.error) throw claims.error;
      const claim = (claims.data as { status: BrandClaimStatus }[])[0]?.status ?? null;
      return { member: members.data.length > 0, claim };
    },
    async submitBrandClaim({ brand, company, contactEmail, jobTitle, message }) {
      const uid = await userId();
      // A rejected claim may be filed again; an approved or pending one stays.
      await supabase
        .from('brand_claims')
        .delete()
        .eq('user_id', uid)
        .eq('brand', brand)
        .eq('status', 'rejected');
      const { error } = await supabase.from('brand_claims').insert({
        user_id: uid,
        brand,
        company: company.trim(),
        contact_email: contactEmail.trim(),
        job_title: jobTitle?.trim() || null,
        message: message?.trim() || null,
      });
      // 23505: you already have a claim on this brand.
      if (error && error.code !== '23505') throw error;
    },
    async setProductImage(productId, localUri) {
      const path = await upload('product-images', localUri);
      const { error } = await supabase.rpc('set_product_image', {
        p_product_id: productId,
        p_path: path,
      });
      if (error) {
        await supabase.storage
          .from('product-images')
          .remove([path])
          .catch(() => {});
        throw error;
      }
    },
    async setBrandLogo(brand, localUri) {
      const path = await upload('product-images', localUri);
      const { error } = await supabase.rpc('set_brand_logo', { p_brand: brand, p_path: path });
      if (error) {
        await supabase.storage
          .from('product-images')
          .remove([path])
          .catch(() => {});
        throw error;
      }
    },
    async setBio(bio) {
      const uid = await userId();
      const { data, error } = await supabase
        .from('profiles')
        .update({ bio: bio?.trim() || null })
        .eq('id', uid)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      return toProfile(data as ProfileRow);
    },
    async listUserFriends(target) {
      const { data, error } = await supabase
        .rpc('list_user_friends', { p_user: target })
        .select(PROFILE_COLUMNS);
      if (error) throw error;
      return (data as unknown as ProfileRow[]).map(toProfile);
    },
    async syncPremium() {
      const { error } = await supabase.functions.invoke('revenuecat-sync', { method: 'POST' });
      if (error) throw error;
    },
    async setBannerColor(color) {
      const uid = await userId();
      const { data, error } = await supabase
        .from('profiles')
        .update({ banner_color: color })
        .eq('id', uid)
        .select(PROFILE_COLUMNS)
        .single();
      if (error) throw error;
      return toProfile(data as ProfileRow);
    },
    async listUserLists(target) {
      const { data, error } = await supabase
        .from('lists')
        .select('id, user_id, name, items:list_items(product_id, created_at)')
        .eq('user_id', target)
        .order('created_at');
      if (error) throw error;
      return withListProducts(data as ListRow[], 4).then((r) => r.map((x) => x.list));
    },
    async getList(id) {
      const { data, error } = await supabase
        .from('lists')
        .select('id, user_id, name, items:list_items(product_id, created_at)')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const [result] = await withListProducts([data as ListRow], Infinity);
      return result;
    },
    async createList(name) {
      const uid = await userId();
      const { data, error } = await supabase
        .from('lists')
        .insert({ user_id: uid, name: name.trim() })
        .select('id, user_id, name')
        .single();
      if (error) throw error;
      return { id: data.id, userId: data.user_id, name: data.name, itemCount: 0, preview: [] };
    },
    async renameList(id, name) {
      const { error } = await supabase.from('lists').update({ name: name.trim() }).eq('id', id);
      if (error) throw error;
    },
    async deleteList(id) {
      const { error } = await supabase.from('lists').delete().eq('id', id);
      if (error) throw error;
    },
    async listsWithProduct(productId) {
      const uid = await userId();
      const { data, error } = await supabase
        .from('list_items')
        .select('list_id, list:lists!inner(user_id)')
        .eq('product_id', productId)
        .eq('list.user_id', uid);
      if (error) throw error;
      return data.map((r) => r.list_id as string);
    },
    async setInList(listId, productId, inList) {
      const table = supabase.from('list_items');
      const { error } = inList
        ? await table.upsert(
            { list_id: listId, product_id: productId },
            { onConflict: 'list_id,product_id', ignoreDuplicates: true },
          )
        : await table.delete().eq('list_id', listId).eq('product_id', productId);
      if (error) throw error;
    },
    async getFavorites(target) {
      const { data: rows, error } = await supabase
        .from('profile_favorites')
        .select('position, product_id')
        .eq('user_id', target)
        .order('position');
      if (error) throw error;
      if (!rows.length) return [];
      const { data: products, error: productError } = await supabase
        .from('products_with_stats')
        .select('*')
        .in(
          'id',
          rows.map((r) => r.product_id),
        );
      if (productError) throw productError;
      const byId = new Map((products as ProductRow[]).map((p) => [p.id, toProductWithStats(p)]));
      return rows.flatMap((r) => {
        const product = byId.get(r.product_id);
        return product ? [{ position: r.position, product }] : [];
      });
    },
    async setFavorite(position, productId) {
      const { error } = await supabase.rpc('set_favorite', {
        p_position: position,
        p_product: productId,
      });
      if (error) throw error;
    },
    async getRatingCounts(productId) {
      const { data, error } = await supabase.rpc('product_rating_counts', {
        p_product: productId,
      });
      if (error) throw error;
      const counts = Array<number>(10).fill(0);
      for (const r of data as { rating: number | string; count: number | string }[]) {
        const i = Math.round(Number(r.rating) * 2) - 1;
        if (i >= 0 && i < 10) counts[i] = Number(r.count);
      }
      return counts;
    },
    async getTagCounts(productId) {
      const { data, error } = await supabase.rpc('product_tag_counts', { p_product: productId });
      if (error) throw error;
      return (data as { tag: CheckInTag; count: number | string }[]).map((r) => ({
        tag: r.tag,
        count: Number(r.count),
      }));
    },
    async listTopRated({ type } = {}) {
      let q = supabase
        .from('products_with_stats')
        .select('*')
        .gte('rating_count', MIN_RATINGS_FOR_TOP)
        .order('avg_rating', { ascending: false })
        .order('rating_count', { ascending: false })
        .limit(50);
      if (type) q = q.eq('type', type);
      const { data, error } = await q;
      if (error) throw error;
      return (data as ProductRow[]).map(toProductWithStats);
    },
    async listNotifications() {
      const { data, error } = await supabase
        .from('notifications')
        .select(
          `id, kind, checkin_id, comment_id, created_at, read_at,
           actor:profiles!notifications_actor_id_fkey(${PROFILE_COLUMNS}),
           checkin:checkins(product:products(brand, name)),
           comment:checkin_comments(body)`,
        )
        .is('cleared_at', null)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data as unknown as NotificationRow[]).map((r) => ({
        id: r.id,
        kind: r.kind,
        actor: toProfile(r.actor),
        checkInId: r.checkin_id,
        inComment: r.comment_id != null,
        productName: r.checkin?.product
          ? `${r.checkin.product.brand} ${r.checkin.product.name}`
          : null,
        commentBody: r.comment?.body ?? null,
        createdAt: r.created_at,
        read: r.read_at != null,
      }));
    },
    async countUnreadNotifications() {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null)
        .is('cleared_at', null);
      if (error) throw error;
      return count ?? 0;
    },
    async markNotificationsRead() {
      const uid = await userId();
      const { error } = await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_id', uid)
        .is('read_at', null);
      if (error) throw error;
    },
    async clearNotifications() {
      const uid = await userId();
      const now = new Date().toISOString();
      const { error } = await supabase
        .from('notifications')
        .update({ cleared_at: now, read_at: now })
        .eq('recipient_id', uid)
        .is('cleared_at', null);
      if (error) throw error;
    },
    async getNotificationSettings() {
      const uid = await userId();
      const { data, error } = await supabase
        .from('notification_settings')
        .select('friend_requests, comments, mentions, likes, friend_checkins')
        .eq('user_id', uid)
        .maybeSingle();
      if (error) throw error;
      if (!data) return { ...DEFAULT_NOTIFICATION_SETTINGS };
      return {
        friendRequests: data.friend_requests,
        comments: data.comments,
        mentions: data.mentions,
        likes: data.likes,
        friendCheckIns: data.friend_checkins,
      };
    },
    async setNotificationSettings(s) {
      const uid = await userId();
      const { error } = await supabase.from('notification_settings').upsert({
        user_id: uid,
        friend_requests: s.friendRequests,
        comments: s.comments,
        mentions: s.mentions,
        likes: s.likes,
        friend_checkins: s.friendCheckIns,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    async getCheckInAlert(target) {
      const uid = await userId();
      const { count, error } = await supabase
        .from('checkin_alerts')
        .select('target_id', { count: 'exact', head: true })
        .eq('subscriber_id', uid)
        .eq('target_id', target);
      if (error) throw error;
      return (count ?? 0) > 0;
    },
    async setCheckInAlert(target, on) {
      const uid = await userId();
      const { error } = on
        ? await supabase
            .from('checkin_alerts')
            .upsert(
              { subscriber_id: uid, target_id: target },
              { onConflict: 'subscriber_id,target_id', ignoreDuplicates: true },
            )
        : await supabase
            .from('checkin_alerts')
            .delete()
            .eq('subscriber_id', uid)
            .eq('target_id', target);
      if (error) throw error;
    },
    async listCheckInAlerts() {
      const { data, error } = await supabase.rpc('list_checkin_alerts').select(PROFILE_COLUMNS);
      if (error) throw error;
      return (data as unknown as ProfileRow[]).map(toProfile);
    },
    async registerPushToken(token, language) {
      const { error } = await supabase.rpc('register_push_token', {
        p_token: token,
        p_language: language,
      });
      if (error) throw error;
    },
    async unregisterPushToken(token) {
      const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
      if (error) throw error;
    },
  };
}
