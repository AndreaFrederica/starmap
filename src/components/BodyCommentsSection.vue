<template>
  <div class="insp-comments-section">
    <button type="button" class="insp-comments-toggle" :aria-expanded="expanded" @click="expanded = !expanded">
      <span>
        <q-icon name="forum" size="14px" class="q-mr-xs" />
        星际打卡与评论 ({{ stats.count }})
        <template v-if="stats.count > 0"> · ★ {{ stats.avgRating.toFixed(1) }}</template>
      </span>
      <q-icon :name="expanded ? 'expand_less' : 'expand_more'" size="17px" />
    </button>

    <div v-if="expanded" class="insp-comments-box">
      <div class="cm-compose">
        <div class="cm-compose-top">
          <input v-if="!account" v-model="author" class="cm-input-author" placeholder="宇航员昵称 (可选)" maxlength="24" />
          <span v-else>{{ account.username }}</span>
          <div class="cm-stars" title="星际打卡评分">
            <button v-for="s in 5" :key="s" class="cm-star-btn" :class="{ on: s <= rating }" @click="rating = s">★</button>
          </div>
        </div>
        <div class="cm-compose-row">
          <input
            v-model="draft"
            class="cm-input-text"
            :placeholder="`在 ${bodyName} 留下打卡评论...`"
            maxlength="300"
            @keyup.enter="submit"
          />
          <button class="btn-primary map-btn-compact" :disabled="submitting || !draft.trim()" @click="submit">
            {{ submitting ? '...' : '发布' }}
          </button>
        </div>
      </div>

      <div v-if="error" class="cm-empty" role="alert">{{ error }}</div>
      <div v-if="loading" class="cm-empty">正在加载 D1 评论...</div>
      <div v-else-if="comments.length === 0 && !error" class="cm-empty">还没有人在此打卡，写下第一条星际留言吧！</div>
      <div v-else class="cm-list">
        <div v-for="c in comments" :key="c.id" class="cm-item">
          <div class="cm-item-head">
            <strong>{{ c.author }}</strong>
            <span class="cm-item-stars">{{ '★'.repeat(c.rating) }}</span>
            <span v-if="c.ship_name" class="cm-item-ship">🚀 {{ c.ship_name }}</span>
            <button class="cm-like-btn" @click="upvote(c)">
              <q-icon name="thumb_up_off_alt" size="12px" />
              <span>{{ c.likes }}</span>
            </button>
          </div>
          <div class="cm-item-body">{{ c.content }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import {
  fetchBodyComments, fetchBodyStat, likeBodyComment, postBodyComment,
  type BodyComment, type CommunityAccount,
} from '@/services/communityApi';
import { useStarMapStore } from '@/stores/starmap-store';
import { storeToRefs } from 'pinia';

const props = defineProps<{
  bodyId: string;
  bodyName: string;
  shipName: string;
  account: CommunityAccount | null;
}>();
const emit = defineEmits<{ likes: [count: number] }>();

const store = useStarMapStore();
const { commentAuthor } = storeToRefs(store);
const expanded = ref(false);
const loading = ref(false);
const submitting = ref(false);
const error = ref('');
const draft = ref('');
const rating = ref(5);
const author = commentAuthor;
const comments = ref<BodyComment[]>([]);
const stats = ref({ count: 0, avgRating: 0 });

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const [res, stat] = await Promise.all([
      fetchBodyComments(props.bodyId, 30),
      fetchBodyStat(props.bodyId),
    ]);
    comments.value = res.comments;
    stats.value = res.stats;
    emit('likes', stat?.like_count ?? 0);
  } catch (err) {
    comments.value = [];
    stats.value = { count: 0, avgRating: 0 };
    error.value = err instanceof Error ? err.message : '评论加载失败';
  } finally {
    loading.value = false;
  }
}

async function submit() {
  if (!draft.value.trim() || submitting.value) return;
  error.value = '';
  submitting.value = true;
  try {
    const created = await postBodyComment({
      bodyId: props.bodyId,
      bodyName: props.bodyName,
      author: author.value.trim() || '匿名宇航员',
      shipName: props.shipName,
      rating: rating.value,
      content: draft.value.trim(),
    });
    comments.value = [created, ...comments.value];
    const nextCount = stats.value.count + 1;
    const prevSum = stats.value.avgRating * stats.value.count;
    stats.value = { count: nextCount, avgRating: (prevSum + created.rating) / nextCount };
    draft.value = '';
  } catch (err) {
    error.value = err instanceof Error ? err.message : '评论发布失败';
  } finally {
    submitting.value = false;
  }
}

async function upvote(comment: BodyComment) {
  error.value = '';
  try {
    comment.likes = await likeBodyComment(comment.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : '点赞失败';
  }
}

watch(() => [props.bodyId, props.account] as const, () => void load(), { immediate: true });
</script>

<style scoped lang="scss">
.insp-comments-toggle {
  margin-top: 10px; width: 100%; padding: 8px 0 0; border: 0; border-top: 1px solid #e2e8f0;
  background: transparent; text-align: left; display: flex; align-items: center; justify-content: space-between;
  font-size: 12px; font-weight: 600; color: #334155; cursor: pointer;
  &:hover { color: #1677ff; }
}
.insp-comments-box { margin-top: 8px; display: flex; flex-direction: column; gap: 8px; }
.cm-compose { display: flex; flex-direction: column; gap: 6px; }
.cm-compose-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.cm-input-author, .cm-input-text {
  flex: 1; min-width: 0; border: 1px solid #cbd5e1; border-radius: 6px; padding: 5px 8px;
  font-size: 12px; outline: none; color: #0f172a; background: #f8fafc;
}
.cm-stars { display: flex; gap: 2px; }
.cm-star-btn {
  border: none; background: transparent; padding: 0 1px; font-size: 14px; color: #cbd5e1; cursor: pointer;
  &.on { color: #f59e0b; }
}
.cm-compose-row { display: flex; gap: 6px; }
.cm-empty { font-size: 11.5px; color: #94a3b8; text-align: center; padding: 8px 0; }
.cm-list { max-height: 170px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; }
.cm-item { padding: 6px 8px; border-radius: 8px; background: #f8fafc; border: 1px solid #f1f5f9; }
.cm-item-head { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #475569; margin-bottom: 3px; }
.cm-item-stars { color: #f59e0b; font-size: 10px; }
.cm-item-ship { color: #0284c7; font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 110px; }
.cm-like-btn {
  margin-left: auto; border: none; background: transparent; color: #64748b; font-size: 11px; cursor: pointer;
  display: inline-flex; align-items: center; gap: 2px;
  &:hover { color: #1677ff; }
}
.cm-item-body { font-size: 12px; color: #1e293b; line-height: 1.4; word-break: break-word; }
</style>
