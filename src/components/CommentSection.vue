<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Notyf } from 'notyf'
import api from '../api'
import { useUserStore } from '@/stores/user'
import CommentItem from '@/components/CommentItem.vue'

const props = defineProps({
  blogId: {
    type: String,
    required: true,
  },
})

const notyf = new Notyf()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const loading = ref(true)
const saving = ref(false)
const comments = ref([])
const usernames = ref({})
const newComment = ref('')

const isLoggedIn = computed(() => Boolean(userStore.user.id))

async function loadUsernames() {
  try {
    const response = await api.get('/users/')
    const map = {}
    for (const user of response.users ?? []) {
      map[user._id] = user.username
    }
    usernames.value = map
  } catch (error) {
    console.error(error)
  }
}

async function loadComments() {
  loading.value = true
  try {
    const response = await api.get(`/blogs/${props.blogId}/comments`)
    comments.value = response.comments ?? []
  } catch (error) {
    console.error(error)
    comments.value = []
    notyf.error(error.message || 'Could not load comments.')
  } finally {
    loading.value = false
  }
}

async function requireAuth() {
  if (isLoggedIn.value) return true
  router.push({ name: 'Login', query: { redirect: route.fullPath } })
  return false
}

function setComments(nextComments) {
  comments.value = nextComments ?? []
}

async function addComment() {
  if (!(await requireAuth())) return

  if (!newComment.value.trim()) {
    notyf.error('Comment cannot be empty.')
    return
  }

  saving.value = true
  try {
    const response = await api.post(`/blogs/${props.blogId}/comments`, {
      comment: newComment.value.trim(),
    })
    setComments(response.blog?.comments)
    newComment.value = ''
    notyf.success(response.message || 'Comment added successfully')
  } catch (error) {
    console.error(error)
    notyf.error(error.message || 'Could not add comment.')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadUsernames(), loadComments()])
})

watch(
  () => props.blogId,
  () => {
    loadComments()
  }
)
</script>

<template>
  <section class="card page-card">
    <div class="card-body p-4 p-md-5">
      <h2 class="h4 mb-4">
        Comments
        <span class="badge text-bg-dark ms-2">{{ comments.length }}</span>
      </h2>

      <form class="mb-4" @submit.prevent="addComment">
        <label for="new-comment" class="form-label">
          {{ isLoggedIn ? 'Add a comment' : 'Log in to comment' }}
        </label>
        <textarea
          id="new-comment"
          v-model="newComment"
          class="form-control mb-3"
          rows="3"
          :placeholder="isLoggedIn ? 'Share your thoughts...' : 'Sign in to leave a comment'"
          :disabled="!isLoggedIn || saving"
        ></textarea>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="!isLoggedIn || saving || !newComment.trim()"
        >
          Post comment
        </button>
        <RouterLink
          v-if="!isLoggedIn"
          class="btn btn-link link-primary"
          :to="{ name: 'Login', query: { redirect: route.fullPath } }"
        >
          Login
        </RouterLink>
      </form>

      <div v-if="loading" class="text-secondary">Loading comments...</div>

      <div v-else-if="comments.length === 0" class="text-secondary">
        No comments yet. Be the first to reply.
      </div>

      <div v-else class="d-flex flex-column gap-3">
        <CommentItem
          v-for="comment in comments"
          :key="comment._id"
          :blog-id="blogId"
          :comment="comment"
          :usernames="usernames"
          @updated="setComments"
        />
      </div>
    </div>
  </section>
</template>
